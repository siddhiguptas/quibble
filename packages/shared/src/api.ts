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
  LLMRouterMetricsSchema,
  SabotageModeSchema,
  SabotageStateSchema,
  SpriteTelemetrySchema,
} from "./domain.js";
import { CommitteeMessageEventSchema, OsProofArtifactEventSchema } from "./events.js";

export const CreateRunRequestSchema = z
  .object({
    prompt: z.string().trim().min(1).max(1000),
    email: z.string().email().optional(),
    recipientEmail: z.string().email().optional(),
    strictHostage: z.boolean().optional(),
    simulateImpatience: z.boolean().optional(),
  })
  .transform((data) => ({
    prompt: data.prompt,
    recipientEmail: data.email ?? data.recipientEmail,
    simulateImpatience: data.strictHostage ?? data.simulateImpatience ?? false,
  }));
export type CreateRunRequest = z.input<typeof CreateRunRequestSchema>;

export const CreateRunResponseSchema = z.object({
  runId: z.string(),
  executionMode: ExecutionModeSchema,
  phase: CommitteePhaseSchema,
  streamUrl: z.string(),
});
export type CreateRunResponse = z.infer<typeof CreateRunResponseSchema>;

export const ChaosSabotageRequestSchema = z
  .object({
    hopId: HopIdSchema.optional(),
    connector: ConnectorKeySchema.optional(),
    enabled: z.boolean(),
    mode: SabotageModeSchema.optional(),
  })
  .refine((val) => val.hopId !== undefined || val.connector !== undefined, {
    message: "Either hopId or connector must be provided",
  });
export type ChaosSabotageRequest = z.infer<typeof ChaosSabotageRequestSchema>;

export const ChaosStateResponseSchema = z.object({
  hops: z.array(HopSabotageStateSchema),
  connectors: z.array(SabotageStateSchema),
  activeCount: z.number().int().nonnegative(),
  timestamp: z.string(),
});
export type ChaosStateResponse = z.infer<typeof ChaosStateResponseSchema>;

export const TriggerHostageRequestSchema = z.object({
  reason: z.string().trim().min(1).max(300).optional(),
});
export type TriggerHostageRequest = z.infer<typeof TriggerHostageRequestSchema>;

export const SubmitApologyRequestSchema = z.object({
  apologyText: z.string().trim().min(3).max(2000),
});
export type SubmitApologyRequest = z.infer<typeof SubmitApologyRequestSchema>;

export const RefuseApologyRequestSchema = z.object({
  confirmRestore: z.literal(true),
});
export type RefuseApologyRequest = z.infer<typeof RefuseApologyRequestSchema>;

export const ApologyJudgmentSchema = z.object({
  score: z.number().int().min(0).max(100),
  verdict: z.enum(["accepted", "rejected"]),
  critique: z.string().min(1),
});
export type ApologyJudgment = z.infer<typeof ApologyJudgmentSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.literal("quibble"),
  executionMode: ExecutionModeSchema,
  primarySpriteName: z.string(),
  uptimeMs: z.number().nonnegative(),
  sabotageActiveCount: z.number().int().nonnegative(),
  llmMetrics: LLMRouterMetricsSchema,
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const RunListItemSchema = z.object({
  runId: z.string(),
  prompt: z.string(),
  phase: CommitteePhaseSchema,
  executionMode: ExecutionModeSchema,
  impatienceDetected: z.boolean(),
  hostageStatus: HostageStateSchema.shape.status,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RunListItem = z.infer<typeof RunListItemSchema>;

export const RunListResponseSchema = z.object({
  today: z.array(RunListItemSchema),
  earlier: z.array(RunListItemSchema),
  runs: z.array(RunListItemSchema),
});
export type RunListResponse = z.infer<typeof RunListResponseSchema>;

export const FleetResponseSchema = z.object({
  executionMode: ExecutionModeSchema,
  primarySpriteName: z.string(),
  sprites: z.array(SpriteTelemetrySchema),
  envProof: EnvProofAuditSchema,
  timestamp: z.string(),
});
export type FleetResponse = z.infer<typeof FleetResponseSchema>;

export const RunSummarySchema = z.object({
  runId: z.string(),
  prompt: z.string(),
  phase: CommitteePhaseSchema,
  executionMode: ExecutionModeSchema,
  oneLineVerdict: z.string().nullable(),
  formalMemoMarkdown: z.string().nullable(),
  absurdityJustification: z.string().nullable(),
  impatienceDetected: z.boolean(),
  preRunCheckpointId: z.string().nullable(),
  metrics: AbsurdityMetricsSchema.nullable(),
  turns: z.array(CommitteeMessageEventSchema),
  verification: OsProofArtifactEventSchema.nullable(),
  hops: z.array(HopReceiptSchema),
  hostage: HostageStateSchema,
  sprites: z.array(SpriteTelemetrySchema),
  envProof: EnvProofAuditSchema.nullable(),
  sabotage: z.array(HopSabotageStateSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RunSummary = z.infer<typeof RunSummarySchema>;

export const GitHubLiveProofSchema = z.object({
  configured: z.boolean(),
  checkedAt: z.string(),
  ok: z.boolean(),
  statusCode: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
  endpoint: z.string().nullable(),
  issueNumber: z.number().int().nullable(),
  state: z.string().nullable(),
  title: z.string().nullable(),
  commentsCount: z.number().int().nonnegative().nullable(),
  htmlUrl: z.string().nullable(),
  memoCommentUrl: z.string().nullable(),
  detail: z.string(),
});
export type GitHubLiveProof = z.infer<typeof GitHubLiveProofSchema>;

export const SlackLiveProofSchema = z.object({
  configured: z.boolean(),
  checkedAt: z.string(),
  ok: z.boolean(),
  statusCode: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
  endpoint: z.string().nullable(),
  channel: z.string().nullable(),
  ts: z.string().nullable(),
  permalink: z.string().nullable(),
  auditorHandle: z.string().nullable(),
  matchedText: z.string().nullable(),
  detail: z.string(),
});
export type SlackLiveProof = z.infer<typeof SlackLiveProofSchema>;

export const AgentMailLiveProofSchema = z.object({
  configured: z.boolean(),
  checkedAt: z.string(),
  ok: z.boolean(),
  statusCode: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
  endpoint: z.string().nullable(),
  inboxId: z.string().nullable(),
  messageId: z.string().nullable(),
  subject: z.string().nullable(),
  sentAt: z.string().nullable(),
  snippet: z.string().nullable(),
  detail: z.string(),
});
export type AgentMailLiveProof = z.infer<typeof AgentMailLiveProofSchema>;

export const PineconeLiveProofSchema = z.object({
  configured: z.boolean(),
  checkedAt: z.string(),
  ok: z.boolean(),
  statusCode: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
  endpoint: z.string().nullable(),
  namespace: z.string().nullable(),
  totalVectorCount: z.number().int().nonnegative().nullable(),
  upsertedDocId: z.string().nullable(),
  matchedCount: z.number().int().nonnegative(),
  detail: z.string(),
});
export type PineconeLiveProof = z.infer<typeof PineconeLiveProofSchema>;

export const RunLiveProofsResponseSchema = z.object({
  runId: z.string(),
  checkedAt: z.string(),
  authMode: z.literal("fly_gateway_zero_secrets"),
  github: GitHubLiveProofSchema,
  slack: SlackLiveProofSchema,
  agentmail: AgentMailLiveProofSchema,
  pinecone: PineconeLiveProofSchema,
});
export type RunLiveProofsResponse = z.infer<typeof RunLiveProofsResponseSchema>;
