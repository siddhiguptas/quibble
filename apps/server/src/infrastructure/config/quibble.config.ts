import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  CONNECTOR_KEYS,
  PERSONA_IDS,
  type ConnectorKey,
  type PersonaId,
} from "@quibble/shared";
import { findSecretsInConfigObject } from "../../domain/secretAudit.js";

const PersonaSpriteConfigSchema = z.object({
  spriteName: z.string().trim().min(1).max(64),
  region: z.string().trim().min(2).max(16),
  ramMB: z.number().int().min(256).max(16384),
  cpus: z.number().int().min(1).max(16),
});

const BaseConnectorConfigSchema = z.object({
  provider: z.string().trim().min(1).max(64),
  connectionId: z.string().trim().min(1).max(128),
  enabled: z.boolean(),
  displayName: z.string().trim().min(1).max(120),
  timeoutMs: z.number().int().min(1000).max(120000),
});

const GroqConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  chatPath: z.string().trim().min(1),
  primaryModel: z.string().trim().min(1),
  fallbackModel: z.string().trim().min(1),
});

const OllamaConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  chatPath: z.string().trim().min(1),
  model: z.string().trim().min(1),
});

const OpenRouterConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  chatPath: z.string().trim().min(1),
  model: z.string().trim().min(1),
});

const GitHubConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  repoOwner: z.string().trim().min(1),
  repoName: z.string().trim().min(1),
});

const BoxConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  folderId: z.string().trim().min(1),
});

const PineconeConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  indexHost: z.string().trim(),
  namespace: z.string().trim().min(1),
  apiVersion: z.string().trim().min(1).default("2026-07"),
  apiMode: z.enum(["auto", "documents", "legacy_records"]).default("auto"),
});

const AgentMailConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  inboxId: z.string().trim().min(1),
  defaultRecipient: z.string().trim().min(1),
});

const SlackConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  channelId: z.string().trim().min(1),
});

const PushoverConnectorConfigSchema = BaseConnectorConfigSchema.extend({
  routingGroup: z.string().trim().min(1),
});

export const QuibbleConfigSchema = z.object({
  app: z.object({
    name: z.literal("quibble"),
    primarySpriteName: z.string().trim().min(1).max(64),
    port: z.number().int().min(1).max(65535),
    stateDbPath: z.string().trim().min(1),
    vaultDir: z.string().trim().min(1),
    memosDir: z.string().trim().min(1),
    artifactsDir: z.string().trim().min(1).default("/var/quibble/artifacts"),
  }),
  sprites: z.object({
    orchestrationMode: z.enum(["auto", "multi-sprite", "local-isolated"]),
    apiBaseUrl: z.string().url(),
    gatewayBaseUrl: z.string().url(),
    defaultRegion: z.string().trim().min(2).max(16),
    workerSpriteName: z.string().trim().min(1).max(64).default("quibble-worker"),
    personas: z.object({
      quibble: PersonaSpriteConfigSchema,
      clause: PersonaSpriteConfigSchema,
      slouch: PersonaSpriteConfigSchema,
      dread: PersonaSpriteConfigSchema,
      relay: PersonaSpriteConfigSchema,
    }),
  }),
  connectors: z.object({
    groq: GroqConnectorConfigSchema,
    ollama: OllamaConnectorConfigSchema,
    openrouter: OpenRouterConnectorConfigSchema,
    github: GitHubConnectorConfigSchema,
    box: BoxConnectorConfigSchema,
    pinecone: PineconeConnectorConfigSchema,
    agentmail: AgentMailConnectorConfigSchema,
    slack: SlackConnectorConfigSchema,
    pushover: PushoverConnectorConfigSchema,
  }),
});

export type QuibbleConfig = z.infer<typeof QuibbleConfigSchema>;
export type ConnectorConfigEntry = QuibbleConfig["connectors"][ConnectorKey];
export type PersonaSpriteConfig = QuibbleConfig["sprites"]["personas"][PersonaId];

export class QuibbleConfigError extends Error {
  readonly causeDetail: string;

  constructor(message: string, causeDetail = "") {
    super(message);
    this.name = "QuibbleConfigError";
    this.causeDetail = causeDetail;
  }
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
  }
  return value;
}

export function resolveQuibbleConfigPath(explicitPath?: string): string {
  const candidates = [
    explicitPath,
    process.env.QUIBBLE_CONFIG_PATH,
    path.resolve(process.cwd(), "quibble.config.json"),
    path.resolve(process.cwd(), "../../quibble.config.json"),
    path.resolve(import.meta.dirname, "../../../../../quibble.config.json"),
  ].filter((candidate): candidate is string => Boolean(candidate && candidate.trim()));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new QuibbleConfigError(
    `Unable to locate quibble.config.json. Checked: ${candidates.join(", ")}`,
  );
}

/**
 * Loads, secret-scans, validates, and deep-freezes non-secret metadata from quibble.config.json.
 */
export function loadQuibbleConfig(explicitPath?: string): Readonly<QuibbleConfig> {
  const resolvedPath = resolveQuibbleConfigPath(explicitPath);
  let rawJson: unknown;

  try {
    const rawText = fs.readFileSync(resolvedPath, "utf8");
    rawJson = JSON.parse(rawText) as unknown;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new QuibbleConfigError(
      `Failed to read or parse configuration at ${resolvedPath}`,
      detail,
    );
  }

  const secretMatches = findSecretsInConfigObject(rawJson);
  if (secretMatches.length > 0) {
    const formatted = secretMatches.map((m) => `${m.path}: ${m.reason}`).join("; ");
    throw new QuibbleConfigError(
      `Security policy violation in ${resolvedPath}: secrets must never live in config files (${formatted})`,
      formatted,
    );
  }

  const parsed = QuibbleConfigSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new QuibbleConfigError(
      `Invalid quibble.config.json schema at ${resolvedPath}: ${issues}`,
      issues,
    );
  }

  return deepFreeze(parsed.data);
}

export function getConnectorConfig<K extends ConnectorKey>(
  config: Readonly<QuibbleConfig>,
  key: K,
): Readonly<QuibbleConfig["connectors"][K]> {
  return config.connectors[key];
}

export function getPersonaSpriteConfig(
  config: Readonly<QuibbleConfig>,
  persona: PersonaId,
): Readonly<PersonaSpriteConfig> {
  return config.sprites.personas[persona];
}

export function isConnectorConfigured(entry: Readonly<ConnectorConfigEntry>): boolean {
  const id = entry.connectionId.trim();
  return (
    entry.enabled &&
    id.length > 0 &&
    !id.endsWith("_unconfigured") &&
    id !== "unconfigured"
  );
}

export function listConfiguredConnectors(
  config: Readonly<QuibbleConfig>,
): readonly ConnectorKey[] {
  return CONNECTOR_KEYS.filter((key) => isConnectorConfigured(config.connectors[key]));
}

export function listPersonaSpriteNames(
  config: Readonly<QuibbleConfig>,
): Readonly<Record<PersonaId, string>> {
  const result = {} as Record<PersonaId, string>;
  for (const id of PERSONA_IDS) {
    result[id] = config.sprites.personas[id].spriteName;
  }
  return result;
}
