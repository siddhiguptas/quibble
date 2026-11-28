import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { z } from "zod";
import {
  loadQuibbleConfig,
  QuibbleConfigError,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import {
  GatewayClient,
  GatewayError,
} from "../infrastructure/gateway/GatewayClient.js";
import { LLMRouter } from "../infrastructure/llm/LLMRouter.js";
import { SpriteFleetManager } from "../infrastructure/sprites/SpriteFleetManager.js";

function makeConfiguredTestConfig(baseConfig: Readonly<QuibbleConfig>): QuibbleConfig {
  const cloned = structuredClone(baseConfig) as QuibbleConfig;
  cloned.connectors.groq.connectionId = "conn_groq_test_01";
  cloned.connectors.ollama.connectionId = "conn_ollama_test_01";
  cloned.connectors.openrouter.connectionId = "conn_openrouter_test_01";
  cloned.connectors.github.connectionId = "conn_github_test_01";
  return cloned;
}

test("quibble.config loads root metadata and rejects embedded secrets", async () => {
  const config = loadQuibbleConfig();
  assert.equal(config.app.name, "quibble");
  assert.equal(Object.isFrozen(config), true);
  assert.equal(Object.keys(config.connectors).length, 8);
  assert.equal(Object.keys(config.sprites.personas).length, 5);

  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-cfg-"));
  try {
    const leaky = structuredClone(config) as QuibbleConfig;
    leaky.connectors.groq.connectionId = "gsk_super_secret_should_fail";
    const leakyPath = path.join(tmpDir, "leaky.config.json");
    await fsp.writeFile(leakyPath, JSON.stringify(leaky), "utf8");

    assert.throws(
      () => loadQuibbleConfig(leakyPath),
      (err: unknown) => err instanceof QuibbleConfigError,
    );
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("GatewayClient builds Sprites gateway URLs, blocks auth headers, retries transient 503, and honors sabotage", async () => {
  const cfg = makeConfiguredTestConfig(loadQuibbleConfig());
  let callCount = 0;
  const seenUrls: string[] = [];
  const seenAuthHeaders: Array<string | null> = [];

  const mockFetch: typeof fetch = async (input, init) => {
    callCount += 1;
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    seenUrls.push(url);
    const headers = new Headers(init?.headers);
    seenAuthHeaders.push(headers.get("authorization"));

    if (callCount === 1) {
      return new Response(JSON.stringify({ error: "transient blip" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ ok: true, hop: "github" }), {
      status: 200,
      headers: { "content-type": "application/json", "x-request-id": "req_123" },
    });
  };

  const client = new GatewayClient(cfg, {
    fetchImpl: mockFetch,
    sleepImpl: async () => undefined,
  });

  await assert.rejects(
    () =>
      client.request({
        connector: "github",
        path: "/repos/org/repo/issues",
        headers: { Authorization: "Bearer illegal-secret" },
      }),
    (err: unknown) => err instanceof GatewayError && err.code === "GATEWAY_POLICY_VIOLATION",
  );

  const res = await client.request({
    connector: "github",
    path: "/repos/quibble/ledger/issues",
    method: "POST",
    body: { title: "Quibble Test" },
    responseSchema: z.object({ ok: z.boolean(), hop: z.string() }),
  });

  assert.equal(callCount, 2);
  assert.equal(
    seenUrls[0],
    "https://api.sprites.dev/v1/gateway/github/conn_github_test_01/repos/quibble/ledger/issues",
  );
  assert.deepEqual(seenAuthHeaders, [null, null]);
  assert.equal(res.authHeadersSent, 0);
  assert.equal(res.attempts, 2);
  assert.equal(res.data.ok, true);

  client.setSabotage("github", true, "http_503");
  await assert.rejects(
    () =>
      client.request({
        connector: "github",
        path: "repos/quibble/ledger/issues",
      }),
    (err: unknown) =>
      err instanceof GatewayError &&
      err.code === "GATEWAY_SABOTAGED" &&
      err.sabotaged === true &&
      err.status === 503,
  );
});

test("LLMRouter routes via Groq primary and fails over Groq -> Ollama -> OpenRouter", async () => {
  const cfg = makeConfiguredTestConfig(loadQuibbleConfig());
  const requestedModels: string[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const rawBody = typeof init?.body === "string" ? init.body : "{}";
    const parsedBody = JSON.parse(rawBody) as { model?: string };
    requestedModels.push(parsedBody.model ?? "");

    if (url.includes("/custom_api/conn_groq_test_01/")) {
      return new Response(JSON.stringify({ error: "rate limit" }), {
        status: 429,
        headers: { "content-type": "application/json" },
      });
    }

    if (url.includes("/ollama/conn_ollama_test_01/")) {
      return new Response(JSON.stringify({ error: "usage credits required" }), {
        status: 402,
        headers: { "content-type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        model: "openrouter/free",
        choices: [
          {
            message: {
              content: JSON.stringify({
                stance: "objection",
                statement: "The committee moves to form a subcommittee on whitespace.",
              }),
            },
          },
        ],
        usage: { prompt_tokens: 120, completion_tokens: 34, total_tokens: 154 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };

  const gateway = new GatewayClient(cfg, {
    fetchImpl: mockFetch,
    sleepImpl: async () => undefined,
  });
  const router = new LLMRouter(cfg, gateway);

  const outputSchema = z.object({
    stance: z.enum(["motion", "objection", "derail"]),
    statement: z.string().min(5),
  });

  const result = await router.generateStructured({
    systemPrompt: "You are Counsel Clause.",
    userPrompt: "Center a div.",
    schema: outputSchema,
    schemaName: "DebateTurn",
  });

  assert.equal(requestedModels[0], "openai/gpt-oss-120b");
  assert.ok(requestedModels.includes("gpt-oss:120b"));
  assert.equal(requestedModels[requestedModels.length - 1], "openrouter/free");
  assert.equal(result.metadata.provider, "openrouter");
  assert.equal(result.metadata.failoversUsed, 2);
  assert.equal(result.metadata.usage.totalTokens, 154);
  assert.equal(result.data.stance, "objection");

  const metrics = router.getMetrics();
  assert.equal(metrics.totalFailovers, 2);
  assert.equal(metrics.byProvider.groq.failures, 1);
  assert.equal(metrics.byProvider.ollama.failures, 1);
  assert.equal(metrics.byProvider.openrouter.usage.totalTokens, 154);
});

test("SpriteFleetManager local-isolated supports subprocess exec, checkpoint/restore rollback, and real envProof", async () => {
  const cfg = loadQuibbleConfig();
  const tmpSandbox = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-fleet-"));

  try {
    const gateway = new GatewayClient(cfg);
    const fleet = new SpriteFleetManager(cfg, {
      spritesToken: null,
      localSandboxRoot: tmpSandbox,
      gatewayClient: gateway,
    });

    assert.equal(fleet.getExecutionMode(), "local-isolated");
    const wake = await fleet.ensureSprite("quibble-slouch");
    assert.equal(wake.executionMode, "local-isolated");
    assert.ok(wake.workspaceDir);

    const filePath = path.join(wake.workspaceDir, "verdict.txt");
    await fsp.writeFile(filePath, "INITIAL_VERDICT", "utf8");

    const cp = await fleet.createCheckpoint("quibble-slouch", "pre-tamper");
    assert.equal(cp.executionMode, "local-isolated");
    assert.equal(cp.manifestFileCount, 1);

    await fsp.writeFile(filePath, "MUTATED_BY_HOSTAGE", "utf8");
    const restore = await fleet.restoreCheckpoint("quibble-slouch", cp.checkpointId);
    assert.equal(restore.restoredFileCount, 1);
    const restoredContent = await fsp.readFile(filePath, "utf8");
    assert.equal(restoredContent, "INITIAL_VERDICT");

    const proof = await fleet.getEnvProof("quibble-slouch");
    assert.equal(proof.executionMode, "local-isolated");
    assert.equal(proof.gatewayAuthHeaderCount, 0);
    assert.equal(proof.secretsDetectedCount, 0);
    assert.equal(proof.passed, true);
  } finally {
    await fsp.rm(tmpSandbox, { recursive: true, force: true });
  }
});

test("SpriteFleetManager multi-sprite calls Fly Sprites REST endpoints accurately", async () => {
  const cfg = loadQuibbleConfig();
  const calls: Array<{ method: string; url: string }> = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? "GET";
    calls.push({ method, url });

    if (method === "PUT" && url.endsWith("/v1/sprites/quibble-clause")) {
      return new Response(JSON.stringify({ id: "spr_1", name: "quibble-clause", status: "running" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    if (method === "POST" && url.includes("/v1/sprites/quibble-clause/exec")) {
      const stdoutBytes = Buffer.from("verified\n", "utf8");
      const frame1 = Buffer.concat([Buffer.from([0x01]), stdoutBytes]);
      const frame2 = Buffer.from([0x03, 0x00]);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(frame1);
          controller.enqueue(frame2);
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    }

    if (method === "POST" && url.endsWith("/v1/sprites/quibble-clause/checkpoint")) {
      const ndjson = [
        JSON.stringify({ type: "info", data: "Creating checkpoint v7" }),
        JSON.stringify({ type: "complete", data: "Checkpoint v7 created" }),
      ].join("\n");
      return new Response(ndjson, { status: 200 });
    }

    if (method === "POST" && url.endsWith("/v1/sprites/quibble-clause/checkpoints/v7/restore")) {
      const ndjson = [
        JSON.stringify({ type: "info", data: "Restoring v7" }),
        JSON.stringify({ type: "complete", data: "Restored" }),
      ].join("\n");
      return new Response(ndjson, { status: 200 });
    }

    return new Response("Not found", { status: 404 });
  };

  const fleet = new SpriteFleetManager(cfg, {
    spritesToken: "fake-fly-control-token-in-memory",
    fetchImpl: mockFetch,
  });

  assert.equal(fleet.getExecutionMode(), "multi-sprite");
  const wake = await fleet.ensureSprite("quibble-clause");
  assert.equal(wake.executionMode, "multi-sprite");
  assert.equal(wake.spriteId, "spr_1");

  const execRes = await fleet.execInSprite("quibble-clause", "echo", ["verified"]);
  assert.equal(execRes.stdout, "verified\n");
  assert.equal(execRes.exitCode, 0);

  const cp = await fleet.createCheckpoint("quibble-clause", "snap");
  assert.equal(cp.checkpointId, "v7");

  const restored = await fleet.restoreCheckpoint("quibble-clause", cp.checkpointId);
  assert.equal(restored.checkpointId, "v7");

  assert.deepEqual(
    calls.map((c) => `${c.method} ${new URL(c.url).pathname}`),
    [
      "PUT /v1/sprites/quibble-clause",
      "POST /v1/sprites/quibble-clause/exec",
      "POST /v1/sprites/quibble-clause/checkpoint",
      "POST /v1/sprites/quibble-clause/checkpoints/v7/restore",
    ],
  );
});
