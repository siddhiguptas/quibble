import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  CommitteeMessageEvent,
  CommitteeVerdict,
  ConnectorKey,
  ExecutionMode,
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

const BoxUploadSchema = z.object({
  entries: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        sha1: z.string().optional(),
      }),
    )
    .min(1),
});

const BoxFileInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  sha1: z.string().optional(),
});

const SlackPostSchema = z.object({
  ok: z.boolean(),
  ts: z.string().optional(),
  channel: z.string().optional(),
  error: z.string().optional(),
});

const SlackHistorySchema = z.object({
  ok: z.boolean(),
  messages: z
    .array(
      z.object({
        ts: z.string().optional(),
        text: z.string().optional(),
      }),
    )
    .default([]),
});

const PushoverSendSchema = z.object({
  status: z.number().int(),
  request: z.string(),
  receipt: z.string().optional(),
});

export interface HopWriteOutcome<TWrite = unknown> {
  readonly writeRef: string;
  readonly latencyMs: number;
  readonly payload: TWrite;
  readonly externalUrl?: string | null;
  readonly skippedUnconfigured?: boolean;
  readonly skipHint?: string;
}

export interface HopReadBackOutcome {
  readonly verified: boolean;
  readonly verifyLatencyMs: number;
  readonly proofHash: string;
  readonly readBackSnippet: string;
  readonly externalUrl?: string | null;
  readonly deadpanNote: string;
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
  boxFileId: string | null;
  boxFileUrl: string | null;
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
      boxFileId: null,
      boxFileUrl: null,
      agentMailIntakeRef: null,
    };

    const receipts: HopReceipt[] = [];

    for (const hop of this.hops) {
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

    const hop1: ConnectorHop<{ mode: "agentmail" | "web"; ref: string; subject: string }> = {
      ...HOP_DEFINITIONS[0]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("intake-agentmail", "agentmail");
        const cfg = getConnectorConfig(config, "agentmail");
        const started = performance.now();

        if (isConnectorConfigured(cfg)) {
          const res = await gateway.request({
            connector: "agentmail",
            hopId: "intake-agentmail",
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
        if (gateway.isCorruptReadbackSabotaged("agentmail", "intake-agentmail")) {
          throw new Error("Sabotaged read-back checksum mismatch on intake docket");
        }
        const runRecord = store.getRunRecord(ctx.runId);
        const verified = runRecord !== null && runRecord.prompt === ctx.prompt;
        const proofHash = sha256Hex(`${ctx.runId}:${writeResult.writeRef}:${ctx.prompt}`);
        return {
          verified,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash,
          readBackSnippet: `Confirmed intake docket ${writeResult.writeRef} via ${writeResult.payload.mode} channel`,
          deadpanNote:
            writeResult.payload.mode === "agentmail"
              ? "Intake stamped from AgentMail inbox and cross-checked in SQLite."
              : "Web intake docket notarized in SQLite (AgentMail inbox optional).",
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "intake-agentmail",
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
          readBackSnippet: `Pinecone (${writeResult.payload.apiFamily}) upserted ${writeResult.payload.upsertedCount} doc; ${writeResult.payload.priorMatchesCount} prior matches; index vectors=${totalVectors}`,
          deadpanNote:
            "Semantic precedent searched and new committee docket upserted via Pinecone 2026-07 Documents API.",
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

    const hop5: ConnectorHop<{ fileId: string; name: string; sha1: string | null }> = {
      ...HOP_DEFINITIONS[4]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("box-notarize-memo", "box");
        const cfg = getConnectorConfig(config, "box");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-box-${ctx.runId}`,
            latencyMs: 0,
            payload: { fileId: "", name: "", sha1: null },
            skippedUnconfigured: true,
            skipHint:
              "Box Connector unconfigured; set connectors.box.connectionId in quibble.config.json.",
          };
        }

        const memoContent = [
          `# Notarized Committee Decision Memo`,
          `- Run ID: ${ctx.runId}`,
          `- Prompt: ${ctx.prompt}`,
          `- Final Verdict: ${ctx.verdict.oneLineAnswer}`,
          "",
          ctx.verdict.formalMemoMarkdown,
        ].join("\n");

        const form = new FormData();
        form.append(
          "attributes",
          JSON.stringify({
            name: `quibble-memo-${ctx.runId}.md`,
            parent: { id: cfg.folderId },
          }),
        );
        form.append(
          "file",
          new Blob([memoContent], { type: "text/markdown" }),
          `quibble-memo-${ctx.runId}.md`,
        );

        const res = await gateway.request({
          connector: "box",
          hopId: "box-notarize-memo",
          path: "2.0/files/content",
          method: "POST",
          formData: form,
          timeoutMs: cfg.timeoutMs,
          responseSchema: BoxUploadSchema,
        });

        const uploaded = res.data.entries[0]!;
        ctx.boxFileId = uploaded.id;
        ctx.boxFileUrl = `https://app.box.com/file/${uploaded.id}`;

        return {
          writeRef: uploaded.id,
          externalUrl: ctx.boxFileUrl,
          latencyMs: res.latencyMs,
          payload: {
            fileId: uploaded.id,
            name: uploaded.name,
            sha1: uploaded.sha1 ?? null,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "box");
        const res = await gateway.request({
          connector: "box",
          hopId: "box-notarize-memo",
          path: `2.0/files/${encodeURIComponent(writeResult.payload.fileId)}`,
          method: "GET",
          query: { fields: "id,name,sha1" },
          timeoutMs: cfg.timeoutMs,
          responseSchema: BoxFileInfoSchema,
        });

        if (res.corruptReadbackSabotaged) {
          throw new Error("Box read-back returned mismatched SHA-1 digest");
        }

        const verified = res.data.id === writeResult.payload.fileId;
        const shaDigest = res.data.sha1 ?? writeResult.payload.sha1 ?? sha256Hex(res.data.name);
        return {
          verified,
          verifyLatencyMs: res.latencyMs,
          proofHash: shaDigest,
          externalUrl: `https://app.box.com/file/${res.data.id}`,
          readBackSnippet: `Verified Box file ${res.data.name} (id=${res.data.id}, sha1=${shaDigest.slice(0, 12)})`,
          deadpanNote: "1-page notarized decision memo archived in Box with checksum verification.",
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "box-notarize-memo",
          {
            fallback: "local-notarized-memo-vault",
            memoMarkdown: ctx.verdict.formalMemoMarkdown,
          },
        );
        return {
          fallbackRoute: "local-notarized-archive",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: `Notarized memo sealed locally (sha256=${ledger.proofHash.slice(0, 12)}) after Box outage.`,
          deadpanNote: "Box offline; Article 9 notarized memo archived to signed local ledger.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop6: ConnectorHop<{ ts: string; channel: string }> = {
      ...HOP_DEFINITIONS[5]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("slack-briefing", "slack");
        const cfg = getConnectorConfig(config, "slack");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-slack-${ctx.runId}`,
            latencyMs: 0,
            payload: { ts: "", channel: cfg.channelId },
            skippedUnconfigured: true,
            skipHint:
              "Slack Connector unconfigured; set connectors.slack.connectionId in quibble.config.json.",
          };
        }

        const res = await gateway.request({
          connector: "slack",
          hopId: "slack-briefing",
          path: "chat.postMessage",
          method: "POST",
          timeoutMs: cfg.timeoutMs,
          responseSchema: SlackPostSchema,
          body: {
            channel: cfg.channelId,
            text: `[quibble ${ctx.runId}] Executive Decision: ${ctx.verdict.oneLineAnswer}`,
            blocks: [
              {
                type: "section",
                text: {
                  type: "mrkdwn",
                  text: `*Quibble Executive Briefing* (\`${ctx.runId}\`)\n*Prompt:* ${ctx.prompt}\n*Verdict:* ${ctx.verdict.oneLineAnswer}`,
                },
              },
            ],
          },
        });

        if (!res.data.ok || !res.data.ts) {
          throw new Error(`Slack chat.postMessage failed: ${res.data.error ?? "missing ts"}`);
        }

        return {
          writeRef: res.data.ts,
          latencyMs: res.latencyMs,
          payload: {
            ts: res.data.ts,
            channel: res.data.channel ?? cfg.channelId,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const cfg = getConnectorConfig(config, "slack");
        const res = await gateway.request({
          connector: "slack",
          hopId: "slack-briefing",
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
          throw new Error("Slack read-back failed timestamp parity");
        }

        const matched = res.data.messages.some((m) => m.ts === writeResult.payload.ts);
        return {
          verified: res.data.ok && matched,
          verifyLatencyMs: res.latencyMs,
          proofHash: sha256Hex(`${writeResult.payload.channel}:${writeResult.payload.ts}`),
          readBackSnippet: `Verified Slack message ts=${writeResult.payload.ts} in channel ${writeResult.payload.channel}`,
          deadpanNote: "Executive committee briefing confirmed on Slack timeline.",
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "slack-briefing",
          {
            fallback: "local-executive-bulletin",
            verdict: ctx.verdict.oneLineAnswer,
          },
        );
        return {
          fallbackRoute: "local-executive-bulletin",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Slack outage bypassed via local executive bulletin log.",
          deadpanNote: "Slack unavailable; executive card recorded locally under Article 9.",
          latencyMs: Math.round(performance.now() - started),
        };
      },
    };

    const hop7: ConnectorHop<{ requestId: string; receiptId: string | null }> = {
      ...HOP_DEFINITIONS[6]!,
      execute: async (ctx) => {
        this.assertNotSabotaged("pushover-alert", "pushover");
        const cfg = getConnectorConfig(config, "pushover");
        if (!isConnectorConfigured(cfg)) {
          return {
            writeRef: `unconfigured-pushover-${ctx.runId}`,
            latencyMs: 0,
            payload: { requestId: "", receiptId: null },
            skippedUnconfigured: true,
            skipHint:
              "Pushover Custom Connector unconfigured; set connectors.pushover.connectionId in quibble.config.json.",
          };
        }

        const res = await gateway.request({
          connector: "pushover",
          hopId: "pushover-alert",
          path: "1/messages.json",
          method: "POST",
          timeoutMs: cfg.timeoutMs,
          responseSchema: PushoverSendSchema,
          body: {
            title: `quibble [${ctx.runId}]`,
            message: ctx.verdict.oneLineAnswer.slice(0, 240),
            url: ctx.githubIssueUrl ?? undefined,
            priority: 0,
          },
        });

        if (res.data.status !== 1 || !res.data.request) {
          throw new Error("Pushover dispatch did not return status=1 and request ID");
        }

        return {
          writeRef: res.data.request,
          latencyMs: res.latencyMs,
          payload: {
            requestId: res.data.request,
            receiptId: res.data.receipt ?? null,
          },
        };
      },
      verifyReadBack: async (_ctx, writeResult) => {
        const started = performance.now();
        if (gateway.isCorruptReadbackSabotaged("pushover", "pushover-alert")) {
          throw new Error("Pushover delivery receipt mismatch");
        }
        const verified = writeResult.payload.requestId.length > 0;
        return {
          verified,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash: sha256Hex(writeResult.payload.requestId),
          readBackSnippet: `Confirmed Pushover delivery request=${writeResult.payload.requestId}`,
          deadpanNote: "Physical mobile pager alert acknowledged by Pushover gateway.",
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "pushover-alert",
          {
            fallback: "local-pager-spool",
            message: ctx.verdict.oneLineAnswer,
          },
        );
        return {
          fallbackRoute: "local-pager-spool",
          writeRef: ledger.filePath,
          proofHash: ledger.proofHash,
          readBackSnippet: "Pushover pager offline; mobile alert queued in local spool.",
          deadpanNote: "Pushover unavailable; pager dispatch recorded locally under Article 9.",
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
        this.assertNotSabotaged("agentmail-deliver", "agentmail");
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
            hopId: "agentmail-deliver",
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
                ctx.boxFileUrl ? `Box Notarized Memo: ${ctx.boxFileUrl}` : "",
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
            hopId: "agentmail-deliver",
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
            hopId: "agentmail-deliver",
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

        if (gateway.isCorruptReadbackSabotaged("agentmail", "agentmail-deliver")) {
          throw new Error("Final dispatch read-back checksum mismatch");
        }

        let ghState = "not_applicable";
        if (writeResult.payload.githubConfigured && writeResult.payload.issueNumber !== null) {
          const checkRes = await gateway.request({
            connector: "github",
            hopId: "agentmail-deliver",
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

        const proofHash = sha256Hex(
          `${ctx.runId}:${writeResult.payload.mailId ?? "no-mail"}:${ghState}`,
        );
        return {
          verified: true,
          verifyLatencyMs: Math.round(performance.now() - started),
          proofHash,
          externalUrl: ctx.githubIssueUrl,
          readBackSnippet: `Final verdict dispatched (mail=${writeResult.payload.mailId ?? "skipped"}) and GitHub issue state=${ghState}`,
          deadpanNote: "Bureaucracy Satisfied: final answer delivered and public issue sealed.",
        };
      },
      fallback: async (ctx) => {
        const started = performance.now();
        const ledger = await writeFallbackLedgerArtifact(
          ctx.artifactsDir,
          ctx.runId,
          "agentmail-deliver",
          {
            fallback: "local-final-dispatch-envelope",
            oneLineAnswer: ctx.verdict.oneLineAnswer,
            githubIssueUrl: ctx.githubIssueUrl,
            boxFileUrl: ctx.boxFileUrl,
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
