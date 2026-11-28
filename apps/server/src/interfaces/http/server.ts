import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import {
  ChaosSabotageRequestSchema,
  ChaosStateResponseSchema,
  CreateRunRequestSchema,
  CreateRunResponseSchema,
  FleetResponseSchema,
  HealthResponseSchema,
  RefuseApologyRequestSchema,
  SubmitApologyRequestSchema,
  TriggerHostageRequestSchema,
  type ChaosStateResponse,
  type FleetResponse,
  type HealthResponse,
  type QuibbleSSEEvent,
} from "@quibble/shared";
import { ChainEngine } from "../../application/chainEngine.js";
import { RunCommitteeUseCase } from "../../application/committeeEngine.js";
import {
  HandleHostageUseCase,
  HostageOperationError,
} from "../../application/hostageUseCase.js";
import { verifyRunLiveProofs } from "../../application/liveProofsService.js";
import { RunEventBus } from "../../application/runEventBus.js";
import {
  loadQuibbleConfig,
  type QuibbleConfig,
} from "../../infrastructure/config/quibble.config.js";
import { resolveStoragePaths } from "../../infrastructure/config/storagePaths.js";
import { AgentMailClient } from "../../infrastructure/connectors/AgentMailClient.js";
import { PineconeMemoryClient } from "../../infrastructure/connectors/PineconeMemoryClient.js";
import { GatewayClient } from "../../infrastructure/gateway/GatewayClient.js";
import { LLMRouter } from "../../infrastructure/llm/LLMRouter.js";
import { SqliteStateStore } from "../../infrastructure/persistence/SqliteStateStore.js";
import { SpriteFleetManager } from "../../infrastructure/sprites/SpriteFleetManager.js";
import { HostageVault } from "../../infrastructure/vault/hostageVault.js";

export interface QuibbleAppContainer {
  readonly config: Readonly<QuibbleConfig>;
  readonly gateway: GatewayClient;
  readonly llmRouter: LLMRouter;
  readonly fleet: SpriteFleetManager;
  readonly store: SqliteStateStore;
  readonly vault: HostageVault;
  readonly pinecone: PineconeMemoryClient;
  readonly agentMail: AgentMailClient;
  readonly eventBus: RunEventBus;
  readonly chainEngine: ChainEngine;
  readonly hostageUseCase: HandleHostageUseCase;
  readonly committeeEngine: RunCommitteeUseCase;
  readonly app: FastifyInstance;
}

export interface CreateServerOptions {
  readonly configPath?: string;
  readonly dbPath?: string;
  readonly fetchImpl?: typeof fetch;
  readonly staticDir?: string;
  readonly localSandboxRoot?: string;
  readonly sleepImpl?: (ms: number) => Promise<void>;
}

function resolveDefaultWebDistDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "apps/web/dist"),
    path.resolve(process.cwd(), "../web/dist"),
    path.resolve(import.meta.dirname, "../../../../web/dist"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return candidates[0]!;
}

export async function createQuibbleServer(
  options: CreateServerOptions | string = {},
): Promise<QuibbleAppContainer> {
  const normalizedOptions: CreateServerOptions =
    typeof options === "string" ? { configPath: options } : options;

  const config = loadQuibbleConfig(normalizedOptions.configPath);
  const paths = resolveStoragePaths(config);
  const gateway = new GatewayClient(config, {
    fetchImpl: normalizedOptions.fetchImpl,
    sleepImpl: normalizedOptions.sleepImpl,
  });
  const llmRouter = new LLMRouter(config, gateway);
  const fleet = new SpriteFleetManager(config, {
    gatewayClient: gateway,
    fetchImpl: normalizedOptions.fetchImpl,
    localSandboxRoot: normalizedOptions.localSandboxRoot,
  });
  const store = new SqliteStateStore(normalizedOptions.dbPath ?? paths.stateDbPath);
  const vault = new HostageVault(paths.vaultDir);
  const pinecone = new PineconeMemoryClient(config, gateway, store);
  const agentMail = new AgentMailClient(config, gateway);
  const eventBus = new RunEventBus(store);

  const chainEngine = new ChainEngine({
    config,
    gateway,
    store,
    eventBus,
    artifactsDir: paths.artifactsDir,
  });

  const hostageUseCase = new HandleHostageUseCase({
    config,
    store,
    vault,
    fleet,
    llmRouter,
    pinecone,
    agentMail,
    chainEngine,
    eventBus,
    memosDir: paths.memosDir,
    artifactsDir: paths.artifactsDir,
  });

  const committeeEngine = new RunCommitteeUseCase({
    config,
    store,
    fleet,
    llmRouter,
    pinecone,
    hostageUseCase,
    chainEngine,
    eventBus,
    memosDir: paths.memosDir,
    artifactsDir: paths.artifactsDir,
  });

  const startedAt = Date.now();
  const app = Fastify({ logger: true });
  await app.register(cors, { origin: true });

  app.addHook("onClose", async () => {
    hostageUseCase.dispose();
    store.close();
  });

  const buildChaosState = (): ChaosStateResponse => {
    const hops = gateway.getHopSabotageStates();
    const connectors = gateway.getSabotageStates();
    const activeCount =
      hops.filter((h) => h.enabled).length +
      connectors.filter((c) => c.enabled).length;
    return ChaosStateResponseSchema.parse({
      hops,
      connectors,
      activeCount,
      timestamp: new Date().toISOString(),
    });
  };

  app.get("/api/health", async (): Promise<HealthResponse> => {
    const chaos = buildChaosState();
    const payload: HealthResponse = {
      status: "ok",
      service: "quibble",
      executionMode: fleet.getExecutionMode(),
      primarySpriteName: config.app.primarySpriteName,
      uptimeMs: Date.now() - startedAt,
      sabotageActiveCount: chaos.activeCount,
      llmMetrics: llmRouter.getMetrics(),
      timestamp: new Date().toISOString(),
    };
    return HealthResponseSchema.parse(payload);
  });

  app.get("/api/env-proof", async () => {
    return fleet.getEnvProof();
  });

  app.get("/api/fleet", async (): Promise<FleetResponse> => {
    const envProof = await fleet.getEnvProof();
    const payload: FleetResponse = {
      executionMode: fleet.getExecutionMode(),
      primarySpriteName: config.app.primarySpriteName,
      sprites: fleet.getFleetTelemetry(),
      envProof,
      timestamp: new Date().toISOString(),
    };
    return FleetResponseSchema.parse(payload);
  });

  app.get("/api/chaos", async (): Promise<ChaosStateResponse> => {
    return buildChaosState();
  });

  app.post("/api/chaos/sabotage", async (request, reply) => {
    const parsed = ChaosSabotageRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "Invalid chaos sabotage payload",
        issues: parsed.error.issues,
      });
    }

    const mode = parsed.data.mode ?? "http_503";
    if (parsed.data.hopId) {
      gateway.setHopSabotage(parsed.data.hopId, parsed.data.enabled, mode);
    }
    if (parsed.data.connector) {
      gateway.setSabotage(parsed.data.connector, parsed.data.enabled, mode);
    }

    const chaosState = buildChaosState();
    eventBus.emit({
      type: "chaos:updated",
      hops: chaosState.hops,
      connectors: chaosState.connectors,
      timestamp: chaosState.timestamp,
    });
    return chaosState;
  });

  app.get("/api/runs", async () => {
    return store.listRunsGrouped();
  });

  app.post("/api/runs", async (request, reply) => {
    const parsed = CreateRunRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: "Invalid request body",
        issues: parsed.error.issues,
      });
    }

    const runId = `run_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const executionMode = fleet.getExecutionMode();

    // Persist synchronously so immediate GET /api/runs/:id or SSE connect never races
    store.createRun({
      runId,
      prompt: parsed.data.prompt,
      executionMode,
      recipientEmail: parsed.data.recipientEmail ?? null,
      phase: "convening",
    });

    void committeeEngine
      .execute({
        runId,
        prompt: parsed.data.prompt,
        recipientEmail: parsed.data.recipientEmail ?? null,
        simulateImpatience: parsed.data.simulateImpatience,
        existingRunCreated: true,
      })
      .catch((err: unknown) => {
        app.log.error({ err, runId }, "Committee run execution failed");
      });

    const response = CreateRunResponseSchema.parse({
      runId,
      executionMode,
      phase: "convening",
      streamUrl: `/api/runs/${runId}/stream`,
    });
    return reply.status(202).send(response);
  });

  app.get<{ Params: { id: string } }>("/api/runs/:id", async (request, reply) => {
    const summary = store.getRunSummary(
      request.params.id,
      gateway.getHopSabotageStates(),
      fleet.getFleetTelemetry(),
    );
    if (!summary) {
      return reply.status(404).send({ error: `Run "${request.params.id}" not found` });
    }
    return summary;
  });

  app.get<{ Params: { id: string } }>("/api/runs/:id/proofs", async (request, reply) => {
    const summary = store.getRunSummary(
      request.params.id,
      gateway.getHopSabotageStates(),
      fleet.getFleetTelemetry(),
    );
    if (!summary) {
      return reply.status(404).send({ error: `Run "${request.params.id}" not found` });
    }
    return verifyRunLiveProofs({ summary, config, gateway });
  });

  app.get<{ Params: { id: string } }>("/api/runs/:id/stream", async (request, reply) => {
    const runId = request.params.id;
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const sendEvent = (evt: QuibbleSSEEvent): void => {
      reply.raw.write(`event: ${evt.type}\n`);
      reply.raw.write(`data: ${JSON.stringify(evt)}\n\n`);
    };

    const historicalEvents = store.listRunEvents(runId);
    for (const evt of historicalEvents) {
      sendEvent(evt);
    }

    const unsubscribe = eventBus.subscribeRun(runId, (evt) => {
      sendEvent(evt);
    });

    const heartbeat = setInterval(() => {
      sendEvent({
        type: "heartbeat",
        timestamp: new Date().toISOString(),
      });
    }, 15_000);

    request.raw.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  app.post<{ Params: { id: string } }>(
    "/api/runs/:id/hurry-up",
    async (request, reply) => {
      const parsed = TriggerHostageRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({ error: "Invalid hurry-up payload" });
      }

      const runId = request.params.id;
      const run = store.getRunRecord(runId);
      if (!run) {
        return reply.status(404).send({ error: `Run "${runId}" not found` });
      }

      const reason =
        parsed.data.reason ??
        "Petitioner clicked Hurry Up and disrespected procedural quorum.";

      if (run.phase === "hostage_locked") {
        return store.getHostageState(runId);
      }

      if (run.phase === "failed" || run.phase === "restored") {
        return reply.status(409).send({
          error: `Run "${runId}" is already in terminal phase "${run.phase}" and cannot enter Hostage Mode.`,
        });
      }

      if (run.phase === "completed" && run.oneLineVerdict) {
        try {
          const hostage = await hostageUseCase.triggerLock({
            runId,
            plaintextVerdict: run.oneLineVerdict,
            offenseReason: reason,
            recipientEmail: run.recipientEmail,
          });
          return hostage;
        } catch (err) {
          if (err instanceof HostageOperationError) {
            return reply.status(err.statusCode).send({ error: err.message });
          }
          throw err;
        }
      }

      eventBus.requestMidRunHurryUp(runId, reason);
      return reply.status(202).send({
        accepted: true,
        runId,
        reason,
        message: "Impatience signal queued for immediate committee hostage seizure.",
      });
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/runs/:id/apologize",
    async (request, reply) => {
      const parsed = SubmitApologyRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "Invalid apology payload",
          issues: parsed.error.issues,
        });
      }

      try {
        return await hostageUseCase.submitApology(
          request.params.id,
          parsed.data.apologyText,
        );
      } catch (err) {
        if (err instanceof HostageOperationError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/runs/:id/refuse",
    async (request, reply) => {
      const parsed = RefuseApologyRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "Refusal requires { confirmRestore: true }",
        });
      }

      try {
        return await hostageUseCase.refuseToApologize(request.params.id);
      } catch (err) {
        if (err instanceof HostageOperationError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  // Serve built React SPA in production on port 3000 without intercepting /api/*
  const staticDir = normalizedOptions.staticDir ?? resolveDefaultWebDistDir();
  if (fs.existsSync(path.join(staticDir, "index.html"))) {
    await app.register(fastifyStatic, {
      root: staticDir,
      prefix: "/",
      wildcard: false,
    });

    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith("/api/")) {
        return reply.status(404).send({ error: `Route ${request.method} ${request.url} not found` });
      }
      return reply.sendFile("index.html");
    });
  }

  return {
    config,
    gateway,
    llmRouter,
    fleet,
    store,
    vault,
    pinecone,
    agentMail,
    eventBus,
    chainEngine,
    hostageUseCase,
    committeeEngine,
    app,
  };
}
