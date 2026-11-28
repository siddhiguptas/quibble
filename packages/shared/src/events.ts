import { z } from "zod";
import {
  AbsurdityMetricsSchema,
  CommitteePhaseSchema,
  ConnectorKeySchema,
  EnvProofAuditSchema,
  ExecutionModeSchema,
  HopIdSchema,
  HopReceiptSchema,
  HopSabotageStateSchema,
  HostageStateSchema,
  LLMCallMetadataSchema,
  LLMRouterMetricsSchema,
  PersonaIdSchema,
  PrecedentEntrySchema,
  SabotageStateSchema,
  SpriteLifecycleStatusSchema,
  SpriteOsMetadataSchema,
} from "./domain.js";

export const DebateStanceSchema = z.enum([
  "motion",
  "objection",
  "derail",
  "dissent",
  "consensus",
]);
export type DebateStance = z.infer<typeof DebateStanceSchema>;

export const RunStateEventSchema = z.object({
  type: z.literal("run:state"),
  runId: z.string(),
  prompt: z.string(),
  phase: CommitteePhaseSchema,
  executionMode: ExecutionModeSchema,
  detail: z.string(),
  timestamp: z.string(),
});

export const PrecedentLookupEventSchema = z.object({
  type: z.literal("precedent:lookup"),
  runId: z.string(),
  source: z.enum(["pinecone", "local_ledger"]),
  matches: z.array(PrecedentEntrySchema),
  timestamp: z.string(),
});

export const SpriteWakeEventSchema = z.object({
  type: z.literal("sprite:wake"),
  runId: z.string(),
  persona: PersonaIdSchema,
  spriteName: z.string(),
  executionMode: ExecutionModeSchema,
  status: SpriteLifecycleStatusSchema,
  detail: z.string(),
  latencyMs: z.number().nonnegative(),
  timestamp: z.string(),
});

export const CommitteeMessageEventSchema = z.object({
  type: z.literal("committee:message"),
  runId: z.string(),
  turnIndex: z.number().int().nonnegative(),
  round: z.number().int().positive(),
  persona: PersonaIdSchema,
  spriteName: z.string(),
  executionMode: ExecutionModeSchema,
  stance: DebateStanceSchema,
  isDerail: z.boolean(),
  message: z.string(),
  memoPath: z.string().nullable(),
  osMetadata: SpriteOsMetadataSchema,
  llm: LLMCallMetadataSchema,
  cumulativeTimeWastedMs: z.number().nonnegative(),
  cumulativeTokensBurned: z.number().int().nonnegative(),
  timestamp: z.string(),
});
export type CommitteeMessageEvent = z.infer<typeof CommitteeMessageEventSchema>;

export const SecurityEnvProofEventSchema = z.object({
  type: z.literal("security:env_proof"),
  runId: z.string(),
  persona: z.literal("slouch"),
  proof: EnvProofAuditSchema,
  timestamp: z.string(),
});

export const OsProofArtifactEventSchema = z.object({
  type: z.literal("os:proof_artifact"),
  runId: z.string(),
  persona: PersonaIdSchema,
  spriteName: z.string(),
  executionMode: ExecutionModeSchema,
  language: z.enum(["python", "node", "bash"]),
  scriptPath: z.string(),
  scriptSource: z.string(),
  artifactPath: z.string().nullable(),
  checksumSha256: z.string().nullable(),
  stdout: z.string(),
  stderr: z.string(),
  exitCode: z.number().int(),
  durationMs: z.number().nonnegative(),
  timestamp: z.string(),
});
export type OsProofArtifactEvent = z.infer<typeof OsProofArtifactEventSchema>;

export const ChainHopStartEventSchema = z.object({
  type: z.literal("chain:hop_start"),
  runId: z.string(),
  hopId: HopIdSchema,
  order: z.number().int().min(1).max(8),
  provider: ConnectorKeySchema,
  title: z.string(),
  justification: z.string(),
  timestamp: z.string(),
});

export const ChainHopReceiptEventSchema = z.object({
  type: z.literal("chain:hop_receipt"),
  runId: z.string(),
  receipt: HopReceiptSchema,
  timestamp: z.string(),
});

export const ChainRerouteEventSchema = z.object({
  type: z.literal("chain:reroute"),
  runId: z.string(),
  hopId: HopIdSchema,
  failedProvider: ConnectorKeySchema,
  fallbackRoute: z.string(),
  panicSpeaker: z.literal("clause"),
  panicMessage: z.string(),
  reason: z.string(),
  receipt: HopReceiptSchema,
  timestamp: z.string(),
});

export const ChaosUpdatedEventSchema = z.object({
  type: z.literal("chaos:updated"),
  hops: z.array(HopSabotageStateSchema),
  connectors: z.array(SabotageStateSchema),
  timestamp: z.string(),
});

export const HostageLockedEventSchema = z.object({
  type: z.literal("hostage:locked"),
  runId: z.string(),
  hostage: HostageStateSchema,
  timestamp: z.string(),
});

export const HostageApologyGradedEventSchema = z.object({
  type: z.literal("hostage:apology_graded"),
  runId: z.string(),
  sincerityScore: z.number().min(0).max(100),
  accepted: z.boolean(),
  critique: z.string(),
  hostage: HostageStateSchema,
  timestamp: z.string(),
});

export const HostageUnlockedEventSchema = z.object({
  type: z.literal("hostage:unlocked"),
  runId: z.string(),
  oneLineVerdict: z.string(),
  sincerityScore: z.number().min(0).max(100),
  hostage: HostageStateSchema,
  timestamp: z.string(),
});

export const HostageRestoredEventSchema = z.object({
  type: z.literal("hostage:restored"),
  runId: z.string(),
  preRunCheckpointId: z.string(),
  restoredFileCount: z.number().int().nonnegative(),
  grudgeLogged: z.boolean(),
  hostage: HostageStateSchema,
  timestamp: z.string(),
});

export const TelemetryUpdateEventSchema = z.object({
  type: z.literal("telemetry:update"),
  runId: z.string(),
  metrics: AbsurdityMetricsSchema,
  llmMetrics: LLMRouterMetricsSchema,
  timestamp: z.string(),
});

export const RunCompleteEventSchema = z.object({
  type: z.literal("run:complete"),
  runId: z.string(),
  oneLineVerdict: z.string(),
  formalMemoMarkdown: z.string(),
  absurdityJustification: z.string(),
  metrics: AbsurdityMetricsSchema,
  decrypted: z.boolean(),
  timestamp: z.string(),
});

export const RunErrorEventSchema = z.object({
  type: z.literal("run:error"),
  runId: z.string(),
  code: z.string(),
  message: z.string(),
  recoverable: z.boolean(),
  timestamp: z.string(),
});

export const HeartbeatEventSchema = z.object({
  type: z.literal("heartbeat"),
  timestamp: z.string(),
});

export const QuibbleSSEEventSchema = z.discriminatedUnion("type", [
  RunStateEventSchema,
  PrecedentLookupEventSchema,
  SpriteWakeEventSchema,
  CommitteeMessageEventSchema,
  SecurityEnvProofEventSchema,
  OsProofArtifactEventSchema,
  ChainHopStartEventSchema,
  ChainHopReceiptEventSchema,
  ChainRerouteEventSchema,
  ChaosUpdatedEventSchema,
  HostageLockedEventSchema,
  HostageApologyGradedEventSchema,
  HostageUnlockedEventSchema,
  HostageRestoredEventSchema,
  TelemetryUpdateEventSchema,
  RunCompleteEventSchema,
  RunErrorEventSchema,
  HeartbeatEventSchema,
]);

export type QuibbleSSEEvent = z.infer<typeof QuibbleSSEEventSchema>;

export function parseSSEEvent(raw: string): QuibbleSSEEvent | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = QuibbleSSEEventSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
