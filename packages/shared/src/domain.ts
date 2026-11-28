import { z } from "zod";

export const PERSONA_IDS = [
  "quibble",
  "clause",
  "slouch",
  "dread",
  "relay",
] as const;

export const CONNECTOR_KEYS = [
  "groq",
  "ollama",
  "openrouter",
  "github",
  "pinecone",
  "agentmail",
  "slack_bot",
  "slack",
] as const;

export const HOP_IDS = [
  "intake-verify",
  "llm-consensus",
  "pinecone-precedent",
  "github-open-issue",
  "github-notarize-gist",
  "slack-bot-decree",
  "slack-user-audit",
  "agentmail-deliver-and-close",
] as const;

export const PersonaIdSchema = z.enum(PERSONA_IDS);
export type PersonaId = z.infer<typeof PersonaIdSchema>;

export const ConnectorKeySchema = z.enum(CONNECTOR_KEYS);
export type ConnectorKey = z.infer<typeof ConnectorKeySchema>;

export const HopIdSchema = z.enum(HOP_IDS);
export type HopId = z.infer<typeof HopIdSchema>;

export const ExecutionModeSchema = z.enum(["multi-sprite", "local-isolated"]);
export type ExecutionMode = z.infer<typeof ExecutionModeSchema>;

export const CommitteePhaseSchema = z.enum([
  "idle",
  "convening",
  "debating",
  "secret_audit",
  "linux_verification",
  "voting",
  "dispatching_chain",
  "completed",
  "hostage_locked",
  "restored",
  "failed",
]);
export type CommitteePhase = z.infer<typeof CommitteePhaseSchema>;

export const PersonaDefinitionSchema = z.object({
  id: PersonaIdSchema,
  displayName: z.string().min(1),
  title: z.string().min(1),
  defaultSpriteName: z.string().min(1),
  mandate: z.string().min(1),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  signatureHabit: z.string().min(1),
});
export type PersonaDefinition = z.infer<typeof PersonaDefinitionSchema>;

export const SabotageModeSchema = z.enum([
  "http_503",
  "http_429",
  "timeout",
  "corrupt_readback",
]);
export type SabotageMode = z.infer<typeof SabotageModeSchema>;

export const SabotageStateSchema = z.object({
  connector: ConnectorKeySchema,
  enabled: z.boolean(),
  mode: SabotageModeSchema,
  updatedAt: z.string(),
});
export type SabotageState = z.infer<typeof SabotageStateSchema>;

export const HopSabotageStateSchema = z.object({
  hopId: HopIdSchema,
  order: z.number().int().min(1).max(8),
  provider: ConnectorKeySchema,
  title: z.string(),
  enabled: z.boolean(),
  mode: SabotageModeSchema,
  updatedAt: z.string(),
});
export type HopSabotageState = z.infer<typeof HopSabotageStateSchema>;

export const LLMProviderSchema = z.enum(["groq", "ollama", "openrouter"]);
export type LLMProvider = z.infer<typeof LLMProviderSchema>;

export const TokenUsageSchema = z.object({
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const LLMCallMetadataSchema = z.object({
  provider: LLMProviderSchema,
  model: z.string().min(1),
  attemptCount: z.number().int().positive(),
  failoversUsed: z.number().int().nonnegative(),
  latencyMs: z.number().nonnegative(),
  usage: TokenUsageSchema,
});
export type LLMCallMetadata = z.infer<typeof LLMCallMetadataSchema>;

export const LLMProviderTotalsSchema = z.object({
  calls: z.number().int().nonnegative(),
  failures: z.number().int().nonnegative(),
  usage: TokenUsageSchema,
});
export type LLMProviderTotals = z.infer<typeof LLMProviderTotalsSchema>;

export const LLMRouterMetricsSchema = z.object({
  totalFailovers: z.number().int().nonnegative(),
  byProvider: z.object({
    groq: LLMProviderTotalsSchema,
    ollama: LLMProviderTotalsSchema,
    openrouter: LLMProviderTotalsSchema,
  }),
});
export type LLMRouterMetrics = z.infer<typeof LLMRouterMetricsSchema>;

export const SpriteOsMetadataSchema = z.object({
  hostname: z.string(),
  pid: z.number().int().nonnegative(),
  wakeMs: z.number().nonnegative(),
  memoPath: z.string().nullable(),
});
export type SpriteOsMetadata = z.infer<typeof SpriteOsMetadataSchema>;

export const AbsurdityMetricsSchema = z.object({
  promptWordCount: z.number().int().nonnegative(),
  debateTurns: z.number().int().nonnegative(),
  totalDebateWords: z.number().int().nonnegative(),
  linuxVerificationLines: z.number().int().nonnegative(),
  hopsVerified: z.number().int().nonnegative(),
  totalLatencyMs: z.number().nonnegative(),
  timeWastedMs: z.number().nonnegative(),
  tokensBurned: z.number().int().nonnegative(),
  derailCount: z.number().int().nonnegative(),
  overthinkingMultiplier: z.number().nonnegative(),
});
export type AbsurdityMetrics = z.infer<typeof AbsurdityMetricsSchema>;

export const CommitteeVerdictSchema = z.object({
  oneLineAnswer: z.string().min(1),
  formalMemoMarkdown: z.string().min(1),
  absurdityJustification: z.string().min(1),
  impatienceDetected: z.boolean(),
});
export type CommitteeVerdict = z.infer<typeof CommitteeVerdictSchema>;

export const PrecedentEntrySchema = z.object({
  id: z.string(),
  prompt: z.string(),
  offense: z.string(),
  outcome: z.string(),
  source: z.enum(["pinecone", "local_ledger"]),
  score: z.number().nullable(),
  createdAt: z.string(),
});
export type PrecedentEntry = z.infer<typeof PrecedentEntrySchema>;

export const HopStatusSchema = z.enum([
  "pending",
  "writing",
  "verifying",
  "verified",
  "rerouted",
  "skipped_unconfigured",
  "failed",
]);
export type HopStatus = z.infer<typeof HopStatusSchema>;

export const HopApiTraceSchema = z.object({
  writeMethod: z.enum(["GET", "POST", "PUT", "PATCH", "INTERNAL"]),
  writePath: z.string(),
  writeStatus: z.number().int().nonnegative().nullable().optional(),
  verifyMethod: z.enum(["GET", "POST", "INTERNAL"]).nullable().optional(),
  verifyPath: z.string().nullable().optional(),
  verifyStatus: z.number().int().nonnegative().nullable().optional(),
  authMode: z.literal("fly_gateway_zero_secrets").default("fly_gateway_zero_secrets"),
});
export type HopApiTrace = z.infer<typeof HopApiTraceSchema>;

export const HopReceiptSchema = z.object({
  hopId: HopIdSchema,
  order: z.number().int().min(1).max(8),
  provider: ConnectorKeySchema,
  title: z.string(),
  justification: z.string(),
  status: HopStatusSchema,
  writeLatencyMs: z.number().nonnegative(),
  verifyLatencyMs: z.number().nonnegative(),
  latencyMs: z.number().nonnegative(),
  proofHash: z.string().nullable(),
  externalUrl: z.string().nullable(),
  writeRef: z.string().nullable(),
  readBackVerified: z.boolean(),
  readBackSnippet: z.string().nullable(),
  deadpanNote: z.string(),
  reroutedTo: z.string().nullable(),
  error: z.string().nullable(),
  apiTrace: HopApiTraceSchema.nullable().optional(),
  timestamp: z.string(),
});
export type HopReceipt = z.infer<typeof HopReceiptSchema>;

export const HostageStatusSchema = z.enum([
  "none",
  "locked",
  "apology_rejected",
  "decrypted",
  "checkpoint_restored",
]);
export type HostageStatus = z.infer<typeof HostageStatusSchema>;

export const HostageStateSchema = z.object({
  status: HostageStatusSchema,
  vaultFilePath: z.string().nullable(),
  lockedFilePath: z.string().nullable(),
  checkpointId: z.string().nullable(),
  preRunCheckpointId: z.string().nullable(),
  sincerityScore: z.number().min(0).max(100).nullable(),
  apologyCritique: z.string().nullable(),
  ransomNoticeId: z.string().nullable(),
  offenseReason: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  emailDispatched: z.boolean(),
  emailStatus: z.string().nullable(),
});
export type HostageState = z.infer<typeof HostageStateSchema>;

export const EnvProofFileCheckSchema = z.object({
  path: z.string(),
  exists: z.boolean(),
  containsPotentialSecrets: z.boolean(),
});
export type EnvProofFileCheck = z.infer<typeof EnvProofFileCheckSchema>;

export const EnvProofAuditSchema = z.object({
  checkedAt: z.string(),
  spriteName: z.string(),
  hostname: z.string(),
  executionMode: ExecutionModeSchema,
  gatewayMode: z.literal(true),
  secretsDetectedCount: z.number().int().nonnegative(),
  secretsFound: z.number().int().nonnegative(),
  scannedEnvKeysCount: z.number().int().nonnegative(),
  checkedKeys: z.array(z.string()),
  suspiciousEnvKeys: z.array(z.string()),
  checkedFiles: z.array(EnvProofFileCheckSchema),
  gatewayAuthHeaderCount: z.literal(0),
  commandOutput: z.string(),
  passed: z.boolean(),
});
export type EnvProofAudit = z.infer<typeof EnvProofAuditSchema>;

export const SpriteLifecycleStatusSchema = z.enum([
  "waking",
  "ready",
  "executing",
  "checkpointing",
  "restoring",
  "sleeping",
  "fallback_local",
]);
export type SpriteLifecycleStatus = z.infer<typeof SpriteLifecycleStatusSchema>;

export const SpriteTelemetrySchema = z.object({
  persona: PersonaIdSchema.or(z.literal("core")).or(z.literal("worker")),
  spriteName: z.string(),
  executionMode: ExecutionModeSchema,
  status: SpriteLifecycleStatusSchema,
  hostname: z.string().nullable(),
  lastPid: z.number().int().nullable(),
  lastCheckpointId: z.string().nullable(),
  lastCommandExitCode: z.number().int().nullable(),
  lastLatencyMs: z.number().nonnegative().nullable(),
  updatedAt: z.string().nullable(),
});
export type SpriteTelemetry = z.infer<typeof SpriteTelemetrySchema>;
