import {
  ApologyJudgmentSchema,
  ChaosStateResponseSchema,
  CreateRunResponseSchema,
  FleetResponseSchema,
  HealthResponseSchema,
  HostageStateSchema,
  parseSSEEvent,
  RunListResponseSchema,
  RunLiveProofsResponseSchema,
  RunSummarySchema,
  type ApologyJudgment,
  type ChaosStateResponse,
  type CreateRunRequest,
  type CreateRunResponse,
  type FleetResponse,
  type HealthResponse,
  type HopId,
  type HostageState,
  type QuibbleSSEEvent,
  type RunListResponse,
  type RunLiveProofsResponse,
  type RunSummary,
  type SabotageMode,
} from "@quibble/shared";
import { z } from "zod";

const SSE_EVENT_TYPES = [
  "run:state",
  "precedent:lookup",
  "sprite:wake",
  "committee:message",
  "security:env_proof",
  "os:proof_artifact",
  "chain:hop_start",
  "chain:hop_receipt",
  "chain:reroute",
  "chaos:updated",
  "hostage:locked",
  "hostage:apology_graded",
  "hostage:unlocked",
  "hostage:restored",
  "telemetry:update",
  "run:complete",
  "run:error",
  "heartbeat",
] as const;

const ApologyResponseSchema = z.object({
  judgment: ApologyJudgmentSchema,
  hostage: HostageStateSchema,
  decryptedVerdict: z.string().nullable(),
});
export type ApologyResponse = z.infer<typeof ApologyResponseSchema>;

const RefuseResponseSchema = z.object({
  restoredCheckpointId: z.string(),
  restoredFileCount: z.number().int().nonnegative(),
  hostage: HostageStateSchema,
});
export type RefuseResponse = z.infer<typeof RefuseResponseSchema>;

export interface HurryUpResponse {
  readonly accepted?: boolean;
  readonly status?: HostageState["status"];
}

async function fetchJson<TOutput>(
  url: string,
  schema: z.ZodType<TOutput>,
  init?: RequestInit,
): Promise<TOutput> {
  const response = await fetch(url, init);
  const rawText = await response.text();

  let parsedBody: unknown = {};
  if (rawText.trim().length > 0) {
    parsedBody = JSON.parse(rawText) as unknown;
  }

  if (!response.ok) {
    const errObj = parsedBody as { error?: string };
    throw new Error(errObj.error ?? `Request failed (${response.status})`);
  }

  return schema.parse(parsedBody);
}

export function fetchHealth(): Promise<HealthResponse> {
  return fetchJson("/api/health", HealthResponseSchema);
}

export function fetchRuns(): Promise<RunListResponse> {
  return fetchJson("/api/runs", RunListResponseSchema);
}

export function fetchRunSummary(runId: string): Promise<RunSummary> {
  return fetchJson(`/api/runs/${encodeURIComponent(runId)}`, RunSummarySchema);
}

export function fetchRunLiveProofs(runId: string): Promise<RunLiveProofsResponse> {
  return fetchJson(
    `/api/runs/${encodeURIComponent(runId)}/proofs`,
    RunLiveProofsResponseSchema,
  );
}

export function createRun(payload: CreateRunRequest): Promise<CreateRunResponse> {
  return fetchJson("/api/runs", CreateRunResponseSchema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function triggerHurryUp(
  runId: string,
  reason?: string,
): Promise<HurryUpResponse> {
  return fetchJson(
    `/api/runs/${encodeURIComponent(runId)}/hurry-up`,
    z.object({
      accepted: z.boolean().optional(),
      status: HostageStateSchema.shape.status.optional(),
    }),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
}

export function submitApology(
  runId: string,
  apologyText: string,
): Promise<{
  readonly judgment: ApologyJudgment;
  readonly hostage: HostageState;
  readonly decryptedVerdict: string | null;
}> {
  return fetchJson(
    `/api/runs/${encodeURIComponent(runId)}/apologize`,
    ApologyResponseSchema,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apologyText }),
    },
  );
}

export function refuseApology(runId: string): Promise<RefuseResponse> {
  return fetchJson(
    `/api/runs/${encodeURIComponent(runId)}/refuse`,
    RefuseResponseSchema,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmRestore: true }),
    },
  );
}

export function fetchFleet(): Promise<FleetResponse> {
  return fetchJson("/api/fleet", FleetResponseSchema);
}

export function fetchChaos(): Promise<ChaosStateResponse> {
  return fetchJson("/api/chaos", ChaosStateResponseSchema);
}

export function toggleHopSabotage(
  hopId: HopId,
  enabled: boolean,
  mode: SabotageMode = "http_503",
): Promise<ChaosStateResponse> {
  return fetchJson("/api/chaos/sabotage", ChaosStateResponseSchema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hopId, enabled, mode }),
  });
}

export function connectRunStream(
  runId: string,
  onEvent: (event: QuibbleSSEEvent) => void,
  onConnectionState?: (state: "connecting" | "open" | "error") => void,
): () => void {
  onConnectionState?.("connecting");
  const source = new EventSource(`/api/runs/${encodeURIComponent(runId)}/stream`);

  source.onopen = () => {
    onConnectionState?.("open");
  };

  source.onerror = () => {
    onConnectionState?.("error");
  };

  const handleMessage = (rawEvent: MessageEvent<string>): void => {
    const parsed = parseSSEEvent(rawEvent.data);
    if (parsed) {
      onEvent(parsed);
    }
  };

  for (const eventName of SSE_EVENT_TYPES) {
    source.addEventListener(eventName, handleMessage as EventListener);
  }

  return () => {
    for (const eventName of SSE_EVENT_TYPES) {
      source.removeEventListener(eventName, handleMessage as EventListener);
    }
    source.close();
  };
}
