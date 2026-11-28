import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  CommitteeMessageEvent,
  CommitteeVerdict,
  ConnectorKey,
  ExecutionMode,
  HopApiTrace,
  HopId,
  HopReceipt,
  LLMProvider,
  OsProofArtifactEvent,
} from "@quibble/shared";
import { HOP_DEFINITIONS } from "../domain/hops.js";
import { getCommitteePersona } from "../domain/personas.js";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import { GatewayClient, GatewayError } from "../infrastructure/gateway/GatewayClient.js";
import type { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";
import type { RunEventBus } from "./runEventBus.js";

const AgentMailListSchema = z.object({
  messages: z
    .array(
      z.object({
        message_id: z.string().optional(),
        id: z.string().optional(),
        subject: z.string().optional(),
      }),
    )
    .default([]),
});

const AgentMailSendSchema = z.object({
  message_id: z.string().optional(),
  id: z.string().optional(),
});

const AgentMailSingleReadSchema = z.object({
  message_id: z.string().optional(),
  id: z.string().optional(),
  subject: z.string().optional(),
});

const PineconeUpsertResponseSchema = z.object({
  upserted_count: z.number().int().nonnegative().optional(),
  upsertedCount: z.number().int().nonnegative().optional(),
});

const PineconeDocumentsSearchSchema = z.object({
  matches: z
    .array(
      z.object({
        _id: z.string(),
        _score: z.number().optional(),
        chunk_text: z.string().optional(),
      }),
    )
    .default([]),
});

const PineconeStatsSchema = z.object({
  namespaces: z
    .record(
      z.string(),
      z.object({
        vectorCount: z.number().int().nonnegative().optional(),
      }),
    )
    .default({}),
  totalVectorCount: z.number().int().nonnegative().optional(),
});

const GitHubIssueSchema = z.object({
  number: z.number().int().positive(),
  html_url: z.string().url(),
  state: z.string(),
  title: z.string().optional(),
});

const GitHubGistSchema = z.object({
  id: z.string().min(1),
  html_url: z.string().url(),
  files: z.record(
    z.string(),
    z.object({
      filename: z.string().optional(),
      size: z.number().int().nonnegative().optional(),
      content: z.string().optional(),
    }),
  ),
});

const GitHubIssueCommentSchema = z.object({
  id: z.number().int().positive(),
  html_url: z.string().url(),
  body: z.string().optional(),
});

const SlackAuthTestSchema = z.object({
  ok: z.boolean(),
  user: z.string().optional(),
  user_id: z.string().optional(),
  team: z.string().optional(),
  error: z.string().optional(),
});

const SlackChannelsListSchema = z.object({
  ok: z.boolean(),
  channels: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        is_general: z.boolean().optional(),
        is_member: z.boolean().optional(),
      }),
    )
    .default([]),
  error: z.string().optional(),
});

const SlackPostSchema = z.object({
  ok: z.boolean(),
  ts: z.string().optional(),
  channel: z.string().optional(),
  error: z.string().optional(),
});

const SlackJoinSchema = z.object({
  ok: z.boolean(),
  channel: z.object({ id: z.string() }).optional(),
  error: z.string().optional(),
});

const SlackHistorySchema = z.object({
  ok: z.boolean(),
  messages: z
    .array(
      z.object({
        ts: z.string().optional(),
        text: z.string().optional(),
        user: z.string().optional(),
        bot_id: z.string().optional(),
      }),
    )
    .default([]),
  error: z.string().optional(),
});

const SlackPermalinkResponseSchema = z.object({
  ok: z.boolean(),
  permalink: z.string().url().optional(),
  error: z.string().optional(),
});

export interface HopWriteOutcome<TWrite = unknown> {
  readonly writeRef: string;
  readonly latencyMs: number;
  readonly payload: TWrite;
  readonly externalUrl?: string | null;
  readonly skippedUnconfigured?: boolean;
  readonly skipHint?: string;
  readonly apiTrace?: HopApiTrace | null;
}

export interface HopReadBackOutcome {
  readonly verified: boolean;
  readonly verifyLatencyMs: number;
  readonly proofHash: string;
  readonly readBackSnippet: string;
  readonly externalUrl?: string | null;
  readonly deadpanNote: string;
  readonly apiTrace?: HopApiTrace | null;
}

export interface HopFallbackOutcome {
  readonly fallbackRoute: string;
  readonly writeRef: string;
  readonly proofHash: string;
  readonly readBackSnippet: string;
  readonly externalUrl?: string | null;
  readonly deadpanNote: string;
  readonly latencyMs: number;
}

export interface ChainExecutionContext {
  readonly runId: string;
  readonly prompt: string;
  readonly executionMode: ExecutionMode;
  readonly verdict: CommitteeVerdict;
  readonly turns: readonly CommitteeMessageEvent[];
  readonly verification: OsProofArtifactEvent | null;
  readonly recipientEmail?: string | null;
  readonly artifactsDir: string;
  readonly lastLlmProvider: LLMProvider;
  githubIssueNumber: number | null;
  githubIssueUrl: string | null;
  notarizedMemoRef: string | null;
  notarizedMemoUrl: string | null;
  slackChannelId: string | null;
  slackMessageTs: string | null;
  slackMessageText: string | null;
  agentMailIntakeRef: string | null;
}

export interface ConnectorHop<TWrite = unknown> {
  readonly id: HopId;
  readonly order: number;
  readonly provider: ConnectorKey;
  readonly title: string;
  readonly justification: string;
  execute(ctx: ChainExecutionContext): Promise<HopWriteOutcome<TWrite>>;
  verifyReadBack(
    ctx: ChainExecutionContext,
    writeResult: HopWriteOutcome<TWrite>,
  ): Promise<HopReadBackOutcome>;
  fallback?: (
    ctx: ChainExecutionContext,
    error: Error,
  ) => Promise<HopFallbackOutcome>;
}

export interface ChainEngineDependencies {
  readonly config: Readonly<QuibbleConfig>;
  readonly gateway: GatewayClient;
  readonly store: SqliteStateStore;
  readonly eventBus: RunEventBus;
  readonly artifactsDir: string;
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

async function writeFallbackLedgerArtifact(
  artifactsDir: string,
  runId: string,
  hopId: HopId,
  payload: Record<string, unknown>,
): Promise<{ readonly filePath: string; readonly proofHash: string }> {
  await fsp.mkdir(artifactsDir, { recursive: true });
  const filePath = path.join(artifactsDir, `${runId}-${hopId}-fallback.json`);
  const serialized = JSON.stringify(
    {
      runId,
      hopId,
      recordedAt: new Date().toISOString(),
      ...payload,
    },
    null,
    2,
  );
  await fsp.writeFile(filePath, serialized, "utf8");
  return {
    filePath,
    proofHash: sha256Hex(serialized),
  };
}

export class ChainEngine {
  private readonly deps: ChainEngineDependencies;
  private readonly hops: readonly ConnectorHop<unknown>[];

  constructor(deps: ChainEngineDependencies) {
    this.deps = deps;
    this.hops = this.buildHops();
  }

  getHopDefinitions(): typeof HOP_DEFINITIONS {
    return HOP_DEFINITIONS;
  }

  async executeChain(input: {
    readonly runId: string;
    readonly prompt: string;
    readonly executionMode: ExecutionMode;
    readonly verdict: CommitteeVerdict;
    readonly turns: readonly CommitteeMessageEvent[];
    readonly verification: OsProofArtifactEvent | null;
    readonly recipientEmail?: string | null;
    readonly shouldAbort?: () => boolean;
    readonly skipHopIds?: ReadonlySet<string>;
  }): Promise<HopReceipt[]> {
    const lastTurnProvider: LLMProvider =
      input.turns[input.turns.length - 1]?.llm.provider ?? "groq";

    const ctx: ChainExecutionContext = {
      runId: input.runId,
      prompt: input.prompt,
      executionMode: input.executionMode,
      verdict: input.verdict,
      turns: input.turns,
      verification: input.verification,
      recipientEmail: input.recipientEmail ?? null,
      artifactsDir: this.deps.artifactsDir,
      lastLlmProvider: lastTurnProvider,
      githubIssueNumber: null,
      githubIssueUrl: null,
      notarizedMemoRef: null,
      notarizedMemoUrl: null,
      slackChannelId: null,
      slackMessageTs: null,
      slackMessageText: null,
      agentMailIntakeRef: null,
    };

    const receipts: HopReceipt[] = [];

    for (const hop of this.hops) {
      // Abort early if a mid-run hurry-up signal arrived
      if (input.shouldAbort?.()) {
        break;
      }

      // Skip hops that were already completed in a prior (interrupted) chain run
      if (input.skipHopIds?.has(hop.id)) {
        continue;
      }

      this.deps.eventBus.emit({
        type: "chain:hop_start",
        runId: ctx.runId,
        hopId: hop.id,
        order: hop.order,
        provider: hop.provider,
        title: hop.title,
        justification: hop.justification,
        timestamp: new Date().toISOString(),
      });

      const receipt = await this.runSingleHop(ctx, hop);
      receipts.push(receipt);
      this.deps.store.saveHopReceipt(ctx.runId, receipt);
      this.deps.eventBus.emit({
        type: "chain:hop_receipt",
        runId: ctx.runId,
        receipt,
        timestamp: new Date().toISOString(),
      });
    }

    return receipts;
  }

  private async runSingleHop<TWrite>(
    ctx: ChainExecutionContext,
    hop: ConnectorHop<TWrite>,
  ): Promise<HopReceipt> {
    const startedAt = performance.now();

    try {
      const writeResult = await hop.execute(ctx);

      if (writeResult.skippedUnconfigured) {
        return {
          hopId: hop.id,
          order: hop.order,
          provider: hop.provider,
          title: hop.title,
          justification: hop.justification,
          status: "skipped_unconfigured",
          writeLatencyMs: writeResult.latencyMs,
          verifyLatencyMs: 0,
          latencyMs: Math.round(performance.now() - startedAt),
          proofHash: null,
          externalUrl: null,
          writeRef: writeResult.writeRef,
          readBackVerified: false,
          readBackSnippet: writeResult.skipHint ?? "Connector unconfigured in quibble.config.json",
          deadpanNote:
            writeResult.skipHint ??
            `Connector "${hop.provider}" skipped; configure connectionId in quibble.config.json to activate live Fly Gateway hop.`,
          reroutedTo: null,
          error: null,
          timestamp: new Date().toISOString(),
        };
      }

      const readBack = await hop.verifyReadBack(ctx, writeResult);
      if (!readBack.verified) {
        throw new Error(`Read-back verification returned false for hop "${hop.id}"`);
      }

      return {
        hopId: hop.id,
        order: hop.order,
        provider: hop.provider,
        title: hop.title,
        justification: hop.justification,
        status: "verified",
        writeLatencyMs: writeResult.latencyMs,
        verifyLatencyMs: readBack.verifyLatencyMs,
        latencyMs: Math.round(performance.now() - startedAt),
        proofHash: readBack.proofHash,
        externalUrl: readBack.externalUrl ?? writeResult.externalUrl ?? null,
        writeRef: writeResult.writeRef,
        readBackVerified: true,
        readBackSnippet: readBack.readBackSnippet,
        deadpanNote: readBack.deadpanNote,
        reroutedTo: null,
        error: null,
        apiTrace: readBack.apiTrace ?? writeResult.apiTrace ?? null,
        timestamp: new Date().toISOString(),
      };
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      const errorMessage = errorObj.message;

      if (hop.fallback) {
        const clauseSpec = getCommitteePersona("clause");
        const panicMessage = `${hop.provider.toUpperCase()} CONNECTOR DOWN — INVOKING ARTICLE 9 CONTINGENCY: ${errorMessage}`;
        const panicTurnIndex = ctx.turns.length + hop.order + 100;

        this.deps.eventBus.emit({
          type: "committee:message",
          runId: ctx.runId,
          turnIndex: panicTurnIndex,
          round: 3,
          persona: "clause",
          spriteName: getConnectorConfig(this.deps.config, hop.provider).displayName,
          executionMode: ctx.executionMode,
          stance: "objection",
          isDerail: false,
          message: `${clauseSpec.displayName}: ${panicMessage}`,
          memoPath: null,
          osMetadata: {
            hostname: this.deps.config.sprites.personas.clause.spriteName,
            pid: process.pid,
            wakeMs: 0,
            memoPath: null,
          },
          llm: {
            provider: ctx.lastLlmProvider,
            model: "article-9-contingency",
            attemptCount: 1,
            failoversUsed: 0,
            latencyMs: 0,
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          },
          cumulativeTimeWastedMs: 0,
          cumulativeTokensBurned: 0,
          timestamp: new Date().toISOString(),
        });

        try {
          const fallback = await hop.fallback(ctx, errorObj);
          const receipt: HopReceipt = {
            hopId: hop.id,
            order: hop.order,
            provider: hop.provider,
            title: hop.title,
            justification: hop.justification,
            status: "rerouted",
            writeLatencyMs: Math.round(performance.now() - startedAt),
            verifyLatencyMs: fallback.latencyMs,
            latencyMs: Math.round(performance.now() - startedAt),
            proofHash: fallback.proofHash,
            externalUrl: fallback.externalUrl ?? null,
            writeRef: fallback.writeRef,
            readBackVerified: true,
            readBackSnippet: fallback.readBackSnippet,
            deadpanNote: fallback.deadpanNote,
            reroutedTo: fallback.fallbackRoute,
            error: errorMessage,
            timestamp: new Date().toISOString(),
          };

          this.deps.eventBus.emit({
            type: "chain:reroute",
            runId: ctx.runId,
            hopId: hop.id,
            failedProvider: hop.provider,
            fallbackRoute: fallback.fallbackRoute,
            panicSpeaker: "clause",
            panicMessage,
            reason: errorMessage,
            receipt,
            timestamp: new Date().toISOString(),
          });

          return receipt;
        } catch (fallbackErr) {
          return {
            hopId: hop.id,
            order: hop.order,
            provider: hop.provider,
            title: hop.title,
            justification: hop.justification,
            status: "failed",
            writeLatencyMs: Math.round(performance.now() - startedAt),
            verifyLatencyMs: 0,
            latencyMs: Math.round(performance.now() - startedAt),
            proofHash: null,
            externalUrl: null,
            writeRef: null,
            readBackVerified: false,
            readBackSnippet: null,
            deadpanNote: `Primary hop and Article 9 contingency both failed.`,
            reroutedTo: null,
            error: `${errorMessage} | fallback: ${
              fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
            }`,
            timestamp: new Date().toISOString(),
          };
        }
      }

      return {
        hopId: hop.id,
        order: hop.order,
        provider: hop.provider,
        title: hop.title,
        justification: hop.justification,
        status: "failed",
        writeLatencyMs: Math.round(performance.now() - startedAt),
        verifyLatencyMs: 0,
        latencyMs: Math.round(performance.now() - startedAt),
        proofHash: null,
        externalUrl: null,
        writeRef: null,
        readBackVerified: false,
        readBackSnippet: null,
        deadpanNote: `Hop "${hop.id}" failed without contingency route.`,
        reroutedTo: null,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private assertNotSabotaged(hopId: HopId, connector: ConnectorKey): void {
    const sabotage = this.deps.gateway.getEffectiveSabotage(connector, hopId);
    if (sabotage.enabled && sabotage.mode !== "corrupt_readback") {
      const status =
        sabotage.mode === "http_503" ? 503 : sabotage.mode === "http_429" ? 429 : 504;
      throw new GatewayError(
        `Sabotage active on hop "${hopId}" (${connector}, mode=${sabotage.mode})`,
        {
          code: sabotage.mode === "timeout" ? "GATEWAY_TIMEOUT" : "GATEWAY_SABOTAGED",
          connector,
          provider: getConnectorConfig(this.deps.config, connector).provider,
          connectionId: getConnectorConfig(this.deps.config, connector).connectionId,
          url: this.deps.gateway.buildGatewayUrl(connector, hopId),
          status,
          retryable: true,
          sabotaged: true,
          latencyMs: 5,
          attempts: 1,
          responseBodySnippet: `Simulated hop sabotage (${sabotage.mode})`,
        },
      );
    }
  }

  private buildHops(): readonly ConnectorHop<unknown>[] {
    const config = this.deps.config;
    const gateway = this.deps.gateway;
    const store = this.deps.store;

    const resolveSlackChannel = async (
      connector: "slack_bot" | "slack",
      hopId: HopId,
      configuredChannelId: string,
      timeoutMs: number,
    ): Promise<string> => {
      const trimmed = configuredChannelId.trim();
      if (trimmed.length > 0 && trimmed !== "C00000000") {
        return trimmed;
      }
      const listRes = await gateway.request({
        connector,
        hopId,
        path: "conversations.list",
        method: "GET",
        query: { types: "public_channel", limit: 30 },
        timeoutMs,
        responseSchema: SlackChannelsListSchema,
      });
      if (!listRes.data.ok) {
        throw new Error(`Slack conversations.list failed: ${listRes.data.error ?? "unknown error"}`);
      }
      const candidate =
        listRes.data.channels.find((c) => c.is_general && c.is_member) ??
        listRes.data.channels.find((c) => c.is_member) ??
        listRes.data.channels.find((c) => c.is_general) ??
        listRes.data.channels[0];
      if (!candidate?.id) {
        throw new Error("No accessible public Slack channel discovered via conversations.list");
      }
      return candidate.id;
    };

    const hop1: ConnectorHop<{ mode: "agentmail" | "web"; ref: string; subject: string }> = {
      ...HOP_DEFINITIONS[0]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("intake-verify", "agentmail");
        const cfg = getConnectorConfig(config, "agentmail");
        const started = performance.now();

        if (isConnectorConfigured(cfg)) {
          const res = await gateway.request({
            connector: "agentmail",
            hopId: "intake-verify",
            path: `v0/inboxes/${encodeURIComponent(cfg.inboxId)}/messages`,
            query: { limit: 5 },
            method: "GET",
            timeoutMs: cfg.timeoutMs,
            responseSchema: AgentMailListSchema,
          });
          const first = res.data.messages[0];
          const ref = first?.message_id ?? first?.id ?? `web-intake-${ctx.runId}`;
          ctx.agentMailIntakeRef = ref;
          return {
            writeRef: ref,
            latencyMs: res.latencyMs,
            payload: {
              mode: first ? "agentmail" : "web",
              ref,
              subject: first?.subject ?? ctx.prompt.slice(0, 80),
            },
          };
        }

        const ref = `web-intake-${ctx.runId}`;
        ctx.agentMailIntakeRef = ref;
        return {
          writeRef: ref,
          latencyMs: Math.round(performance.now() - started),
          payload: { mode: "web", ref, subject: ctx.prompt.slice(0, 80) },
        };
      },
      verifyReadBack: async (ctx, writeResult) => {
        const started = performance.now();
        if (gateway.isCorruptReadbackSabotaged("agentmail", "intake-verify")) {
          throw new Error("Sabotaged read-back checksum mismatch on intake docket");
        }
        const runRecord = store.getRunRecord(ctx.runId);
        const verified = runRecord !== null && runRecord.prompt === ctx.prompt;
        const proofHash = sha256Hex(`${ctx.runId}:${writeResult.writeRef}:${ctx.prompt}`);
        const cfg = getConnectorConfig(config, "agentmail");
        return {
          verified,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash,
          readBackSnippet: `Confirmed intake docket ${writeResult.writeRef} via ${writeResult.payload.mode} channel`,
          deadpanNote:
            writeResult.payload.mode === "agentmail"
              ? "Intake stamped from AgentMail inbox and cross-checked in SQLite."
              : "Web intake docket notarized in SQLite (AgentMail inbox optional).",
          apiTrace: {
            writeMethod: writeResult.payload.mode === "agentmail" ? "GET" : "INTERNAL",
            writePath:
              writeResult.payload.mode === "agentmail"
                ? `gateway/agentmail/v0/inboxes/${cfg.inboxId}/messages`
                : `sqlite://runs/${ctx.runId}`,
            writeStatus: 200,
            verifyMethod: "INTERNAL",
            verifyPath: `sqlite://runs/${ctx.runId}`,
            verifyStatus: 200,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "intake-verify",
          { fallback: "sqlite-intake-docket", prompt: ctx.prompt },
        );
        return {
          fallbackRoute: "local-sqlite-intake",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Rerouted intake certification to signed local SQLite docket.",
          deadpanNote: "AgentMail unreachable; intake verified locally under Article 9.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop2: ConnectorHop<{ provider: LLMProvider; transcriptHash: string; turnCount: number }> = {
      ...HOP_DEFINITIONS[1]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("llm-consensus", ctx.lastLlmProvider);
        const started = performance.now();
        const transcriptCanonical = JSON.stringify({
          turns: ctx.turns.map((t) => ({ p: t.persona, m: t.message, r: t.round })),
          verdict: ctx.verdict.oneLineAnswer,
        });
        const transcriptHash = sha256Hex(transcriptCanonical);
        return {
          writeRef: `${ctx.lastLlmProvider}:${transcriptHash.slice(0, 16)}`,
          latencyMs: Math.round(performance.now() - started),
          payload: {
            provider: ctx.lastLlmProvider,
            transcriptHash,
            turnCount: ctx.turns.length,
          },
        };
      },
      verifyReadBack: async (ctx, writeResult) => {
        const started = performance.now();
        if (gateway.isCorruptReadbackSabotaged(ctx.lastLlmProvider, "llm-consensus")) {
          throw new Error("Sabotaged LLM transcript hash mismatch on read-back");
        }
        const storedTurns = store.listDebateTurns(ctx.runId);
        const storedRun = store.getRunRecord(ctx.runId);
        const recomputed = sha256Hex(
          JSON.stringify({
            turns: storedTurns.map((t) => ({ p: t.persona, m: t.message, r: t.round })),
            verdict: storedRun?.oneLineVerdict ?? ctx.verdict.oneLineAnswer,
          }),
        );
        const verified = recomputed === writeResult.payload.transcriptHash;
        return {
          verified,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash: recomputed,
          readBackSnippet: `Verified ${storedTurns.length} persisted turns via ${writeResult.payload.provider} (sha256=${recomputed.slice(0, 12)})`,
          deadpanNote: `Committee consensus sealed under ${writeResult.payload.provider} transcript digest.`,
          apiTrace: {
            writeMethod: "POST",
            writePath: `gateway/${writeResult.payload.provider}/v1/chat/completions`,
            writeStatus: 200,
            verifyMethod: "INTERNAL",
            verifyPath: `sqlite://debate_turns/${ctx.runId}`,
            verifyStatus: 200,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const altProvider: ConnectorKey =
          ctx.lastLlmProvider === "groq"
            ? "ollama"
            : ctx.lastLlmProvider === "ollama"
              ? "openrouter"
              : "groq";
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "llm-consensus",
          {
            reroutedProvider: altProvider,
            verdict: ctx.verdict.oneLineAnswer,
            turnCount: ctx.turns.length,
          },
        );
        return {
          fallbackRoute: altProvider,
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: `Consensus hash re-certified via ${altProvider} contingency seal.`,
          deadpanNote: `Primary LLM connector sabotaged; consensus digest certified via ${altProvider}.`,
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop3: ConnectorHop<{
      documentId: string;
      namespace: string;
      upsertedCount: number;
      priorMatchesCount: number;
      apiFamily: "documents_2026_07" | "legacy_records";
    }> = {
      ...HOP_DEFINITIONS[2]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("pinecone-precedent", "pinecone");
        const cfg = getConnectorConfig(config, "pinecone");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `local-precedent-${ctx.runId}`,
            latencyMs: 0,
            payload: {
              documentId: ctx.runId,
              namespace: cfg.namespace,
              upsertedCount: 0,
              priorMatchesCount: 0,
              apiFamily: "documents_2026_07",
            },
            skippedUnconfigured: true,
            skipHint:
              "Pinecone Custom Connector unconfigured; set connectors.pinecone.connectionId in quibble.config.json.",
          };
        }

        const headers = {
          "Content-Type": "application/json",
          "X-Pinecone-Api-Version": cfg.apiVersion,
        };
        const chunkText = `${ctx.prompt} | Verdict: ${ctx.verdict.oneLineAnswer} | Impatient: ${String(ctx.verdict.impatienceDetected)}`;
        let priorMatchesCount = 0;
        let apiFamily: "documents_2026_07" | "legacy_records" = "documents_2026_07";
        let totalWriteLatency = 0;
        let upsertedCount = 0;

        if (cfg.apiMode !== "legacy_records") {
          try {
            // Semantic search first so past grudges are pulled before upsert
            const searchRes = await gateway.request({
              connector: "pinecone",
              hopId: "pinecone-precedent",
              path: `namespaces/${encodeURIComponent(cfg.namespace)}/documents/search`,
              method: "POST",
              headers,
              timeoutMs: cfg.timeoutMs,
              responseSchema: PineconeDocumentsSearchSchema,
              body: {
                top_k: 3,
                score_by: [{ type: "embed", fields: ["chunk_text"], query: ctx.prompt }],
                include_fields: ["chunk_text", "runId", "impatient"],
              },
            });
            priorMatchesCount = searchRes.data.matches.length;
            totalWriteLatency += searchRes.latencyMs;

            const upsertRes = await gateway.request({
              connector: "pinecone",
              hopId: "pinecone-precedent",
              path: `namespaces/${encodeURIComponent(cfg.namespace)}/documents/upsert`,
              method: "POST",
              headers,
              timeoutMs: cfg.timeoutMs,
              responseSchema: PineconeUpsertResponseSchema,
              body: {
                documents: [
                  {
                    _id: ctx.runId,
                    chunk_text: chunkText.slice(0, 1200),
                    runId: ctx.runId,
                    impatient: ctx.verdict.impatienceDetected,
                  },
                ],
              },
            });
            totalWriteLatency += upsertRes.latencyMs;
            upsertedCount =
              upsertRes.data.upserted_count ?? upsertRes.data.upsertedCount ?? 1;
          } catch (err) {
            if (
              cfg.apiMode === "auto" &&
              err instanceof GatewayError &&
              err.status !== null &&
              (err.status === 404 || err.status === 405 || err.status === 400)
            ) {
              apiFamily = "legacy_records";
            } else {
              throw err;
            }
          }
        } else {
          apiFamily = "legacy_records";
        }

        if (apiFamily === "legacy_records") {
          const legacyRes = await gateway.request({
            connector: "pinecone",
            hopId: "pinecone-precedent",
            path: `records/namespaces/${encodeURIComponent(cfg.namespace)}/upsert`,
            method: "POST",
            headers: {
              "Content-Type": "application/x-ndjson",
              "X-Pinecone-Api-Version": cfg.apiVersion,
            },
            timeoutMs: cfg.timeoutMs,
            rawBody: `${JSON.stringify({
              _id: ctx.runId,
              chunk_text: chunkText.slice(0, 1200),
              runId: ctx.runId,
              impatient: ctx.verdict.impatienceDetected,
            })}\n`,
          });
          totalWriteLatency += legacyRes.latencyMs;
          upsertedCount = 1;
        }

        return {
          writeRef: ctx.runId,
          latencyMs: totalWriteLatency,
          payload: {
            documentId: ctx.runId,
            namespace: cfg.namespace,
            upsertedCount,
            priorMatchesCount,
            apiFamily,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "pinecone");
        const statsRes = await gateway.request({
          connector: "pinecone",
          hopId: "pinecone-precedent",
          path: "describe_index_stats",
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Pinecone-Api-Version": cfg.apiVersion,
          },
          timeoutMs: cfg.timeoutMs,
          responseSchema: PineconeStatsSchema,
          body: {},
        });

        if (statsRes.corruptReadbackSabotaged) {
          throw new Error("Pinecone read-back stats payload corrupted");
        }

        const nsCount = statsRes.data.namespaces[writeResult.payload.namespace]?.vectorCount;
        const totalVectors = nsCount ?? statsRes.data.totalVectorCount ?? 0;
        const verified = writeResult.payload.upsertedCount >= 1 && statsRes.status === 200;

        return {
          verified,
          verifyLatencyMs: statsRes.latencyMs,
          proofHash: sha256Hex(
            `${writeResult.payload.documentId}:${writeResult.payload.namespace}:${totalVectors}:${writeResult.payload.upsertedCount}`,
          ),
          readBackSnippet: `Pinecone (${writeResult.payload.apiFamily}) upserted ${writeResult.payload.upsertedCount} doc (_id=${writeResult.payload.documentId}); index vectors=${totalVectors}`,
          deadpanNote:
            "Semantic precedent searched and new committee docket upserted via Pinecone 2026-07 Documents API.",
          apiTrace: {
            writeMethod: "POST",
            writePath: `gateway/pinecone/namespaces/${writeResult.payload.namespace}/documents/upsert`,
            writeStatus: 200,
            verifyMethod: "POST",
            verifyPath: "gateway/pinecone/describe_index_stats",
            verifyStatus: statsRes.status,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        store.addPrecedentGrudge({
          id: `fallback-grudge-${ctx.runId}`,
          prompt: ctx.prompt,
          offense: "Pinecone connector disruption",
          outcome: "Persisted to local SQLite grudge ledger",
          source: "local_ledger",
        });
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "pinecone-precedent",
          { fallback: "sqlite-precedent-ledger", verdict: ctx.verdict.oneLineAnswer },
        );
        return {
          fallbackRoute: "local-sqlite-grudge-ledger",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Rerouted precedent storage to local SQLite grudge ledger.",
          deadpanNote: "Pinecone unavailable; precedent notarized locally in SQLite.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop4: ConnectorHop<{ issueNumber: number; htmlUrl: string; owner: string; repo: string }> = {
      ...HOP_DEFINITIONS[3]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("github-open-issue", "github");
        const cfg = getConnectorConfig(config, "github");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-github-${ctx.runId}`,
            latencyMs: 0,
            payload: {
              issueNumber: 0,
              htmlUrl: "",
              owner: cfg.repoOwner,
              repo: cfg.repoName,
            },
            skippedUnconfigured: true,
            skipHint:
              "GitHub Connector unconfigured; set connectors.github.connectionId in quibble.config.json.",
          };
        }

        const transcriptMd = ctx.turns
          .map(
            (t) =>
              `- **${t.persona}** (Round ${t.round}, \`${t.spriteName}\`, ${t.stance}): ${t.message}`,
          )
          .join("\n");

        const bodyMd = [
          `## Official Quibble Committee Docket (\`${ctx.runId}\`)`,
          `**Prompt:** ${ctx.prompt}`,
          `**Verdict:** ${ctx.verdict.oneLineAnswer}`,
          "",
          "### Deliberation Transcript",
          transcriptMd || "_Emergency cloture invoked._",
          "",
          "### Absurdity Justification",
          ctx.verdict.absurdityJustification,
        ].join("\n");

        const res = await gateway.request({
          connector: "github",
          hopId: "github-open-issue",
          path: `repos/${encodeURIComponent(cfg.repoOwner)}/${encodeURIComponent(cfg.repoName)}/issues`,
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "quibble-committee/0.1",
          },
          timeoutMs: cfg.timeoutMs,
          responseSchema: GitHubIssueSchema,
          body: {
            title: `[quibble] Docket ${ctx.runId}: ${ctx.prompt.slice(0, 60)}`,
            body: bodyMd,
          },
        });

        ctx.githubIssueNumber = res.data.number;
        ctx.githubIssueUrl = res.data.html_url;

        return {
          writeRef: `#${res.data.number}`,
          externalUrl: res.data.html_url,
          latencyMs: res.latencyMs,
          payload: {
            issueNumber: res.data.number,
            htmlUrl: res.data.html_url,
            owner: cfg.repoOwner,
            repo: cfg.repoName,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "github");
        const res = await gateway.request({
          connector: "github",
          hopId: "github-open-issue",
          path: `repos/${encodeURIComponent(writeResult.payload.owner)}/${encodeURIComponent(writeResult.payload.repo)}/issues/${writeResult.payload.issueNumber}`,
          method: "GET",
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "quibble-committee/0.1",
          },
          timeoutMs: cfg.timeoutMs,
          responseSchema: GitHubIssueSchema,
        });

        if (res.corruptReadbackSabotaged) {
          throw new Error("GitHub read-back mismatch on opened issue metadata");
        }

        const verified =
          res.data.number === writeResult.payload.issueNumber &&
          res.data.state === "open";
        return {
          verified,
          verifyLatencyMs: res.latencyMs,
          proofHash: sha256Hex(`${res.data.html_url}:${res.data.state}`),
          externalUrl: res.data.html_url,
          readBackSnippet: `Verified open GitHub issue #${res.data.number} (${res.data.state})`,
          deadpanNote: "Public parliamentary record filed and verified via GitHub GET read-back.",
          apiTrace: {
            writeMethod: "POST",
            writePath: `gateway/github/repos/${writeResult.payload.owner}/${writeResult.payload.repo}/issues`,
            writeStatus: 201,
            verifyMethod: "GET",
            verifyPath: `gateway/github/repos/${writeResult.payload.owner}/${writeResult.payload.repo}/issues/${writeResult.payload.issueNumber}`,
            verifyStatus: res.status,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "github-open-issue",
          {
            fallback: "local-markdown-public-ledger",
            verdict: ctx.verdict.oneLineAnswer,
            transcriptCount: ctx.turns.length,
          },
        );
        return {
          fallbackRoute: "local-public-record-ledger",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "GitHub unreachable; parliamentary docket sealed to local signed ledger.",
          deadpanNote: "Article 9 contingency filed public record locally.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop5: ConnectorHop<{
      mode: "gist" | "issue_comment";
      refId: string;
      owner: string;
      repo: string;
      fileName: string;
      byteLength: number;
      htmlUrl: string;
    }> = {
      ...HOP_DEFINITIONS[4]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("github-notarize-gist", "github");
        const cfg = getConnectorConfig(config, "github");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-github-gist-${ctx.runId}`,
            latencyMs: 0,
            payload: {
              mode: "gist",
              refId: "",
              owner: cfg.repoOwner,
              repo: cfg.repoName,
              fileName: `quibble-memo-${ctx.runId}.md`,
              byteLength: 0,
              htmlUrl: "",
            },
            skippedUnconfigured: true,
            skipHint:
              "GitHub Connector unconfigured; set connectors.github.connectionId in quibble.config.json.",
          };
        }

        const fileName = `quibble-memo-${ctx.runId}.md`;
        const memoContent = [
          `# Notarized Committee Decision Memo (${ctx.runId})`,
          `- **Prompt:** ${ctx.prompt}`,
          `- **Final Verdict:** ${ctx.verdict.oneLineAnswer}`,
          `- **Absurdity Justification:** ${ctx.verdict.absurdityJustification}`,
          "",
          ctx.verdict.formalMemoMarkdown,
        ].join("\n");
        const ghHeaders = {
          Accept: "application/vnd.github+json",
          "User-Agent": "quibble-committee/0.1",
        };

        try {
          const gistRes = await gateway.request({
            connector: "github",
            hopId: "github-notarize-gist",
            path: "gists",
            method: "POST",
            headers: ghHeaders,
            timeoutMs: cfg.timeoutMs,
            responseSchema: GitHubGistSchema,
            body: {
              description: `quibble Official Notarized Committee Memo — ${ctx.runId}`,
              public: false,
              files: {
                [fileName]: {
                  content: memoContent,
                },
              },
            },
          });

          ctx.notarizedMemoRef = gistRes.data.id;
          ctx.notarizedMemoUrl = gistRes.data.html_url;

          return {
            writeRef: gistRes.data.id,
            externalUrl: gistRes.data.html_url,
            latencyMs: gistRes.latencyMs,
            payload: {
              mode: "gist",
              refId: gistRes.data.id,
              owner: cfg.repoOwner,
              repo: cfg.repoName,
              fileName,
              byteLength: Buffer.byteLength(memoContent, "utf8"),
              htmlUrl: gistRes.data.html_url,
            },
          };
        } catch (err) {
          // If the GitHub OAuth connector lacks the `gist` scope (403/404), notarize onto the open ledger Issue
          const missingGistScope =
            err instanceof GatewayError &&
            !err.sabotaged &&
            (err.status === 403 || err.status === 404) &&
            ctx.githubIssueNumber !== null;
          if (!missingGistScope) {
            throw err;
          }

          const commentBody = [
            `### Notarized 1-Page Committee Memo (\`${fileName}\`)`,
            "",
            memoContent,
          ].join("\n");

          const commentRes = await gateway.request({
            connector: "github",
            hopId: "github-notarize-gist",
            path: `repos/${encodeURIComponent(cfg.repoOwner)}/${encodeURIComponent(cfg.repoName)}/issues/${ctx.githubIssueNumber}/comments`,
            method: "POST",
            headers: ghHeaders,
            timeoutMs: cfg.timeoutMs,
            responseSchema: GitHubIssueCommentSchema,
            body: { body: commentBody },
          });

          ctx.notarizedMemoRef = `comment-${commentRes.data.id}`;
          ctx.notarizedMemoUrl = commentRes.data.html_url;

          return {
            writeRef: `comment-${commentRes.data.id}`,
            externalUrl: commentRes.data.html_url,
            latencyMs: commentRes.latencyMs,
            payload: {
              mode: "issue_comment",
              refId: String(commentRes.data.id),
              owner: cfg.repoOwner,
              repo: cfg.repoName,
              fileName,
              byteLength: Buffer.byteLength(commentBody, "utf8"),
              htmlUrl: commentRes.data.html_url,
            },
          };
        }
      },
      verifyReadBack: async (ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "github");
        const ghHeaders = {
          Accept: "application/vnd.github+json",
          "User-Agent": "quibble-committee/0.1",
        };

        if (writeResult.payload.mode === "gist") {
          const res = await gateway.request({
            connector: "github",
            hopId: "github-notarize-gist",
            path: `gists/${encodeURIComponent(writeResult.payload.refId)}`,
            method: "GET",
            headers: ghHeaders,
            timeoutMs: cfg.timeoutMs,
            responseSchema: GitHubGistSchema,
          });

          if (res.corruptReadbackSabotaged) {
            throw new Error("GitHub Gist read-back checksum mismatch");
          }

          const fileEntry = res.data.files[writeResult.payload.fileName];
          const confirmedSize = fileEntry?.size ?? fileEntry?.content?.length ?? 0;
          const verified = res.data.id === writeResult.payload.refId && confirmedSize > 0;
          return {
            verified,
            verifyLatencyMs: res.latencyMs,
            proofHash: sha256Hex(`${res.data.id}:${res.data.html_url}:${confirmedSize}`),
            externalUrl: res.data.html_url,
            readBackSnippet: `Verified GitHub Gist ${res.data.id} (${confirmedSize} bytes)`,
            deadpanNote: "1-page notarized decision memo sealed in GitHub Gist with GET verification.",
            apiTrace: {
              writeMethod: "POST",
              writePath: "gateway/github/gists",
              writeStatus: 201,
              verifyMethod: "GET",
              verifyPath: `gateway/github/gists/${writeResult.payload.refId}`,
              verifyStatus: res.status,
              authMode: "fly_gateway_zero_secrets",
            },
          };
        }

        const res = await gateway.request({
          connector: "github",
          hopId: "github-notarize-gist",
          path: `repos/${encodeURIComponent(writeResult.payload.owner)}/${encodeURIComponent(writeResult.payload.repo)}/issues/comments/${encodeURIComponent(writeResult.payload.refId)}`,
          method: "GET",
          headers: ghHeaders,
          timeoutMs: cfg.timeoutMs,
          responseSchema: GitHubIssueCommentSchema,
        });

        if (res.corruptReadbackSabotaged) {
          throw new Error("GitHub issue memo comment read-back mismatch");
        }

        const verified =
          String(res.data.id) === writeResult.payload.refId &&
          (res.data.body ?? "").includes(ctx.runId);
        return {
          verified,
          verifyLatencyMs: res.latencyMs,
          proofHash: sha256Hex(`${res.data.id}:${res.data.html_url}`),
          externalUrl: res.data.html_url,
          readBackSnippet: `OAuth lacks gist scope; notarized memo comment #${res.data.id} verified via GET`,
          deadpanNote:
            "GitHub OAuth lacks gist scope; notarized memo archived onto public Issue ledger and verified via GET.",
          apiTrace: {
            writeMethod: "POST",
            writePath: `gateway/github/repos/${writeResult.payload.owner}/${writeResult.payload.repo}/issues/comments`,
            writeStatus: 201,
            verifyMethod: "GET",
            verifyPath: `gateway/github/repos/${writeResult.payload.owner}/${writeResult.payload.repo}/issues/comments/${writeResult.payload.refId}`,
            verifyStatus: res.status,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "github-notarize-gist",
          {
            fallback: "local-notarized-memo-vault",
            memoMarkdown: ctx.verdict.formalMemoMarkdown,
          },
        );
        return {
          fallbackRoute: "local-notarized-archive",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: `Notarized memo sealed locally (sha256=${ledger.proofHash.slice(0, 12)}) after GitHub outage.`,
          deadpanNote: "GitHub offline; Article 9 notarized memo archived to signed local ledger.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop6: ConnectorHop<{
      ts: string;
      channel: string;
      text: string;
      postedVia: "slack_bot" | "slack";
    }> = {
      ...HOP_DEFINITIONS[5]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("slack-bot-decree", "slack_bot");
        const botCfg = getConnectorConfig(config, "slack_bot");
        const userCfg = getConnectorConfig(config, "slack");
        const botConfigured = isConnectorConfigured(botCfg);
        const userConfigured = isConnectorConfigured(userCfg);

        if (!botConfigured && !userConfigured) {
          return {
            writeRef: `unconfigured-slack-bot-${ctx.runId}`,
            latencyMs: 0,
            payload: { ts: "", channel: botCfg.channelId, text: "", postedVia: "slack_bot" },
            skippedUnconfigured: true,
            skipHint:
              "Slack Bot Connector unconfigured; set connectors.slack_bot.connectionId in quibble.config.json.",
          };
        }

        const linkLines = [
          ctx.githubIssueUrl ? `<${ctx.githubIssueUrl}|GitHub Public Issue>` : null,
          ctx.notarizedMemoUrl ? `<${ctx.notarizedMemoUrl}|Notarized Memo>` : null,
        ].filter((v): v is string => Boolean(v));
        const decreeText = [
          `[quibble ${ctx.runId}] Executive Decree: ${ctx.verdict.oneLineAnswer}`,
          `Prompt: "${ctx.prompt}"`,
          linkLines.length > 0 ? `Artifacts: ${linkLines.join(" · ")}` : null,
        ]
          .filter(Boolean)
          .join("\n");

        const started = performance.now();
        let channel = await resolveSlackChannel(
          botConfigured ? "slack_bot" : "slack",
          "slack-bot-decree",
          botConfigured ? botCfg.channelId : userCfg.channelId,
          botConfigured ? botCfg.timeoutMs : userCfg.timeoutMs,
        );
        let postedVia: "slack_bot" | "slack" = botConfigured ? "slack_bot" : "slack";
        let finalTs: string | undefined;
        let botError = "";

        if (botConfigured) {
          let postRes = await gateway.request({
            connector: "slack_bot",
            hopId: "slack-bot-decree",
            path: "chat.postMessage",
            method: "POST",
            timeoutMs: botCfg.timeoutMs,
            responseSchema: SlackPostSchema,
            body: {
              channel,
              text: decreeText,
            },
          });

          if (!postRes.data.ok && postRes.data.error === "not_in_channel") {
            try {
              await gateway.request({
                connector: "slack_bot",
                hopId: "slack-bot-decree",
                path: "conversations.join",
                method: "POST",
                timeoutMs: botCfg.timeoutMs,
                responseSchema: SlackJoinSchema,
                body: { channel },
              });
            } catch {
              // Ignore join failure so we still retry post or fall back to user connector cleanly
            }

            postRes = await gateway.request({
              connector: "slack_bot",
              hopId: "slack-bot-decree",
              path: "chat.postMessage",
              method: "POST",
              timeoutMs: botCfg.timeoutMs,
              responseSchema: SlackPostSchema,
              body: {
                channel,
                text: decreeText,
              },
            });
          }

          if (postRes.data.ok && postRes.data.ts) {
            finalTs = postRes.data.ts;
            channel = postRes.data.channel ?? channel;
          } else {
            botError = postRes.data.error ?? "missing ts";
          }
        }

        if (!finalTs && userConfigured) {
          postedVia = "slack";
          const fallbackPost = await gateway.request({
            connector: "slack",
            hopId: "slack-bot-decree",
            path: "chat.postMessage",
            method: "POST",
            timeoutMs: userCfg.timeoutMs,
            responseSchema: SlackPostSchema,
            body: {
              channel,
              text: decreeText,
            },
          });
          if (!fallbackPost.data.ok || !fallbackPost.data.ts) {
            throw new Error(
              `Slack chat.postMessage failed (bot=${botError || "skipped"}, user=${fallbackPost.data.error ?? "missing ts"})`,
            );
          }
          finalTs = fallbackPost.data.ts;
          channel = fallbackPost.data.channel ?? channel;
        }

        if (!finalTs) {
          throw new Error(`Slack Bot chat.postMessage failed: ${botError || "missing ts"}`);
        }

        ctx.slackChannelId = channel;
        ctx.slackMessageTs = finalTs;
        ctx.slackMessageText = decreeText;

        return {
          writeRef: finalTs,
          latencyMs: Math.round(performance.now() - started),
          payload: {
            ts: finalTs,
            channel,
            text: decreeText,
            postedVia,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const connector = writeResult.payload.postedVia;
        const cfg = getConnectorConfig(config, connector);
        const res = await gateway.request({
          connector,
          hopId: "slack-bot-decree",
          path: "conversations.history",
          method: "GET",
          query: {
            channel: writeResult.payload.channel,
            latest: writeResult.payload.ts,
            inclusive: "true",
            limit: 1,
          },
          timeoutMs: cfg.timeoutMs,
          responseSchema: SlackHistorySchema,
        });

        if (res.corruptReadbackSabotaged) {
          throw new Error("Slack Bot decree read-back failed timestamp parity");
        }

        const matched = res.data.messages.some((m) => m.ts === writeResult.payload.ts);
        let permalink: string | null = null;
        if (res.data.ok && matched) {
          try {
            const permRes = await gateway.request({
              connector,
              hopId: "slack-bot-decree",
              path: "chat.getPermalink",
              method: "GET",
              query: {
                channel: writeResult.payload.channel,
                message_ts: writeResult.payload.ts,
              },
              timeoutMs: cfg.timeoutMs,
              maxRetries: 0,
              responseSchema: SlackPermalinkResponseSchema,
            });
            if (permRes.data.ok && permRes.data.permalink) {
              permalink = permRes.data.permalink;
            }
          } catch {
            // Optional permalink lookup when gateway/mock omits chat.getPermalink
          }
        }
        return {
          verified: res.data.ok && matched,
          verifyLatencyMs: res.latencyMs,
          proofHash: sha256Hex(`${writeResult.payload.channel}:${writeResult.payload.ts}`),
          externalUrl: permalink,
          readBackSnippet: `Posted decree ts=${writeResult.payload.ts} in ${writeResult.payload.channel} via ${connector}`,
          deadpanNote:
            connector === "slack_bot"
              ? "Executive committee decree broadcast by Slack Bot connector."
              : "Slack Bot lacked channel authorization; broadcast completed via Slack User fallback connector.",
          apiTrace: {
            writeMethod: "POST",
            writePath: `gateway/${connector}/chat.postMessage`,
            writeStatus: 200,
            verifyMethod: "GET",
            verifyPath: `gateway/${connector}/conversations.history?channel=${writeResult.payload.channel}&latest=${writeResult.payload.ts}`,
            verifyStatus: res.status,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "slack-bot-decree",
          {
            fallback: "local-executive-bulletin",
            verdict: ctx.verdict.oneLineAnswer,
          },
        );
        return {
          fallbackRoute: "local-executive-bulletin",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Slack Bot outage bypassed via local executive bulletin log.",
          deadpanNote: "Slack Bot unavailable; decree recorded locally under Article 9.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop7: ConnectorHop<{
      channel: string;
      targetTs: string | null;
      matchedTs: string;
      preview: string;
    }> = {
      ...HOP_DEFINITIONS[6]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("slack-user-audit", "slack");
        const cfg = getConnectorConfig(config, "slack");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-slack-user-${ctx.runId}`,
            latencyMs: 0,
            payload: {
              channel: cfg.channelId,
              targetTs: ctx.slackMessageTs,
              matchedTs: "",
              preview: "",
            },
            skippedUnconfigured: true,
            skipHint:
              "Slack User Connector unconfigured; set connectors.slack.connectionId in quibble.config.json.",
          };
        }

        const channel =
          ctx.slackChannelId ??
          (await resolveSlackChannel("slack", "slack-user-audit", cfg.channelId, cfg.timeoutMs));

        const historyRes = await gateway.request({
          connector: "slack",
          hopId: "slack-user-audit",
          path: "conversations.history",
          method: "GET",
          query: {
            channel,
            limit: 5,
          },
          timeoutMs: cfg.timeoutMs,
          responseSchema: SlackHistorySchema,
        });

        if (!historyRes.data.ok) {
          throw new Error(
            `Slack User conversations.history failed: ${historyRes.data.error ?? "unknown error"}`,
          );
        }

        const matchedMsg = historyRes.data.messages.find((m) =>
          ctx.slackMessageTs ? m.ts === ctx.slackMessageTs : (m.text ?? "").includes(ctx.runId),
        );
        if (!matchedMsg?.ts) {
          throw new Error(
            `Slack User audit could not locate bot message (ts=${ctx.slackMessageTs ?? ctx.runId}) in channel ${channel}`,
          );
        }

        const preview = (matchedMsg.text ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
        return {
          writeRef: matchedMsg.ts,
          latencyMs: historyRes.latencyMs,
          payload: {
            channel,
            targetTs: ctx.slackMessageTs,
            matchedTs: matchedMsg.ts,
            preview,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "slack");
        const authRes = await gateway.request({
          connector: "slack",
          hopId: "slack-user-audit",
          path: "auth.test",
          method: "GET",
          timeoutMs: cfg.timeoutMs,
          responseSchema: SlackAuthTestSchema,
        });

        if (authRes.corruptReadbackSabotaged) {
          throw new Error("Slack User audit identity parity failed");
        }

        const tsMatches =
          !writeResult.payload.targetTs ||
          writeResult.payload.matchedTs === writeResult.payload.targetTs;
        const verified = authRes.data.ok && tsMatches;
        const auditorHandle = authRes.data.user ? `@${authRes.data.user}` : "user_connector";

        let permalink: string | null = null;
        if (verified && writeResult.payload.matchedTs) {
          try {
            const permRes = await gateway.request({
              connector: "slack",
              hopId: "slack-user-audit",
              path: "chat.getPermalink",
              method: "GET",
              query: {
                channel: writeResult.payload.channel,
                message_ts: writeResult.payload.matchedTs,
              },
              timeoutMs: cfg.timeoutMs,
              maxRetries: 0,
              responseSchema: SlackPermalinkResponseSchema,
            });
            if (permRes.data.ok && permRes.data.permalink) {
              permalink = permRes.data.permalink;
            }
          } catch {
            // Optional permalink lookup when gateway/mock omits chat.getPermalink
          }
        }

        return {
          verified,
          verifyLatencyMs: authRes.latencyMs,
          proofHash: sha256Hex(
            `${writeResult.payload.channel}:${writeResult.payload.matchedTs}:${auditorHandle}`,
          ),
          externalUrl: permalink,
          readBackSnippet: `Verified ts=${writeResult.payload.matchedTs} via ${auditorHandle}: "${writeResult.payload.preview}"`,
          deadpanNote: "Bot decree independently audited by connected human Slack account.",
          apiTrace: {
            writeMethod: "GET",
            writePath: `gateway/slack/conversations.history?channel=${writeResult.payload.channel}`,
            writeStatus: 200,
            verifyMethod: "GET",
            verifyPath: "gateway/slack/auth.test",
            verifyStatus: authRes.status,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "slack-user-audit",
          {
            fallback: "local-slack-user-audit",
            targetTs: ctx.slackMessageTs,
          },
        );
        return {
          fallbackRoute: "local-slack-audit",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Slack User audit bypassed to signed local audit log under Article 9.",
          deadpanNote: "Slack User audit unavailable; verification transcript sealed locally.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop8: ConnectorHop<{
      mailId: string | null;
      githubClosed: boolean;
      issueNumber: number | null;
      mailConfigured: boolean;
      githubConfigured: boolean;
    }> = {
      ...HOP_DEFINITIONS[7]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("agentmail-deliver-and-close", "agentmail");
        const mailCfg = getConnectorConfig(config, "agentmail");
        const ghCfg = getConnectorConfig(config, "github");
        const mailConfigured = isConnectorConfigured(mailCfg);
        const githubConfigured = isConnectorConfigured(ghCfg);

        if (!mailConfigured && !githubConfigured) {
          return {
            writeRef: `unconfigured-final-${ctx.runId}`,
            latencyMs: 0,
            payload: {
              mailId: null,
              githubClosed: false,
              issueNumber: ctx.githubIssueNumber,
              mailConfigured: false,
              githubConfigured: false,
            },
            skippedUnconfigured: true,
            skipHint:
              "AgentMail and GitHub connectors unconfigured; configure connectionIds in quibble.config.json.",
          };
        }

        const started = performance.now();
        let mailId: string | null = null;
        if (mailConfigured) {
          const recipient = ctx.recipientEmail?.trim() || mailCfg.defaultRecipient;
          const mailRes = await gateway.request({
            connector: "agentmail",
            hopId: "agentmail-deliver-and-close",
            path: `v0/inboxes/${encodeURIComponent(mailCfg.inboxId)}/messages/send`,
            method: "POST",
            timeoutMs: mailCfg.timeoutMs,
            responseSchema: AgentMailSendSchema,
            body: {
              to: [recipient],
              subject: `[quibble:${ctx.runId}] Official 1-Line Verdict`,
              text: [
                ctx.verdict.oneLineAnswer,
                "",
                ctx.githubIssueUrl ? `GitHub Record: ${ctx.githubIssueUrl}` : "",
                ctx.notarizedMemoUrl ? `GitHub Notarized Memo: ${ctx.notarizedMemoUrl}` : "",
                ctx.slackChannelId && ctx.slackMessageTs
                  ? `Slack Decree: channel=${ctx.slackChannelId} ts=${ctx.slackMessageTs}`
                  : "",
              ]
                .filter(Boolean)
                .join("\n"),
            },
          });
          mailId = mailRes.data.message_id ?? mailRes.data.id ?? `sent-${ctx.runId}`;
        }

        let githubClosed = false;
        if (githubConfigured && ctx.githubIssueNumber !== null) {
          await gateway.request({
            connector: "github",
            hopId: "agentmail-deliver-and-close",
            path: `repos/${encodeURIComponent(ghCfg.repoOwner)}/${encodeURIComponent(ghCfg.repoName)}/issues/${ctx.githubIssueNumber}/comments`,
            method: "POST",
            headers: {
              Accept: "application/vnd.github+json",
              "User-Agent": "quibble-committee/0.1",
            },
            timeoutMs: ghCfg.timeoutMs,
            body: { body: "Bureaucracy Satisfied. All verified connector receipts archived." },
          });

          const closeRes = await gateway.request({
            connector: "github",
            hopId: "agentmail-deliver-and-close",
            path: `repos/${encodeURIComponent(ghCfg.repoOwner)}/${encodeURIComponent(ghCfg.repoName)}/issues/${ctx.githubIssueNumber}`,
            method: "PATCH",
            headers: {
              Accept: "application/vnd.github+json",
              "User-Agent": "quibble-committee/0.1",
            },
            timeoutMs: ghCfg.timeoutMs,
            responseSchema: GitHubIssueSchema,
            body: {
              state: "closed",
              state_reason: "completed",
            },
          });
          githubClosed = closeRes.data.state === "closed";
        }

        return {
          writeRef: mailId ?? `issue-${ctx.githubIssueNumber ?? ctx.runId}-closed`,
          externalUrl: ctx.githubIssueUrl,
          latencyMs: Math.round(performance.now() - started),
          payload: {
            mailId,
            githubClosed,
            issueNumber: ctx.githubIssueNumber,
            mailConfigured,
            githubConfigured,
          },
        };
      },
      verifyReadBack: async (ctx, writeResult) => {
        const ghCfg = getConnectorConfig(config, "github");
        const started = performance.now();

        if (gateway.isCorruptReadbackSabotaged("agentmail", "agentmail-deliver-and-close")) {
          throw new Error("Final dispatch read-back checksum mismatch");
        }

        let ghState = "not_applicable";
        if (writeResult.payload.githubConfigured && writeResult.payload.issueNumber !== null) {
          const checkRes = await gateway.request({
            connector: "github",
            hopId: "agentmail-deliver-and-close",
            path: `repos/${encodeURIComponent(ghCfg.repoOwner)}/${encodeURIComponent(ghCfg.repoName)}/issues/${writeResult.payload.issueNumber}`,
            method: "GET",
            headers: {
              Accept: "application/vnd.github+json",
              "User-Agent": "quibble-committee/0.1",
            },
            timeoutMs: ghCfg.timeoutMs,
            responseSchema: GitHubIssueSchema,
          });
          if (checkRes.data.state !== "closed") {
            throw new Error(
              `Expected GitHub issue #${writeResult.payload.issueNumber} state === "closed", got "${checkRes.data.state}"`,
            );
          }
          ghState = checkRes.data.state;
        }

        const mailCfg = getConnectorConfig(config, "agentmail");
        let mailVerifiedDetail = "";
        let mailReadBackPath: string | null = null;
        let mailVerifyStatus: number | null = null;
        if (writeResult.payload.mailConfigured && writeResult.payload.mailId) {
          const singlePath = `v0/inboxes/${encodeURIComponent(mailCfg.inboxId)}/messages/${encodeURIComponent(writeResult.payload.mailId)}`;
          try {
            const msgCheck = await gateway.request({
              connector: "agentmail",
              hopId: "agentmail-deliver-and-close",
              path: singlePath,
              method: "GET",
              timeoutMs: mailCfg.timeoutMs,
              maxRetries: 0,
              responseSchema: AgentMailSingleReadSchema,
            });
            mailReadBackPath = `gateway/agentmail/${singlePath}`;
            mailVerifyStatus = msgCheck.status;
            if (msgCheck.data.subject) {
              mailVerifiedDetail = ` (${msgCheck.data.subject})`;
            }
          } catch {
            // Async mail indexing or test mock without per-message GET route remains non-fatal
          }
        }

        const proofHash = sha256Hex(
          `${ctx.runId}:${writeResult.payload.mailId ?? "no-mail"}:${ghState}`,
        );
        return {
          verified: true,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash,
          externalUrl: ctx.githubIssueUrl,
          readBackSnippet: `Final verdict dispatched (mail=${writeResult.payload.mailId ?? "skipped"}${mailVerifiedDetail}) and GitHub issue state=${ghState}`,
          deadpanNote: "Bureaucracy Satisfied: final answer delivered and public issue sealed.",
          apiTrace: {
            writeMethod: writeResult.payload.mailConfigured ? "POST" : "PATCH",
            writePath: writeResult.payload.mailConfigured
              ? `gateway/agentmail/v0/inboxes/${mailCfg.inboxId}/messages/send`
              : `gateway/github/repos/${ghCfg.repoOwner}/${ghCfg.repoName}/issues/${writeResult.payload.issueNumber}`,
            writeStatus: 200,
            verifyMethod: "GET",
            verifyPath:
              mailReadBackPath ??
              (writeResult.payload.issueNumber !== null
                ? `gateway/github/repos/${ghCfg.repoOwner}/${ghCfg.repoName}/issues/${writeResult.payload.issueNumber}`
                : null),
            verifyStatus: mailVerifyStatus ?? 200,
            authMode: "fly_gateway_zero_secrets",
          },
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "agentmail-deliver-and-close",
          {
            fallback: "local-final-dispatch-envelope",
            oneLineAnswer: ctx.verdict.oneLineAnswer,
            githubIssueUrl: ctx.githubIssueUrl,
            notarizedMemoUrl: ctx.notarizedMemoUrl,
          },
        );
        return {
          fallbackRoute: "local-final-envelope",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "AgentMail outage bypassed; final 1-line verdict sealed in local dispatch envelope.",
          deadpanNote: "Final dispatch rerouted locally under Article 9.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    return [hop1, hop2, hop3, hop4, hop5, hop6, hop7, hop8];
  }
}
