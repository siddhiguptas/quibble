import { z } from "zod";
import type { PrecedentEntry } from "@quibble/shared";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../config/quibble.config.js";
import { GatewayClient, GatewayError } from "../gateway/GatewayClient.js";
import type { SqliteStateStore } from "../persistence/SqliteStateStore.js";

const PineconeDocumentsSearchResponseSchema = z.object({
  matches: z
    .array(
      z.object({
        _id: z.string(),
        _score: z.number().optional(),
        chunk_text: z.string().optional(),
        runId: z.string().optional(),
        prompt: z.string().optional(),
        offense: z.string().optional(),
        outcome: z.string().optional(),
        impatient: z.boolean().optional(),
        createdAt: z.string().optional(),
      }),
    )
    .default([]),
});

const PineconeLegacyRecordsSearchSchema = z.object({
  result: z
    .object({
      hits: z
        .array(
          z.object({
            _id: z.string(),
            _score: z.number().optional(),
            fields: z.record(z.string(), z.unknown()).optional(),
          }),
        )
        .default([]),
    })
    .optional(),
});

export interface PrecedentLookupResult {
  readonly source: "pinecone" | "local_ledger";
  readonly matches: PrecedentEntry[];
  readonly remoteError: string | null;
}

function isEndpointMismatchError(err: unknown): boolean {
  return (
    err instanceof GatewayError &&
    err.status !== null &&
    (err.status === 404 || err.status === 405 || err.status === 400)
  );
}

export class PineconeMemoryClient {
  private readonly config: Readonly<QuibbleConfig>;
  private readonly gateway: GatewayClient;
  private readonly store: SqliteStateStore;

  constructor(
    config: Readonly<QuibbleConfig>,
    gateway: GatewayClient,
    store: SqliteStateStore,
  ) {
    this.config = config;
    this.gateway = gateway;
    this.store = store;
  }

  private getPineconeHeaders(contentType = "application/json"): Record<string, string> {
    const cfg = getConnectorConfig(this.config, "pinecone");
    return {
      "Content-Type": contentType,
      "X-Pinecone-Api-Version": cfg.apiVersion,
    };
  }

  async queryPrecedents(prompt: string, topK = 5): Promise<PrecedentLookupResult> {
    const pineconeCfg = getConnectorConfig(this.config, "pinecone");
    const localMatches = this.store.queryPrecedentGrudges(prompt, topK);

    if (!isConnectorConfigured(pineconeCfg)) {
      return {
        source: "local_ledger",
        matches: localMatches,
        remoteError: null,
      };
    }

    try {
      let remoteMatches: PrecedentEntry[] = [];

      if (pineconeCfg.apiMode === "legacy_records") {
        remoteMatches = await this.searchLegacyRecords(pineconeCfg.namespace, prompt, topK);
      } else {
        try {
          const response = await this.gateway.request({
            connector: "pinecone",
            path: `namespaces/${encodeURIComponent(pineconeCfg.namespace)}/documents/search`,
            method: "POST",
            headers: this.getPineconeHeaders("application/json"),
            timeoutMs: pineconeCfg.timeoutMs,
            maxRetries: 1,
            responseSchema: PineconeDocumentsSearchResponseSchema,
            body: {
              top_k: topK,
              score_by: [
                {
                  type: "embed",
                  fields: ["chunk_text"],
                  query: prompt,
                },
              ],
              include_fields: [
                "chunk_text",
                "runId",
                "prompt",
                "offense",
                "outcome",
                "impatient",
                "createdAt",
              ],
            },
          });

          remoteMatches = response.data.matches.map((match) => ({
            id: match._id,
            prompt: match.prompt ?? match.chunk_text ?? "Prior committee docket",
            offense:
              match.offense ??
              (match.impatient ? "Petitioner exhibited unseemly haste" : "Historical docket"),
            outcome: match.outcome ?? "Archived in Pinecone grudge index",
            source: "pinecone",
            score: match._score ?? null,
            createdAt: match.createdAt ?? new Date().toISOString(),
          }));
        } catch (err) {
          if (pineconeCfg.apiMode === "auto" && isEndpointMismatchError(err)) {
            remoteMatches = await this.searchLegacyRecords(
              pineconeCfg.namespace,
              prompt,
              topK,
            );
          } else {
            throw err;
          }
        }
      }

      const filteredRemote = remoteMatches.filter(
        (entry) => entry.score === null || entry.score >= 0.25,
      );

      const seenIds = new Set<string>();
      const seenPrompts = new Set<string>();
      const deduped: PrecedentEntry[] = [];
      for (const entry of [...filteredRemote, ...localMatches]) {
        if (seenIds.has(entry.id)) {
          continue;
        }
        const normPrompt = entry.prompt
          .split("|")[0]
          ?.trim()
          .toLowerCase();
        if (normPrompt && seenPrompts.has(normPrompt)) {
          continue;
        }
        seenIds.add(entry.id);
        if (normPrompt) {
          seenPrompts.add(normPrompt);
        }
        deduped.push(entry);
      }

      return {
        source: "pinecone",
        matches: deduped.slice(0, topK),
        remoteError: null,
      };
    } catch (err) {
      return {
        source: "local_ledger",
        matches: localMatches,
        remoteError: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async searchLegacyRecords(
    namespace: string,
    prompt: string,
    topK: number,
  ): Promise<PrecedentEntry[]> {
    const pineconeCfg = getConnectorConfig(this.config, "pinecone");
    const res = await this.gateway.request({
      connector: "pinecone",
      path: `records/namespaces/${encodeURIComponent(namespace)}/search`,
      method: "POST",
      headers: this.getPineconeHeaders("application/json"),
      timeoutMs: pineconeCfg.timeoutMs,
      maxRetries: 1,
      responseSchema: PineconeLegacyRecordsSearchSchema,
      body: {
        query: {
          inputs: { text: prompt },
          top_k: topK,
        },
        fields: ["chunk_text", "runId", "prompt", "offense", "outcome", "impatient", "createdAt"],
      },
    });

    const hits = res.data.result?.hits ?? [];
    return hits.map((hit) => {
      const fields = hit.fields ?? {};
      const chunkText = typeof fields.chunk_text === "string" ? fields.chunk_text : undefined;
      return {
        id: hit._id,
        prompt:
          typeof fields.prompt === "string"
            ? fields.prompt
            : chunkText ?? "Prior committee docket",
        offense:
          typeof fields.offense === "string"
            ? fields.offense
            : fields.impatient === true
              ? "Petitioner exhibited haste"
              : "Historical docket",
        outcome:
          typeof fields.outcome === "string"
            ? fields.outcome
            : "Archived in Pinecone grudge index",
        source: "pinecone",
        score: hit._score ?? null,
        createdAt:
          typeof fields.createdAt === "string"
            ? fields.createdAt
            : new Date().toISOString(),
      };
    });
  }

  async recordGrudge(input: {
    readonly id: string;
    readonly prompt: string;
    readonly offense: string;
    readonly outcome: string;
    readonly impatient?: boolean;
  }): Promise<{
    readonly storedLocal: boolean;
    readonly syncedRemote: boolean;
    readonly error: string | null;
  }> {
    const pineconeCfg = getConnectorConfig(this.config, "pinecone");
    const createdAt = new Date().toISOString();
    const isImpatient =
      input.impatient ?? /impati|refused|hostage|hurry/i.test(`${input.offense} ${input.outcome}`);

    this.store.addPrecedentGrudge({
      id: input.id,
      prompt: input.prompt,
      offense: input.offense,
      outcome: input.outcome,
      source: isConnectorConfigured(pineconeCfg) ? "pinecone" : "local_ledger",
      createdAt,
    });

    if (!isConnectorConfigured(pineconeCfg)) {
      return { storedLocal: true, syncedRemote: false, error: null };
    }

    const chunkText = `${input.prompt} | Offense: ${input.offense} | Outcome: ${input.outcome}`;

    try {
      if (pineconeCfg.apiMode === "legacy_records") {
        await this.upsertLegacyRecords(pineconeCfg.namespace, {
          _id: input.id,
          chunk_text: chunkText,
          runId: input.id,
          prompt: input.prompt.slice(0, 300),
          offense: input.offense.slice(0, 300),
          outcome: input.outcome.slice(0, 300),
          impatient: isImpatient,
          createdAt,
        });
        return { storedLocal: true, syncedRemote: true, error: null };
      }

      try {
        await this.gateway.request({
          connector: "pinecone",
          path: `namespaces/${encodeURIComponent(pineconeCfg.namespace)}/documents/upsert`,
          method: "POST",
          headers: this.getPineconeHeaders("application/json"),
          timeoutMs: pineconeCfg.timeoutMs,
          maxRetries: 1,
          body: {
            documents: [
              {
                _id: input.id,
                chunk_text: chunkText.slice(0, 1200),
                runId: input.id,
                prompt: input.prompt.slice(0, 300),
                offense: input.offense.slice(0, 300),
                outcome: input.outcome.slice(0, 300),
                impatient: isImpatient,
                createdAt,
              },
            ],
          },
        });
      } catch (err) {
        if (pineconeCfg.apiMode === "auto" && isEndpointMismatchError(err)) {
          await this.upsertLegacyRecords(pineconeCfg.namespace, {
            _id: input.id,
            chunk_text: chunkText,
            runId: input.id,
            prompt: input.prompt.slice(0, 300),
            offense: input.offense.slice(0, 300),
            outcome: input.outcome.slice(0, 300),
            impatient: isImpatient,
            createdAt,
          });
        } else {
          throw err;
        }
      }

      return { storedLocal: true, syncedRemote: true, error: null };
    } catch (err) {
      return {
        storedLocal: true,
        syncedRemote: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async upsertLegacyRecords(
    namespace: string,
    record: Record<string, unknown>,
  ): Promise<void> {
    const pineconeCfg = getConnectorConfig(this.config, "pinecone");
    await this.gateway.request({
      connector: "pinecone",
      path: `records/namespaces/${encodeURIComponent(namespace)}/upsert`,
      method: "POST",
      headers: this.getPineconeHeaders("application/x-ndjson"),
      timeoutMs: pineconeCfg.timeoutMs,
      maxRetries: 1,
      rawBody: `${JSON.stringify(record)}\n`,
    });
  }
}
