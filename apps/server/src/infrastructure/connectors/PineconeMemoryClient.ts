import crypto from "node:crypto";
import { z } from "zod";
import type { PrecedentEntry } from "@quibble/shared";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../config/quibble.config.js";
import type { GatewayClient } from "../gateway/GatewayClient.js";
import type { SqliteStateStore } from "../persistence/SqliteStateStore.js";

const PineconeQueryResponseSchema = z.object({
  matches: z
    .array(
      z.object({
        id: z.string(),
        score: z.number().optional(),
        metadata: z
          .object({
            prompt: z.string().optional(),
            offense: z.string().optional(),
            outcome: z.string().optional(),
            createdAt: z.string().optional(),
          })
          .optional(),
      }),
    )
    .default([]),
});

function deterministicEmbedding(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .split(/\W+/)
    .filter((token) => token.length >= 2);

  if (tokens.length === 0) {
    vec[0] = 1;
    return vec;
  }

  for (const token of tokens) {
    const digest = crypto.createHash("sha256").update(token).digest();
    const bucket = (digest[0] ?? 0) % dims;
    const sign = ((digest[1] ?? 0) & 1) === 0 ? 1 : -1;
    vec[bucket] = (vec[bucket] ?? 0) + sign;
  }

  const norm = Math.sqrt(vec.reduce((acc, value) => acc + value * value, 0));
  if (norm === 0) {
    vec[0] = 1;
    return vec;
  }
  return vec.map((value) => Number((value / norm).toFixed(6)));
}

export interface PrecedentLookupResult {
  readonly source: "pinecone" | "local_ledger";
  readonly matches: PrecedentEntry[];
  readonly remoteError: string | null;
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
      const response = await this.gateway.request({
        connector: "pinecone",
        path: "query",
        method: "POST",
        timeoutMs: pineconeCfg.timeoutMs,
        maxRetries: 1,
        responseSchema: PineconeQueryResponseSchema,
        body: {
          namespace: pineconeCfg.namespace,
          vector: deterministicEmbedding(prompt),
          topK,
          includeMetadata: true,
        },
      });

      const remoteMatches: PrecedentEntry[] = response.data.matches.map((match) => ({
        id: match.id,
        prompt: match.metadata?.prompt ?? "Prior committee docket",
        offense: match.metadata?.offense ?? "Historical procedural breach",
        outcome: match.metadata?.outcome ?? "Noted in permanent docket",
        source: "pinecone",
        score: match.score ?? null,
        createdAt: match.metadata?.createdAt ?? new Date().toISOString(),
      }));

      const mergedMap = new Map<string, PrecedentEntry>();
      for (const entry of [...remoteMatches, ...localMatches]) {
        if (!mergedMap.has(entry.id)) {
          mergedMap.set(entry.id, entry);
        }
      }

      return {
        source: "pinecone",
        matches: Array.from(mergedMap.values()).slice(0, topK),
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

  async recordGrudge(input: {
    readonly id: string;
    readonly prompt: string;
    readonly offense: string;
    readonly outcome: string;
  }): Promise<{ readonly storedLocal: boolean; readonly syncedRemote: boolean; readonly error: string | null }> {
    const pineconeCfg = getConnectorConfig(this.config, "pinecone");
    const createdAt = new Date().toISOString();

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

    try {
      await this.gateway.request({
        connector: "pinecone",
        path: "vectors/upsert",
        method: "POST",
        timeoutMs: pineconeCfg.timeoutMs,
        maxRetries: 1,
        body: {
          namespace: pineconeCfg.namespace,
          vectors: [
            {
              id: input.id,
              values: deterministicEmbedding(`${input.prompt} ${input.offense} ${input.outcome}`),
              metadata: {
                prompt: input.prompt.slice(0, 300),
                offense: input.offense.slice(0, 300),
                outcome: input.outcome.slice(0, 300),
                createdAt,
              },
            },
          ],
        },
      });
      return { storedLocal: true, syncedRemote: true, error: null };
    } catch (err) {
      return {
        storedLocal: true,
        syncedRemote: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
