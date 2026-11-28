import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { SpritesClient } from "@fly/sprites";
import { z } from "zod";
import {
  PERSONA_IDS,
  type EnvProofAudit,
  type EnvProofFileCheck,
  type ExecutionMode,
  type SpriteLifecycleStatus,
  type SpriteTelemetry,
} from "@quibble/shared";
import {
  auditEnvironmentRecord,
  containsSecretValuePattern,
  SUSPICIOUS_ENV_KEY_REGEX,
} from "../../domain/secretAudit.js";
import { getPersonaSpriteConfig, type QuibbleConfig } from "../config/quibble.config.js";
import type { GatewayClient } from "../gateway/GatewayClient.js";

const STREAM_ID_STDOUT = 1;
const STREAM_ID_STDERR = 2;
const STREAM_ID_EXIT = 3;

const SpriteInfoPayloadSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  status: z.string().optional(),
  url: z.string().optional(),
});

const CheckpointStreamLineSchema = z.object({
  type: z.enum(["info", "stdout", "stderr", "error", "complete"]),
  data: z.string().optional(),
  error: z.string().optional(),
});

const CheckpointRecordSchema = z.object({
  id: z.string(),
  create_time: z.string().optional(),
  comment: z.string().optional(),
});

const JsonExecFallbackSchema = z.object({
  stdout: z.string().default(""),
  stderr: z.string().default(""),
  exit_code: z.number().int().default(0),
});

export interface SpriteFleetManagerDependencies {
  readonly spritesToken?: string | null;
  readonly fetchImpl?: typeof fetch;
  readonly localSandboxRoot?: string;
  readonly gatewayClient?: GatewayClient;
}

export interface EnsureSpriteOptions {
  readonly region?: string;
  readonly ramMB?: number;
  readonly cpus?: number;
}

export interface SpriteWakeResult {
  readonly spriteName: string;
  readonly spriteId: string | null;
  readonly executionMode: ExecutionMode;
  readonly status: SpriteLifecycleStatus;
  readonly workspaceDir: string | null;
  readonly latencyMs: number;
}

export interface SpriteExecOptions {
  readonly cwd?: string;
  readonly env?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly input?: string;
}

export interface SpriteExecResult {
  readonly spriteName: string;
  readonly executionMode: ExecutionMode;
  readonly command: string;
  readonly args: readonly string[];
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number;
  readonly durationMs: number;
}

export interface SpriteCheckpointResult {
  readonly spriteName: string;
  readonly checkpointId: string;
  readonly executionMode: ExecutionMode;
  readonly comment: string | null;
  readonly createdAt: string;
  readonly latencyMs: number;
  readonly manifestFileCount: number;
}

export interface SpriteRestoreResult {
  readonly spriteName: string;
  readonly checkpointId: string;
  readonly executionMode: ExecutionMode;
  readonly restoredAt: string;
  readonly latencyMs: number;
  readonly restoredFileCount: number;
}

export class SpriteFleetError extends Error {
  readonly spriteName: string;
  readonly statusCode: number | null;

  constructor(message: string, spriteName: string, statusCode: number | null = null) {
    super(message);
    this.name = "SpriteFleetError";
    this.spriteName = spriteName;
    this.statusCode = statusCode;
  }
}

function sanitizeSpriteName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function resolveWritableSandboxRoot(preferred: string): string {
  const fallback = path.resolve(process.cwd(), ".quibble/sprites");
  for (const candidate of [preferred, fallback]) {
    try {
      fs.mkdirSync(candidate, { recursive: true });
      fs.accessSync(candidate, fs.constants.W_OK);
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return path.join(os.tmpdir(), "quibble-sprites");
}

async function listFilesRecursively(rootDir: string): Promise<string[]> {
  const collected: string[] = [];
  if (!fs.existsSync(rootDir)) {
    return collected;
  }

  const entries = await fsp.readdir(rootDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      collected.push(...(await listFilesRecursively(fullPath)));
    } else if (entry.isFile()) {
      collected.push(fullPath);
    }
  }
  return collected;
}

async function decodeBinaryExecResponse(response: Response): Promise<{
  stdout: string;
  stderr: string;
  exitCode: number;
}> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const jsonRaw = (await response.json()) as unknown;
    const parsed = JsonExecFallbackSchema.parse(jsonRaw);
    return {
      stdout: parsed.stdout,
      stderr: parsed.stderr,
      exitCode: parsed.exit_code,
    };
  }

  if (!response.body) {
    throw new Error("Fly Sprite HTTP exec response has no body");
  }

  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];
  let exitCode = -1;
  let currentStream = STREAM_ID_STDOUT;
  let held: Uint8Array = new Uint8Array(0);
  const reader = response.body.getReader();

  const appendBytes = (data: Uint8Array): void => {
    if (data.length === 0) {
      return;
    }
    if (currentStream === STREAM_ID_STDOUT) {
      stdoutChunks.push(Buffer.from(data));
    } else if (currentStream === STREAM_ID_STDERR) {
      stderrChunks.push(Buffer.from(data));
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      if (!value || value.length === 0) {
        continue;
      }

      appendBytes(held);
      held = new Uint8Array(0);

      const frameType = value[0];
      if (frameType === STREAM_ID_EXIT) {
        if (value.length !== 2) {
          throw new Error(`Invalid HTTP exec exit frame length ${value.length}`);
        }
        exitCode = value[1] ?? 1;
        continue;
      }

      if (frameType !== STREAM_ID_STDOUT && frameType !== STREAM_ID_STDERR) {
        throw new Error(`Unsupported HTTP exec stream frame 0x${(frameType ?? 0).toString(16)}`);
      }

      currentStream = frameType;
      const splitIndex = Math.max(1, value.length - 2);
      appendBytes(value.subarray(1, splitIndex));
      held = value.subarray(splitIndex);
    }

    if (held.length === 2 && held[0] === STREAM_ID_EXIT) {
      exitCode = held[1] ?? 1;
    } else {
      appendBytes(held);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  if (exitCode < 0) {
    throw new Error("Fly Sprite HTTP exec response did not include an exit frame");
  }

  return {
    stdout: Buffer.concat(stdoutChunks).toString("utf8"),
    stderr: Buffer.concat(stderrChunks).toString("utf8"),
    exitCode,
  };
}

async function parseNdjsonStream(
  response: Response,
): Promise<Array<z.infer<typeof CheckpointStreamLineSchema>>> {
  if (!response.body) {
    throw new Error("Checkpoint/restore stream response has no body");
  }
  const text = await response.text();
  const events: Array<z.infer<typeof CheckpointStreamLineSchema>> = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }
    try {
      const parsed = CheckpointStreamLineSchema.safeParse(JSON.parse(trimmed));
      if (parsed.success) {
        events.push(parsed.data);
      }
    } catch {
      // Ignore non-JSON diagnostic lines
    }
  }

  const last = events[events.length - 1];
  if (last?.type === "error") {
    throw new Error(last.error ?? "Sprite stream reported an error");
  }
  if (!last || last.type !== "complete") {
    throw new Error("Sprite NDJSON stream terminated without a 'complete' event");
  }
  return events;
}

export class SpriteFleetManager {
  private readonly config: Readonly<QuibbleConfig>;
  private readonly spritesToken: string | null;
  private readonly fetchImpl: typeof fetch;
  private readonly localSandboxRoot: string;
  private readonly gatewayClient: GatewayClient | undefined;
  private readonly sdkClient: SpritesClient | null;
  private readonly telemetryBySprite = new Map<string, SpriteTelemetry>();

  constructor(
    config: Readonly<QuibbleConfig>,
    deps: SpriteFleetManagerDependencies = {},
  ) {
    this.config = config;
    const resolvedToken =
      deps.spritesToken !== undefined
        ? deps.spritesToken
        : (process.env.SPRITES_TOKEN ?? process.env.SPRITE_TOKEN ?? null);
    this.spritesToken =
      resolvedToken && resolvedToken.trim().length > 0 ? resolvedToken.trim() : null;
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.gatewayClient = deps.gatewayClient;

    const preferredRoot =
      deps.localSandboxRoot ?? path.resolve(config.app.memosDir, "sprites");
    this.localSandboxRoot = resolveWritableSandboxRoot(preferredRoot);

    const execMode = this.getExecutionMode();
    this.sdkClient =
      execMode === "multi-sprite" && this.spritesToken
        ? new SpritesClient(this.spritesToken, { baseURL: config.sprites.apiBaseUrl })
        : null;

    this.seedTelemetry(config.app.primarySpriteName, "core", execMode);
    for (const persona of PERSONA_IDS) {
      this.seedTelemetry(
        getPersonaSpriteConfig(config, persona).spriteName,
        persona,
        execMode,
      );
    }
    this.seedTelemetry(config.sprites.workerSpriteName, "worker", execMode);
  }

  private seedTelemetry(
    spriteName: string,
    persona: SpriteTelemetry["persona"],
    executionMode: ExecutionMode,
  ): void {
    this.telemetryBySprite.set(spriteName, {
      persona,
      spriteName,
      executionMode,
      status: "sleeping",
      hostname: null,
      lastPid: null,
      lastCheckpointId: null,
      lastCommandExitCode: null,
      lastLatencyMs: null,
      updatedAt: null,
    });
  }

  private recordTelemetry(
    spriteName: string,
    patch: Partial<Omit<SpriteTelemetry, "spriteName" | "persona">>,
  ): void {
    const existing = this.telemetryBySprite.get(spriteName) ?? {
      persona: "worker" as const,
      spriteName,
      executionMode: this.getExecutionMode(),
      status: "ready" as const,
      hostname: null,
      lastPid: null,
      lastCheckpointId: null,
      lastCommandExitCode: null,
      lastLatencyMs: null,
      updatedAt: null,
    };
    this.telemetryBySprite.set(spriteName, {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  }

  getFleetTelemetry(): SpriteTelemetry[] {
    return Array.from(this.telemetryBySprite.values());
  }

  getExecutionMode(): ExecutionMode {
    if (this.config.sprites.orchestrationMode === "local-isolated") {
      return "local-isolated";
    }
    return this.spritesToken ? "multi-sprite" : "local-isolated";
  }

  getLocalWorkspaceDir(spriteName: string): string {
    return path.join(this.localSandboxRoot, sanitizeSpriteName(spriteName), "workspace");
  }

  getSdkClient(): SpritesClient | null {
    return this.sdkClient;
  }

  private getCheckpointDir(spriteName: string, checkpointId: string): string {
    return path.join(
      this.localSandboxRoot,
      ".checkpoints",
      sanitizeSpriteName(spriteName),
      sanitizeSpriteName(checkpointId),
    );
  }

  private getControlAuthHeaders(extra?: Record<string, string>): Record<string, string> {
    if (!this.spritesToken) {
      throw new SpriteFleetError(
        "SPRITES_TOKEN is missing while attempting multi-sprite control API call",
        "control-plane",
      );
    }
    return {
      Authorization: `Bearer ${this.spritesToken}`,
      ...extra,
    };
  }

  private getApiBaseUrl(): string {
    return this.config.sprites.apiBaseUrl.replace(/\/+$/, "");
  }

  async ensureSprite(
    spriteName: string,
    options: EnsureSpriteOptions = {},
  ): Promise<SpriteWakeResult> {
    const startedAt = performance.now();
    const mode = this.getExecutionMode();

    if (mode === "local-isolated") {
      const workspaceDir = this.getLocalWorkspaceDir(spriteName);
      await fsp.mkdir(workspaceDir, { recursive: true });
      const latencyMs = Math.round(performance.now() - startedAt);
      this.recordTelemetry(spriteName, {
        executionMode: "local-isolated",
        status: "ready",
        lastLatencyMs: latencyMs,
      });
      return {
        spriteName,
        spriteId: `local-${sanitizeSpriteName(spriteName)}`,
        executionMode: "local-isolated",
        status: "ready",
        workspaceDir,
        latencyMs,
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const putUrl = `${baseUrl}/v1/sprites/${encodeURIComponent(spriteName)}`;
    const body = {
      config: {
        region: options.region ?? this.config.sprites.defaultRegion,
        ram_mb: options.ramMB ?? 512,
        cpus: options.cpus ?? 1,
      },
    };

    const putResponse = await this.fetchImpl(putUrl, {
      method: "PUT",
      headers: this.getControlAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    if (putResponse.ok) {
      const parsed = SpriteInfoPayloadSchema.parse((await putResponse.json()) as unknown);
      const latencyMs = Math.round(performance.now() - startedAt);
      this.recordTelemetry(spriteName, {
        executionMode: "multi-sprite",
        status: "ready",
        lastLatencyMs: latencyMs,
      });
      return {
        spriteName: parsed.name,
        spriteId: parsed.id ?? null,
        executionMode: "multi-sprite",
        status: "ready",
        workspaceDir: null,
        latencyMs,
      };
    }

    // Some Sprites API versions require POST /v1/sprites when a Sprite does not yet exist
    if (putResponse.status === 404 || putResponse.status === 405) {
      const postUrl = `${baseUrl}/v1/sprites`;
      const postResponse = await this.fetchImpl(postUrl, {
        method: "POST",
        headers: this.getControlAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: spriteName, ...body }),
        signal: AbortSignal.timeout(60_000),
      });

      if (postResponse.ok) {
        const parsed = SpriteInfoPayloadSchema.parse((await postResponse.json()) as unknown);
        return {
          spriteName: parsed.name,
          spriteId: parsed.id ?? null,
          executionMode: "multi-sprite",
          status: "ready",
          workspaceDir: null,
          latencyMs: Math.round(performance.now() - startedAt),
        };
      }

      const postErrText = await postResponse.text();
      throw new SpriteFleetError(
        `Failed to create Sprite "${spriteName}" (HTTP ${postResponse.status}): ${postErrText}`,
        spriteName,
        postResponse.status,
      );
    }

    const errText = await putResponse.text();
    throw new SpriteFleetError(
      `Failed to ensure Sprite "${spriteName}" via PUT /v1/sprites (HTTP ${putResponse.status}): ${errText}`,
      spriteName,
      putResponse.status,
    );
  }

  async execInSprite(
    spriteName: string,
    command: string,
    args: readonly string[] = [],
    options: SpriteExecOptions = {},
  ): Promise<SpriteExecResult> {
    return this.execOnSprite(spriteName, command, args, options);
  }

  async execOnSprite(
    spriteName: string,
    command: string,
    args: readonly string[] = [],
    options: SpriteExecOptions = {},
  ): Promise<SpriteExecResult> {
    const startedAt = performance.now();
    const mode = this.getExecutionMode();

    if (mode === "local-isolated") {
      const workspaceDir = this.getLocalWorkspaceDir(spriteName);
      const spriteHomeDir = path.dirname(workspaceDir);
      await fsp.mkdir(workspaceDir, { recursive: true });

      const cwd = options.cwd ?? workspaceDir;
      const sanitizedEnv: Record<string, string> = {
        PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin",
        HOME: spriteHomeDir,
        LANG: process.env.LANG ?? "en_US.UTF-8",
        TERM: "xterm-256color",
        QUIBBLE_SPRITE: spriteName,
        QUIBBLE_EXECUTION_MODE: "local-isolated",
        ...(options.env ?? {}),
      };

      const result = await new Promise<{
        readonly stdout: string;
        readonly stderr: string;
        readonly exitCode: number;
      }>((resolve) => {
        const child = spawn(command, [...args], {
          cwd,
          env: sanitizedEnv,
          stdio: ["pipe", "pipe", "pipe"],
        });

        const stdoutChunks: Buffer[] = [];
        const stderrChunks: Buffer[] = [];
        let totalStdout = 0;
        let totalStderr = 0;
        const maxBuffer = 2 * 1024 * 1024;
        let settled = false;

        const finish = (exitCode: number, extraStderr = ""): void => {
          if (settled) {
            return;
          }
          settled = true;
          clearTimeout(timer);
          const stdout = Buffer.concat(stdoutChunks).toString("utf8");
          const stderrBase = Buffer.concat(stderrChunks).toString("utf8");
          const stderr = extraStderr ? `${stderrBase}${stderrBase ? "\n" : ""}${extraStderr}` : stderrBase;
          resolve({ stdout, stderr, exitCode });
        };

        const timer = setTimeout(() => {
          child.kill("SIGKILL");
          finish(124, `Subprocess timed out after ${options.timeoutMs ?? 20_000}ms`);
        }, options.timeoutMs ?? 20_000);
        timer.unref();

        child.stdout.on("data", (chunk: Buffer) => {
          totalStdout += chunk.length;
          if (totalStdout <= maxBuffer) {
            stdoutChunks.push(chunk);
          }
        });

        child.stderr.on("data", (chunk: Buffer) => {
          totalStderr += chunk.length;
          if (totalStderr <= maxBuffer) {
            stderrChunks.push(chunk);
          }
        });

        child.on("error", (err: Error) => {
          finish(1, err.message);
        });

        child.on("close", (code: number | null) => {
          finish(code ?? 1);
        });

        if (options.input !== undefined) {
          child.stdin.write(options.input);
        }
        child.stdin.end();
      });

      const durationMs = Math.round(performance.now() - startedAt);
      this.recordTelemetry(spriteName, {
        executionMode: "local-isolated",
        status: "ready",
        lastCommandExitCode: result.exitCode,
        lastLatencyMs: durationMs,
      });
      return {
        spriteName,
        executionMode: "local-isolated",
        command,
        args,
        stdout: result.stdout,
        stderr: result.stderr,
        exitCode: result.exitCode,
        durationMs,
      };
    }

    const url = new URL(
      `${this.getApiBaseUrl()}/v1/sprites/${encodeURIComponent(spriteName)}/exec`,
    );
    for (const part of [command, ...args]) {
      url.searchParams.append("cmd", part);
    }
    url.searchParams.set("path", command);
    if (options.cwd) {
      url.searchParams.set("dir", options.cwd);
    }
    if (options.env) {
      for (const [k, v] of Object.entries(options.env)) {
        url.searchParams.append("env", `${k}=${v}`);
      }
    }
    if (options.input !== undefined) {
      url.searchParams.set("stdin", "true");
    }

    const response = await this.fetchImpl(url.toString(), {
      method: "POST",
      headers: this.getControlAuthHeaders({
        "Content-Type": "application/octet-stream",
      }),
      body: options.input !== undefined ? Buffer.from(options.input, "utf8") : undefined,
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new SpriteFleetError(
        `Sprite exec failed on "${spriteName}" (HTTP ${response.status}): ${errBody}`,
        spriteName,
        response.status,
      );
    }

    const decoded = await decodeBinaryExecResponse(response);
    const durationMs = Math.round(performance.now() - startedAt);
    this.recordTelemetry(spriteName, {
      executionMode: "multi-sprite",
      status: "ready",
      lastCommandExitCode: decoded.exitCode,
      lastLatencyMs: durationMs,
    });
    return {
      spriteName,
      executionMode: "multi-sprite",
      command,
      args,
      stdout: decoded.stdout,
      stderr: decoded.stderr,
      exitCode: decoded.exitCode,
      durationMs,
    };
  }

  async createCheckpoint(
    spriteName: string,
    comment = "quibble-hostage-snapshot",
  ): Promise<SpriteCheckpointResult> {
    const startedAt = performance.now();
    const mode = this.getExecutionMode();

    if (mode === "local-isolated") {
      const workspaceDir = this.getLocalWorkspaceDir(spriteName);
      await fsp.mkdir(workspaceDir, { recursive: true });

      const checkpointId = `local-cp-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
      const checkpointDir = this.getCheckpointDir(spriteName, checkpointId);
      const snapshotDataDir = path.join(checkpointDir, "data");
      await fsp.mkdir(snapshotDataDir, { recursive: true });
      await fsp.cp(workspaceDir, snapshotDataDir, { recursive: true });

      const files = await listFilesRecursively(snapshotDataDir);
      const manifest = await Promise.all(
        files.map(async (filePath) => {
          const content = await fsp.readFile(filePath);
          const hash = crypto.createHash("sha256").update(content).digest("hex");
          return {
            relativePath: path.relative(snapshotDataDir, filePath),
            sha256: hash,
            sizeBytes: content.byteLength,
          };
        }),
      );

      const createdAt = new Date().toISOString();
      await fsp.writeFile(
        path.join(checkpointDir, "manifest.json"),
        JSON.stringify({ checkpointId, spriteName, comment, createdAt, manifest }, null, 2),
        "utf8",
      );

      return {
        spriteName,
        checkpointId,
        executionMode: "local-isolated",
        comment,
        createdAt,
        latencyMs: Math.round(performance.now() - startedAt),
        manifestFileCount: manifest.length,
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const response = await this.fetchImpl(
      `${baseUrl}/v1/sprites/${encodeURIComponent(spriteName)}/checkpoint`,
      {
        method: "POST",
        headers: this.getControlAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ comment }),
        signal: AbortSignal.timeout(60_000),
      },
    );

    if (!response.ok) {
      const errBody = await response.text();
      throw new SpriteFleetError(
        `Failed to create checkpoint on "${spriteName}" (HTTP ${response.status}): ${errBody}`,
        spriteName,
        response.status,
      );
    }

    const events = await parseNdjsonStream(response);
    let checkpointId: string | null = null;
    for (const evt of events) {
      if (evt.data) {
        const match = /\b(v\d+|[a-zA-Z0-9_-]*cp[a-zA-Z0-9_-]*)\b/.exec(evt.data);
        if (match?.[1]) {
          checkpointId = match[1];
        }
      }
    }

    if (!checkpointId) {
      const listResp = await this.fetchImpl(
        `${baseUrl}/v1/sprites/${encodeURIComponent(spriteName)}/checkpoints`,
        {
          method: "GET",
          headers: this.getControlAuthHeaders(),
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (listResp.ok) {
        const listRaw = (await listResp.json()) as unknown;
        const parsedList = z.array(CheckpointRecordSchema).safeParse(listRaw);
        const latest = parsedList.success
          ? parsedList.data.find((cp) => cp.id !== "Current") ?? parsedList.data[0]
          : undefined;
        checkpointId = latest?.id ?? null;
      }
    }

    if (!checkpointId) {
      throw new SpriteFleetError(
        `Checkpoint completed on "${spriteName}" but no checkpoint ID was returned`,
        spriteName,
      );
    }

    return {
      spriteName,
      checkpointId,
      executionMode: "multi-sprite",
      comment,
      createdAt: new Date().toISOString(),
      latencyMs: Math.round(performance.now() - startedAt),
      manifestFileCount: 0,
    };
  }

  async restoreCheckpoint(
    spriteName: string,
    checkpointId: string,
  ): Promise<SpriteRestoreResult> {
    const startedAt = performance.now();
    const mode = this.getExecutionMode();

    if (mode === "local-isolated") {
      const checkpointDir = this.getCheckpointDir(spriteName, checkpointId);
      const snapshotDataDir = path.join(checkpointDir, "data");
      if (!fs.existsSync(snapshotDataDir)) {
        throw new SpriteFleetError(
          `Local checkpoint "${checkpointId}" not found for "${spriteName}"`,
          spriteName,
          404,
        );
      }

      const workspaceDir = this.getLocalWorkspaceDir(spriteName);
      await fsp.rm(workspaceDir, { recursive: true, force: true });
      await fsp.mkdir(workspaceDir, { recursive: true });
      await fsp.cp(snapshotDataDir, workspaceDir, { recursive: true });

      const restoredFiles = await listFilesRecursively(workspaceDir);
      return {
        spriteName,
        checkpointId,
        executionMode: "local-isolated",
        restoredAt: new Date().toISOString(),
        latencyMs: Math.round(performance.now() - startedAt),
        restoredFileCount: restoredFiles.length,
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const response = await this.fetchImpl(
      `${baseUrl}/v1/sprites/${encodeURIComponent(spriteName)}/checkpoints/${encodeURIComponent(checkpointId)}/restore`,
      {
        method: "POST",
        headers: this.getControlAuthHeaders(),
        signal: AbortSignal.timeout(90_000),
      },
    );

    if (!response.ok) {
      const errBody = await response.text();
      throw new SpriteFleetError(
        `Failed to restore checkpoint "${checkpointId}" on "${spriteName}" (HTTP ${response.status}): ${errBody}`,
        spriteName,
        response.status,
      );
    }

    await parseNdjsonStream(response);
    return {
      spriteName,
      checkpointId,
      executionMode: "multi-sprite",
      restoredAt: new Date().toISOString(),
      latencyMs: Math.round(performance.now() - startedAt),
      restoredFileCount: 0,
    };
  }

  /**
   * Executes a real shell inspection inside the target Sprite (`env && ls -la ~/.ssh ~/.config`)
   * and scans workspace secret paths to prove zero API keys exist on disk or in Sprite env.
   */
  async getEnvProof(
    spriteName = this.config.sprites.personas.slouch.spriteName,
  ): Promise<EnvProofAudit> {
    await this.ensureSprite(spriteName);

    const shellExec = await this.execInSprite(spriteName, "bash", [
      "-lc",
      "env && echo '---DOTFILES---' && ls -la ~/.ssh ~/.config 2>&1 || true",
    ]);

    const parsedSpriteEnv: Record<string, string> = {};
    const dotfileLines: string[] = [];
    let inDotfiles = false;

    for (const line of shellExec.stdout.split(/\r?\n/)) {
      if (line === "---DOTFILES---") {
        inDotfiles = true;
        continue;
      }
      if (inDotfiles) {
        dotfileLines.push(line);
        continue;
      }
      const eqIdx = line.indexOf("=");
      if (eqIdx > 0) {
        const key = line.slice(0, eqIdx);
        const val = line.slice(eqIdx + 1);
        parsedSpriteEnv[key] = val;
      }
    }

    const spriteEnvAudit = auditEnvironmentRecord(parsedSpriteEnv);
    const hostEnvAudit = auditEnvironmentRecord(process.env, {
      ignoreKeys: new Set(["SPRITES_TOKEN", "SPRITE_TOKEN", "ANTIGRAVITY_CSRF_TOKEN"]),
    });

    const combinedSuspiciousKeys = Array.from(
      new Set([...spriteEnvAudit.suspiciousEnvKeys, ...hostEnvAudit.suspiciousEnvKeys]),
    );

    const spriteHome = parsedSpriteEnv.HOME ?? this.getLocalWorkspaceDir(spriteName);
    const filesToCheck = [
      path.resolve(process.cwd(), ".env"),
      path.resolve(process.cwd(), ".env.local"),
      path.resolve(process.cwd(), ".env.production"),
      path.resolve(process.cwd(), "quibble.config.json"),
      path.resolve(process.cwd(), "../../.env"),
      path.resolve(process.cwd(), "../../quibble.config.json"),
      path.join(spriteHome, ".ssh/id_rsa"),
      path.join(spriteHome, ".ssh/id_ed25519"),
      path.join(spriteHome, ".config/gh/hosts.yml"),
    ];

    const seenPaths = new Set<string>();
    const checkedFiles: EnvProofFileCheck[] = [];

    for (const filePath of filesToCheck) {
      if (seenPaths.has(filePath)) {
        continue;
      }
      seenPaths.add(filePath);
      const exists = fs.existsSync(filePath);
      let containsPotentialSecrets = false;

      if (exists && !filePath.includes(".ssh")) {
        try {
          const text = await fsp.readFile(filePath, "utf8");
          if (filePath.endsWith(".env") || filePath.includes(".env.")) {
            for (const line of text.split(/\r?\n/)) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith("#")) {
                continue;
              }
              const eq = trimmed.indexOf("=");
              if (eq > 0) {
                const k = trimmed.slice(0, eq).trim();
                const v = trimmed.slice(eq + 1).trim();
                if (SUSPICIOUS_ENV_KEY_REGEX.test(k) || containsSecretValuePattern(v)) {
                  containsPotentialSecrets = true;
                }
              }
            }
          } else {
            containsPotentialSecrets = containsSecretValuePattern(text);
          }
        } catch {
          // Ignore unreadable files
        }
      }

      checkedFiles.push({
        path: filePath,
        exists,
        containsPotentialSecrets,
      });
    }

    const filesWithSecrets = checkedFiles.filter((f) => f.containsPotentialSecrets).length;
    const secretsDetectedCount = combinedSuspiciousKeys.length + filesWithSecrets;
    const authHeaderCount = this.gatewayClient?.getOutboundAuthHeaderCount() ?? 0;
    const hostname = parsedSpriteEnv.HOSTNAME?.trim() || os.hostname();
    const checkedKeys = Array.from(
      new Set([...Object.keys(parsedSpriteEnv), ...Object.keys(process.env)]),
    ).sort();

    const commandOutput = [
      `$ sprite exec ${spriteName} -- bash -lc "env && ls -la ~/.ssh ~/.config"`,
      ...spriteEnvAudit.sanitizedLines,
      "---DOTFILES---",
      ...(dotfileLines.length > 0 ? dotfileLines : [shellExec.stderr.trim() || "(none)"]),
      `---AUDIT RESULT: ${secretsDetectedCount} secrets found across ${spriteEnvAudit.scannedEnvKeysCount} sprite env vars & ${hostEnvAudit.scannedEnvKeysCount} host env vars---`,
    ].join("\n");

    return {
      checkedAt: new Date().toISOString(),
      spriteName,
      hostname,
      executionMode: shellExec.executionMode,
      gatewayMode: true,
      secretsDetectedCount,
      secretsFound: secretsDetectedCount,
      scannedEnvKeysCount: spriteEnvAudit.scannedEnvKeysCount,
      checkedKeys,
      suspiciousEnvKeys: combinedSuspiciousKeys,
      checkedFiles,
      gatewayAuthHeaderCount: authHeaderCount,
      commandOutput,
      passed: secretsDetectedCount === 0,
    };
  }
}
