import { z } from "zod";
import {
  CONNECTOR_KEYS,
  type ConnectorKey,
  type HopId,
  type HopSabotageState,
  type SabotageMode,
  type SabotageState,
} from "@quibble/shared";
import { HOP_DEFINITIONS, HOP_DEFINITION_BY_ID } from "../../domain/hops.js";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../config/quibble.config.js";

const FORBIDDEN_AUTH_HEADERS = new Set([
  "authorization",
  "proxy-authorization",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "x-access-token",
  "x-groq-key",
  "x-openrouter-key",
]);

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

export type GatewayErrorCode =
  | "GATEWAY_HTTP_ERROR"
  | "GATEWAY_TIMEOUT"
  | "GATEWAY_NETWORK_ERROR"
  | "GATEWAY_SCHEMA_ERROR"
  | "GATEWAY_SABOTAGED"
  | "GATEWAY_POLICY_VIOLATION"
  | "GATEWAY_UNCONFIGURED";

export interface GatewayErrorDetails {
  readonly code: GatewayErrorCode;
  readonly connector: ConnectorKey;
  readonly provider: string;
  readonly connectionId: string;
  readonly url: string;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly sabotaged: boolean;
  readonly latencyMs: number;
  readonly attempts: number;
  readonly responseBodySnippet: string | null;
}

export class GatewayError extends Error {
  readonly code: GatewayErrorCode;
  readonly connector: ConnectorKey;
  readonly provider: string;
  readonly connectionId: string;
  readonly url: string;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly sabotaged: boolean;
  readonly latencyMs: number;
  readonly attempts: number;
  readonly responseBodySnippet: string | null;

  constructor(message: string, details: GatewayErrorDetails) {
    super(message);
    this.name = "GatewayError";
    this.code = details.code;
    this.connector = details.connector;
    this.provider = details.provider;
    this.connectionId = details.connectionId;
    this.url = details.url;
    this.status = details.status;
    this.retryable = details.retryable;
    this.sabotaged = details.sabotaged;
    this.latencyMs = details.latencyMs;
    this.attempts = details.attempts;
    this.responseBodySnippet = details.responseBodySnippet;
  }
}

export interface GatewayRequestOptions<TResponse> {
  readonly connector: ConnectorKey;
  readonly hopId?: HopId;
  readonly path: string;
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly rawBody?: string | Uint8Array;
  readonly formData?: FormData;
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseBackoffMs?: number;
  readonly responseSchema?: z.ZodType<TResponse>;
  readonly allowUnconfigured?: boolean;
}

export interface GatewayResponse<TResponse> {
  readonly data: TResponse;
  readonly status: number;
  readonly url: string;
  readonly connector: ConnectorKey;
  readonly provider: string;
  readonly connectionId: string;
  readonly latencyMs: number;
  readonly attempts: number;
  readonly authHeadersSent: 0;
  readonly requestId: string | null;
  readonly corruptReadbackSabotaged: boolean;
}

export interface GatewayClientDependencies {
  readonly fetchImpl?: typeof fetch;
  readonly sleepImpl?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertZeroAuthHeaders(
  connector: ConnectorKey,
  provider: string,
  connectionId: string,
  url: string,
  headers?: Readonly<Record<string, string>>,
): Record<string, string> {
  const sanitized: Record<string, string> = {};
  if (!headers) {
    return sanitized;
  }

  for (const [rawKey, rawValue] of Object.entries(headers)) {
    const normalizedKey = rawKey.trim().toLowerCase();
    if (
      FORBIDDEN_AUTH_HEADERS.has(normalizedKey) ||
      rawValue.trim().toLowerCase().startsWith("bearer ")
    ) {
      throw new GatewayError(
        `Zero-secret policy violation: outbound header "${rawKey}" is forbidden on Sprites Gateway requests`,
        {
          code: "GATEWAY_POLICY_VIOLATION",
          connector,
          provider,
          connectionId,
          url,
          status: null,
          retryable: false,
          sabotaged: false,
          latencyMs: 0,
          attempts: 0,
          responseBodySnippet: null,
        },
      );
    }
    sanitized[rawKey] = rawValue;
  }

  return sanitized;
}

export class GatewayClient {
  private readonly config: Readonly<QuibbleConfig>;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly sabotageMap = new Map<ConnectorKey, SabotageState>();
  private readonly hopSabotageMap = new Map<HopId, HopSabotageState>();
  private totalRequestsCount = 0;
  private readonly outboundAuthHeaderCount = 0 as const;

  constructor(config: Readonly<QuibbleConfig>, deps: GatewayClientDependencies = {}) {
    this.config = config;
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.sleepImpl = deps.sleepImpl ?? defaultSleep;

    const now = new Date().toISOString();
    for (const key of CONNECTOR_KEYS) {
      this.sabotageMap.set(key, {
        connector: key,
        enabled: false,
        mode: "http_503",
        updatedAt: now,
      });
    }
    for (const hop of HOP_DEFINITIONS) {
      this.hopSabotageMap.set(hop.id, {
        hopId: hop.id,
        order: hop.order,
        provider: hop.provider,
        title: hop.title,
        enabled: false,
        mode: "http_503",
        updatedAt: now,
      });
    }
  }

  getOutboundAuthHeaderCount(): 0 {
    return this.outboundAuthHeaderCount;
  }

  getTotalRequestsCount(): number {
    return this.totalRequestsCount;
  }

  setSabotage(
    connector: ConnectorKey,
    enabled: boolean,
    mode: SabotageMode = "http_503",
  ): SabotageState {
    const next: SabotageState = {
      connector,
      enabled,
      mode,
      updatedAt: new Date().toISOString(),
    };
    this.sabotageMap.set(connector, next);
    return next;
  }

  setHopSabotage(
    hopId: HopId,
    enabled: boolean,
    mode: SabotageMode = "http_503",
  ): HopSabotageState {
    const def = HOP_DEFINITION_BY_ID[hopId];
    const next: HopSabotageState = {
      hopId: def.id,
      order: def.order,
      provider: def.provider,
      title: def.title,
      enabled,
      mode,
      updatedAt: new Date().toISOString(),
    };
    this.hopSabotageMap.set(hopId, next);
    return next;
  }

  clearAllSabotage(): void {
    const now = new Date().toISOString();
    for (const key of CONNECTOR_KEYS) {
      this.sabotageMap.set(key, {
        connector: key,
        enabled: false,
        mode: "http_503",
        updatedAt: now,
      });
    }
    for (const hop of HOP_DEFINITIONS) {
      this.hopSabotageMap.set(hop.id, {
        hopId: hop.id,
        order: hop.order,
        provider: hop.provider,
        title: hop.title,
        enabled: false,
        mode: "http_503",
        updatedAt: now,
      });
    }
  }

  getSabotageState(connector: ConnectorKey): SabotageState {
    const existing = this.sabotageMap.get(connector);
    if (existing) {
      return existing;
    }
    return {
      connector,
      enabled: false,
      mode: "http_503",
      updatedAt: new Date().toISOString(),
    };
  }

  getHopSabotageState(hopId: HopId): HopSabotageState {
    const existing = this.hopSabotageMap.get(hopId);
    if (existing) {
      return existing;
    }
    const def = HOP_DEFINITION_BY_ID[hopId];
    return {
      hopId: def.id,
      order: def.order,
      provider: def.provider,
      title: def.title,
      enabled: false,
      mode: "http_503",
      updatedAt: new Date().toISOString(),
    };
  }

  getSabotageStates(): SabotageState[] {
    return CONNECTOR_KEYS.map((key) => this.getSabotageState(key));
  }

  getHopSabotageStates(): HopSabotageState[] {
    return HOP_DEFINITIONS.map((hop) => this.getHopSabotageState(hop.id));
  }

  getEffectiveSabotage(
    connector: ConnectorKey,
    hopId?: HopId,
  ): { readonly enabled: boolean; readonly mode: SabotageMode } {
    if (hopId) {
      const hopSabotage = this.getHopSabotageState(hopId);
      if (hopSabotage.enabled) {
        return { enabled: true, mode: hopSabotage.mode };
      }
    }
    const connSabotage = this.getSabotageState(connector);
    return { enabled: connSabotage.enabled, mode: connSabotage.mode };
  }

  isCorruptReadbackSabotaged(connector: ConnectorKey, hopId?: HopId): boolean {
    const effective = this.getEffectiveSabotage(connector, hopId);
    return effective.enabled && effective.mode === "corrupt_readback";
  }

  buildGatewayUrl(
    connector: ConnectorKey,
    rawPath: string,
    query?: Readonly<Record<string, string | number | boolean | undefined>>,
  ): string {
    const entry = getConnectorConfig(this.config, connector);
    const base = this.config.sprites.gatewayBaseUrl.replace(/\/+$/, "");
    const cleanPath = rawPath.replace(/^\/+/, "");
    const url = new URL(
      `${base}/${encodeURIComponent(entry.provider)}/${encodeURIComponent(entry.connectionId)}/${cleanPath}`,
    );

    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    return url.toString();
  }

  async request<TResponse = unknown>(
    options: GatewayRequestOptions<TResponse>,
  ): Promise<GatewayResponse<TResponse>> {
    const entry = getConnectorConfig(this.config, options.connector);
    const url = this.buildGatewayUrl(options.connector, options.path, options.query);
    const safeHeaders = assertZeroAuthHeaders(
      options.connector,
      entry.provider,
      entry.connectionId,
      url,
      options.headers,
    );

    const sabotage = this.getEffectiveSabotage(options.connector, options.hopId);
    if (sabotage.enabled && sabotage.mode !== "corrupt_readback") {
      const start = performance.now();
      if (sabotage.mode === "timeout") {
        await this.sleepImpl(35);
      }
      const status =
        sabotage.mode === "http_503" ? 503 : sabotage.mode === "http_429" ? 429 : 504;
      throw new GatewayError(
        `Sabotage active on connector "${options.connector}"${options.hopId ? ` (hop=${options.hopId})` : ""} (mode=${sabotage.mode})`,
        {
          code: sabotage.mode === "timeout" ? "GATEWAY_TIMEOUT" : "GATEWAY_SABOTAGED",
          connector: options.connector,
          provider: entry.provider,
          connectionId: entry.connectionId,
          url,
          status,
          retryable: true,
          sabotaged: true,
          latencyMs: Math.round(performance.now() - start),
          attempts: 1,
          responseBodySnippet: `Simulated sabotage fault (${sabotage.mode})`,
        },
      );
    }

    if (!options.allowUnconfigured && !isConnectorConfigured(entry)) {
      throw new GatewayError(
        `Connector "${options.connector}" is not configured (connectionId=${entry.connectionId})`,
        {
          code: "GATEWAY_UNCONFIGURED",
          connector: options.connector,
          provider: entry.provider,
          connectionId: entry.connectionId,
          url,
          status: null,
          retryable: false,
          sabotaged: false,
          latencyMs: 0,
          attempts: 0,
          responseBodySnippet: null,
        },
      );
    }

    const totalTimeoutBudgetMs = options.timeoutMs ?? entry.timeoutMs;
    const maxRetries = options.maxRetries ?? 2;
    const baseBackoffMs = options.baseBackoffMs ?? 200;
    const method =
      options.method ??
      (options.body !== undefined || options.rawBody !== undefined || options.formData !== undefined
        ? "POST"
        : "GET");
    const startedAt = performance.now();
    const deadlineAt = startedAt + totalTimeoutBudgetMs;

    let serializedBody: string | Buffer | FormData | undefined;
    if (options.formData !== undefined) {
      serializedBody = options.formData;
    } else if (options.rawBody !== undefined) {
      serializedBody =
        typeof options.rawBody === "string"
          ? options.rawBody
          : Buffer.from(options.rawBody);
    } else if (options.body !== undefined) {
      serializedBody = JSON.stringify(options.body);
      if (!safeHeaders["Content-Type"] && !safeHeaders["content-type"]) {
        safeHeaders["Content-Type"] = "application/json";
      }
    }

    let lastError: GatewayError | null = null;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      const remainingMs = Math.floor(deadlineAt - performance.now());
      if (remainingMs <= 0) {
        throw (
          lastError ??
          new GatewayError(
            `Gateway request to "${options.connector}" exceeded timeout budget (${totalTimeoutBudgetMs}ms)`,
            {
              code: "GATEWAY_TIMEOUT",
              connector: options.connector,
              provider: entry.provider,
              connectionId: entry.connectionId,
              url,
              status: null,
              retryable: true,
              sabotaged: false,
              latencyMs: Math.round(performance.now() - startedAt),
              attempts: attempt - 1,
              responseBodySnippet: null,
            },
          )
        );
      }

      this.totalRequestsCount += 1;

      try {
        const response = await this.fetchImpl(url, {
          method,
          headers: safeHeaders,
          body: serializedBody as RequestInit["body"],
          signal: AbortSignal.timeout(remainingMs),
        });

        const rawText = await response.text();
        const elapsedMs = Math.round(performance.now() - startedAt);
        const requestId =
          response.headers.get("x-request-id") ??
          response.headers.get("fly-request-id") ??
          null;

        if (!response.ok) {
          const retryable = RETRYABLE_HTTP_STATUSES.has(response.status);
          const snippet = rawText.slice(0, 320);
          const httpError = new GatewayError(
            `Gateway connector "${options.connector}" returned HTTP ${response.status}`,
            {
              code: "GATEWAY_HTTP_ERROR",
              connector: options.connector,
              provider: entry.provider,
              connectionId: entry.connectionId,
              url,
              status: response.status,
              retryable,
              sabotaged: false,
              latencyMs: elapsedMs,
              attempts: attempt,
              responseBodySnippet: snippet || null,
            },
          );
          lastError = httpError;

          if (retryable && attempt <= maxRetries) {
            const backoff = this.computeBackoffMs(baseBackoffMs, attempt, deadlineAt);
            if (backoff > 0) {
              await this.sleepImpl(backoff);
              continue;
            }
            throw new GatewayError(
              `Gateway connector "${options.connector}" returned HTTP ${response.status} with insufficient timeout budget to retry`,
              {
                code: "GATEWAY_TIMEOUT",
                connector: options.connector,
                provider: entry.provider,
                connectionId: entry.connectionId,
                url,
                status: response.status,
                retryable: false,
                sabotaged: false,
                latencyMs: elapsedMs,
                attempts: attempt,
                responseBodySnippet: snippet || null,
              },
            );
          }
          throw httpError;
        }

        let decoded: unknown = rawText;
        const contentType = response.headers.get("content-type") ?? "";
        if (rawText.length === 0) {
          decoded = {};
        } else if (
          contentType.includes("application/json") ||
          rawText.trimStart().startsWith("{") ||
          rawText.trimStart().startsWith("[")
        ) {
          try {
            decoded = JSON.parse(rawText) as unknown;
          } catch (parseErr) {
            throw new GatewayError(
              `Gateway connector "${options.connector}" returned invalid JSON (${parseErr instanceof Error ? parseErr.message : "parse error"})`,
              {
                code: "GATEWAY_SCHEMA_ERROR",
                connector: options.connector,
                provider: entry.provider,
                connectionId: entry.connectionId,
                url,
                status: response.status,
                retryable: false,
                sabotaged: false,
                latencyMs: elapsedMs,
                attempts: attempt,
                responseBodySnippet: rawText.slice(0, 320),
              },
            );
          }
        }

        if (options.responseSchema) {
          const validated = options.responseSchema.safeParse(decoded);
          if (!validated.success) {
            const issueText = validated.error.issues
              .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
              .join("; ");
            throw new GatewayError(
              `Gateway response validation failed for "${options.connector}": ${issueText}`,
              {
                code: "GATEWAY_SCHEMA_ERROR",
                connector: options.connector,
                provider: entry.provider,
                connectionId: entry.connectionId,
                url,
                status: response.status,
                retryable: false,
                sabotaged: false,
                latencyMs: elapsedMs,
                attempts: attempt,
                responseBodySnippet: rawText.slice(0, 320),
              },
            );
          }
          return {
            data: validated.data,
            status: response.status,
            url,
            connector: options.connector,
            provider: entry.provider,
            connectionId: entry.connectionId,
            latencyMs: elapsedMs,
            attempts: attempt,
            authHeadersSent: 0,
            requestId,
            corruptReadbackSabotaged: sabotage.enabled && sabotage.mode === "corrupt_readback",
          };
        }

        return {
          data: decoded as TResponse,
          status: response.status,
          url,
          connector: options.connector,
          provider: entry.provider,
          connectionId: entry.connectionId,
          latencyMs: elapsedMs,
          attempts: attempt,
          authHeadersSent: 0,
          requestId,
          corruptReadbackSabotaged: sabotage.enabled && sabotage.mode === "corrupt_readback",
        };
      } catch (err) {
        if (err instanceof GatewayError) {
          if (!err.retryable || attempt > maxRetries) {
            throw err;
          }
          lastError = err;
        } else {
          const elapsedMs = Math.round(performance.now() - startedAt);
          const isTimeout =
            err instanceof Error &&
            (err.name === "TimeoutError" || err.name === "AbortError");
          const normalized = new GatewayError(
            isTimeout
              ? `Gateway connector "${options.connector}" timed out after ${elapsedMs}ms`
              : `Gateway network failure for "${options.connector}": ${err instanceof Error ? err.message : String(err)}`,
            {
              code: isTimeout ? "GATEWAY_TIMEOUT" : "GATEWAY_NETWORK_ERROR",
              connector: options.connector,
              provider: entry.provider,
              connectionId: entry.connectionId,
              url,
              status: null,
              retryable: true,
              sabotaged: false,
              latencyMs: elapsedMs,
              attempts: attempt,
              responseBodySnippet: null,
            },
          );
          lastError = normalized;

          if (attempt <= maxRetries) {
            const backoff = this.computeBackoffMs(baseBackoffMs, attempt, deadlineAt);
            if (backoff > 0) {
              await this.sleepImpl(backoff);
              continue;
            }
          }
          throw normalized;
        }
      }
    }

    throw (
      lastError ??
      new GatewayError(`Gateway request failed for "${options.connector}"`, {
        code: "GATEWAY_NETWORK_ERROR",
        connector: options.connector,
        provider: entry.provider,
        connectionId: entry.connectionId,
        url,
        status: null,
        retryable: false,
        sabotaged: false,
        latencyMs: Math.round(performance.now() - startedAt),
        attempts: maxRetries + 1,
        responseBodySnippet: null,
      })
    );
  }

  private computeBackoffMs(baseBackoffMs: number, attempt: number, deadlineAt: number): number {
    const exponential = baseBackoffMs * Math.pow(2, attempt - 1);
    const jitter = Math.floor(Math.random() * Math.max(25, Math.floor(exponential * 0.25)));
    const remainingMs = Math.floor(deadlineAt - performance.now());
    if (remainingMs <= 15) {
      return 0;
    }
    return Math.min(exponential + jitter, remainingMs - 10);
  }
}
