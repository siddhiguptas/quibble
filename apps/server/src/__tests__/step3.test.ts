import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { QuibbleSSEEvent } from "@quibble/shared";
import { ChainEngine } from "../application/chainEngine.js";
import { RunEventBus } from "../application/runEventBus.js";
import {
  loadQuibbleConfig,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import { GatewayClient } from "../infrastructure/gateway/GatewayClient.js";
import { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";
import { createQuibbleServer } from "../interfaces/http/server.js";

function makeFullyConfiguredTestConfig(base: Readonly<QuibbleConfig>): QuibbleConfig {
  const cloned = structuredClone(base) as QuibbleConfig;
  cloned.connectors.groq.connectionId = "conn_groq_live";
  cloned.connectors.ollama.connectionId = "conn_ollama_live";
  cloned.connectors.openrouter.connectionId = "conn_openrouter_live";
  cloned.connectors.pinecone.connectionId = "conn_pinecone_live";
  cloned.connectors.github.connectionId = "conn_github_live";
  cloned.connectors.slack_bot.connectionId = "conn_slack_bot_live";
  cloned.connectors.slack_bot.channelId = "C0CM7FB3Y8P";
  cloned.connectors.slack_bot.enabled = true;
  cloned.connectors.slack.connectionId = "conn_slack_user_live";
  cloned.connectors.slack.channelId = "C0CM7FB3Y8P";
  cloned.connectors.slack.enabled = true;
  cloned.connectors.agentmail.connectionId = "conn_agentmail_live";
  return cloned;
}

function makeUnconfiguredTestConfig(base: Readonly<QuibbleConfig>): QuibbleConfig {
  const cloned = structuredClone(base) as QuibbleConfig;
  cloned.connectors.groq.connectionId = "conn_groq_unconfigured";
  cloned.connectors.ollama.connectionId = "conn_ollama_unconfigured";
  cloned.connectors.openrouter.connectionId = "conn_openrouter_unconfigured";
  cloned.connectors.pinecone.connectionId = "conn_pinecone_unconfigured";
  cloned.connectors.github.connectionId = "conn_github_unconfigured";
  cloned.connectors.slack_bot.connectionId = "conn_slack_bot_unconfigured";
  cloned.connectors.slack_bot.enabled = false;
  cloned.connectors.slack.connectionId = "conn_slack_unconfigured";
  cloned.connectors.slack.enabled = false;
  cloned.connectors.agentmail.connectionId = "conn_agentmail_unconfigured";
  return cloned;
}

function createFullChainMockFetch(state: {
  issueState: "open" | "closed";
  authHeadersSeen: Array<string | null>;
  gatewayCalls: Array<{ method: string; url: string }>;
}): typeof fetch {
  return async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const method = init?.method ?? "GET";
    state.gatewayCalls.push({ method, url });
    const headers = new Headers(init?.headers);
    state.authHeadersSeen.push(headers.get("authorization"));

    if (url.includes("/agentmail/")) {
      if (method === "GET" && url.includes("/messages")) {
        return new Response(
          JSON.stringify({
            messages: [{ message_id: "am_intake_1", subject: "Center a div" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "POST" && url.includes("/messages/send")) {
        return new Response(JSON.stringify({ message_id: "am_sent_99" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
    }

    if (url.includes("/conn_pinecone_live/")) {
      if (url.includes("/documents/search")) {
        return new Response(
          JSON.stringify({
            matches: [{ _id: "prev_1", _score: 0.72, chunk_text: "Prior grudge" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes("/documents/upsert")) {
        return new Response(JSON.stringify({ upserted_count: 1 }), {
          status: 202,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/describe_index_stats")) {
        return new Response(
          JSON.stringify({
            namespaces: { quibble: { vectorCount: 2 } },
            totalVectorCount: 2,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
    }

    if (url.includes("/github/")) {
      if (method === "POST" && url.endsWith("/issues")) {
        state.issueState = "open";
        return new Response(
          JSON.stringify({
            number: 42,
            html_url: "https://github.com/quibble-committee/quibble-public-ledger/issues/42",
            state: "open",
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "POST" && url.endsWith("/issues/42/comments")) {
        return new Response(
          JSON.stringify({
            id: 500,
            html_url: "https://github.com/quibble-committee/quibble-public-ledger/issues/42#issuecomment-500",
            body: "Notarized 1-Page Committee Memo",
          }),
          {
            status: 201,
            headers: { "content-type": "application/json" },
          },
        );
      }
      if (method === "POST" && url.endsWith("/gists")) {
        return new Response(
          JSON.stringify({
            id: "gist_quibble_77",
            html_url: "https://gist.github.com/quibble-committee/gist_quibble_77",
            files: {
              "quibble-memo-run_chain_1.md": {
                filename: "quibble-memo-run_chain_1.md",
                size: 120,
              },
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "GET" && url.includes("/gists/gist_quibble_77")) {
        return new Response(
          JSON.stringify({
            id: "gist_quibble_77",
            html_url: "https://gist.github.com/quibble-committee/gist_quibble_77",
            files: {
              "quibble-memo-run_chain_1.md": {
                filename: "quibble-memo-run_chain_1.md",
                size: 120,
                content: "# Notarized Memo",
              },
              "quibble-memo.md": {
                filename: "quibble-memo.md",
                size: 120,
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "PATCH" && url.endsWith("/issues/42")) {
        state.issueState = "closed";
        return new Response(
          JSON.stringify({
            number: 42,
            html_url: "https://github.com/quibble-committee/quibble-public-ledger/issues/42",
            state: "closed",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "GET" && url.endsWith("/issues/42")) {
        return new Response(
          JSON.stringify({
            number: 42,
            html_url: "https://github.com/quibble-committee/quibble-public-ledger/issues/42",
            state: state.issueState,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
    }

    if (url.includes("/slack_bot/") || url.includes("/slack/")) {
      if (url.includes("/conversations.list")) {
        return new Response(
          JSON.stringify({
            ok: true,
            channels: [{ id: "C0CM7FB3Y8P", name: "quibble-committee", is_general: false, is_member: true }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "POST" && url.endsWith("/chat.postMessage")) {
        return new Response(
          JSON.stringify({ ok: true, ts: "1700000000.000100", channel: "C0CM7FB3Y8P" }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "GET" && url.includes("/conversations.history")) {
        return new Response(
          JSON.stringify({
            ok: true,
            messages: [
              {
                ts: "1700000000.000100",
                text: "[quibble run_chain_1] Executive Decree: Use display: grid; place-items: center;.",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "GET" && url.includes("/auth.test")) {
        return new Response(
          JSON.stringify({ ok: true, user: "siddhigupta811", user_id: "U0CMSHP5Q20", team: "quibble-space" }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
    }

    // LLM calls (Groq primary)
    return new Response(
      JSON.stringify({
        model: "openai/gpt-oss-120b",
        choices: [
          {
            message: {
              content: JSON.stringify({
                stance: "motion",
                message: "Proceeding with grid centering under Bylaw 9.",
                disagreesWithPrior: false,
                impatient: false,
                confidence: 0.05,
                offenseSummary: "Polite prompt.",
                oneLineAnswer: "Use display: grid; place-items: center;.",
                formalMemoMarkdown: "# Formal Memo\n\nCenter via grid.",
                absurdityJustification: "Five microVMs approved grid layout.",
                impatienceDetected: false,
              }),
            },
          },
        ],
        usage: { prompt_tokens: 50, completion_tokens: 20, total_tokens: 70 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
}

test("ChainEngine verifies all 8 sequential Fly Connector hops with write-then-readback and zero auth headers", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-chain-"));
  const store = new SqliteStateStore(path.join(tmpDir, "state.db"));

  try {
    const cfg = makeFullyConfiguredTestConfig(loadQuibbleConfig());
    const mockState = {
      issueState: "open" as "open" | "closed",
      authHeadersSeen: [] as Array<string | null>,
      gatewayCalls: [] as Array<{ method: string; url: string }>,
    };

    const gateway = new GatewayClient(cfg, {
      fetchImpl: createFullChainMockFetch(mockState),
      sleepImpl: async () => undefined,
    });
    const eventBus = new RunEventBus(store);
    const chainEngine = new ChainEngine({
      config: cfg,
      gateway,
      store,
      eventBus,
      artifactsDir: path.join(tmpDir, "artifacts"),
    });

    store.createRun({
      runId: "run_chain_1",
      prompt: "Center a div",
      executionMode: "local-isolated",
      phase: "dispatching_chain",
    });
    store.saveVerdict({
      runId: "run_chain_1",
      oneLineVerdict: "Use display: grid; place-items: center;.",
      formalMemoMarkdown: "# Formal Memo\n\nCenter via CSS Grid.",
      absurdityJustification: "Five microVMs verified symmetry.",
      impatienceDetected: false,
      metrics: {
        promptWordCount: 3,
        debateTurns: 0,
        totalDebateWords: 0,
        linuxVerificationLines: 4,
        hopsVerified: 0,
        totalLatencyMs: 100,
        timeWastedMs: 100,
        tokensBurned: 0,
        derailCount: 0,
        overthinkingMultiplier: 5,
      },
    });

    const receipts = await chainEngine.executeChain({
      runId: "run_chain_1",
      prompt: "Center a div",
      executionMode: "local-isolated",
      verdict: {
        oneLineAnswer: "Use display: grid; place-items: center;.",
        formalMemoMarkdown: "# Formal Memo\n\nCenter via CSS Grid.",
        absurdityJustification: "Five microVMs verified symmetry.",
        impatienceDetected: false,
      },
      turns: [],
      verification: null,
      recipientEmail: "judge@fly.dev",
    });

    assert.equal(receipts.length, 8);
    for (const receipt of receipts) {
      assert.equal(receipt.status, "verified", `Expected verified on hop ${receipt.hopId}: ${receipt.error ?? ""}`);
      assert.equal(receipt.readBackVerified, true);
      assert.ok(receipt.proofHash);
    }
    assert.equal(mockState.issueState, "closed");
    assert.ok(mockState.authHeadersSeen.every((h) => h === null));
    assert.equal(receipts[3]?.externalUrl, "https://github.com/quibble-committee/quibble-public-ledger/issues/42");
    assert.equal(receipts[4]?.externalUrl, "https://gist.github.com/quibble-committee/gist_quibble_77");
    assert.equal(receipts[5]?.hopId, "slack-bot-decree");
    assert.equal(receipts[6]?.hopId, "slack-user-audit");
    assert.ok(receipts[6]?.deadpanNote.includes("Bot decree independently audited by connected human Slack account"));
  } finally {
    store.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("ChainEngine handles GitHub Gist 404 fallback to issue comment and Slack Bot join/user fallback", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-fallbacks-"));
  const store = new SqliteStateStore(path.join(tmpDir, "state.db"));

  try {
    const cfg = makeFullyConfiguredTestConfig(loadQuibbleConfig());
    let joinAttempted = false;
    let botPostCount = 0;

    const mockFetch: typeof fetch = async (input, init) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method ?? "GET";

      if (url.includes("/agentmail/")) {
        if (method === "GET") {
          return new Response(JSON.stringify({ messages: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({ message_id: "am_fb_1" }), { status: 200 });
      }
      if (url.includes("/conn_pinecone_live/")) {
        if (url.includes("/search")) return new Response(JSON.stringify({ matches: [] }), { status: 200 });
        if (url.includes("/upsert")) return new Response(JSON.stringify({ upserted_count: 1 }), { status: 202 });
        return new Response(JSON.stringify({ totalVectorCount: 1, namespaces: { quibble: { vectorCount: 1 } } }), { status: 200 });
      }
      if (url.includes("/github/")) {
        if (method === "POST" && url.endsWith("/issues")) {
          return new Response(JSON.stringify({ number: 7, html_url: "https://github.com/o/r/issues/7", state: "open" }), { status: 201 });
        }
        if (method === "POST" && url.endsWith("/gists")) {
          return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
        }
        if (method === "POST" && url.endsWith("/issues/7/comments")) {
          return new Response(JSON.stringify({ id: 901, html_url: "https://github.com/o/r/issues/7#issuecomment-901", body: "Memo run_fb_1" }), { status: 201 });
        }
        if (method === "GET" && url.endsWith("/issues/comments/901")) {
          return new Response(JSON.stringify({ id: 901, html_url: "https://github.com/o/r/issues/7#issuecomment-901", body: "Notarized Memo run_fb_1" }), { status: 200 });
        }
        if (method === "PATCH" && url.endsWith("/issues/7")) {
          return new Response(JSON.stringify({ number: 7, html_url: "https://github.com/o/r/issues/7", state: "closed" }), { status: 200 });
        }
        if (method === "GET" && url.endsWith("/issues/7")) {
          return new Response(JSON.stringify({ number: 7, html_url: "https://github.com/o/r/issues/7", state: "closed" }), { status: 200 });
        }
      }
      if (url.includes("/slack_bot/")) {
        if (url.endsWith("/chat.postMessage")) {
          botPostCount += 1;
          return new Response(JSON.stringify({ ok: false, error: "not_in_channel" }), { status: 200 });
        }
        if (url.endsWith("/conversations.join")) {
          joinAttempted = true;
          return new Response(JSON.stringify({ ok: false, error: "missing_scope" }), { status: 200 });
        }
      }
      if (url.includes("/slack/")) {
        if (url.endsWith("/chat.postMessage")) {
          return new Response(JSON.stringify({ ok: true, ts: "1700000001.000200", channel: "C0CM7FB3Y8P" }), { status: 200 });
        }
        if (url.includes("/conversations.history")) {
          return new Response(
            JSON.stringify({ ok: true, messages: [{ ts: "1700000001.000200", text: "[quibble run_fb_1] decree" }] }),
            { status: 200 },
          );
        }
        if (url.includes("/auth.test")) {
          return new Response(JSON.stringify({ ok: true, user: "siddhigupta811" }), { status: 200 });
        }
      }
      return new Response(JSON.stringify({}), { status: 404 });
    };

    const gateway = new GatewayClient(cfg, { fetchImpl: mockFetch, sleepImpl: async () => undefined });
    const chainEngine = new ChainEngine({
      config: cfg,
      gateway,
      store,
      eventBus: new RunEventBus(store),
      artifactsDir: path.join(tmpDir, "artifacts"),
    });

    store.createRun({ runId: "run_fb_1", prompt: "Buy coffee", executionMode: "local-isolated", phase: "dispatching_chain" });
    const receipts = await chainEngine.executeChain({
      runId: "run_fb_1",
      prompt: "Buy coffee",
      executionMode: "local-isolated",
      verdict: {
        oneLineAnswer: "Buy coffee.",
        formalMemoMarkdown: "# Memo\nBuy coffee.",
        absurdityJustification: "Committee insisted.",
        impatienceDetected: false,
      },
      turns: [],
      verification: null,
    });

    assert.equal(joinAttempted, true);
    assert.equal(botPostCount, 2);
    assert.equal(receipts[4]?.hopId, "github-notarize-gist");
    assert.equal(receipts[4]?.status, "verified");
    assert.equal(receipts[4]?.externalUrl, "https://github.com/o/r/issues/7#issuecomment-901");
    assert.equal(receipts[5]?.hopId, "slack-bot-decree");
    assert.equal(receipts[5]?.status, "verified");
    assert.equal(receipts[6]?.hopId, "slack-user-audit");
    assert.equal(receipts[6]?.status, "verified");
  } finally {
    store.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("ChainEngine skips unconfigured connectors gracefully and reroutes sabotaged hops via Article 9", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-chaos-"));
  const store = new SqliteStateStore(path.join(tmpDir, "state.db"));

  try {
    const cfg = makeUnconfiguredTestConfig(loadQuibbleConfig());
    const gateway = new GatewayClient(cfg, { sleepImpl: async () => undefined });
    const eventBus = new RunEventBus(store);
    const artifactsDir = path.join(tmpDir, "artifacts");
    const chainEngine = new ChainEngine({
      config: cfg,
      gateway,
      store,
      eventBus,
      artifactsDir,
    });

    // Sabotage Hop 5 (github-notarize-gist) even when GitHub isn't configured locally
    gateway.setHopSabotage("github-notarize-gist", true, "http_503");

    store.createRun({
      runId: "run_chaos_1",
      prompt: "Buy milk",
      executionMode: "local-isolated",
      phase: "dispatching_chain",
    });
    store.saveVerdict({
      runId: "run_chaos_1",
      oneLineVerdict: "Buy milk before inventory drops to zero.",
      formalMemoMarkdown: "# Memo\n\nBuy milk.",
      absurdityJustification: "Diary preservation required.",
      impatienceDetected: false,
      metrics: {
        promptWordCount: 2,
        debateTurns: 0,
        totalDebateWords: 0,
        linuxVerificationLines: 2,
        hopsVerified: 0,
        totalLatencyMs: 50,
        timeWastedMs: 50,
        tokensBurned: 0,
        derailCount: 0,
        overthinkingMultiplier: 4,
      },
    });

    const events: QuibbleSSEEvent[] = [];
    const unsub = eventBus.subscribeRun("run_chaos_1", (e) => events.push(e));

    const receipts = await chainEngine.executeChain({
      runId: "run_chaos_1",
      prompt: "Buy milk",
      executionMode: "local-isolated",
      verdict: {
        oneLineAnswer: "Buy milk before inventory drops to zero.",
        formalMemoMarkdown: "# Memo\n\nBuy milk.",
        absurdityJustification: "Diary preservation required.",
        impatienceDetected: false,
      },
      turns: [],
      verification: null,
    });
    unsub();

    assert.equal(receipts.length, 8);
    assert.equal(receipts[0]?.status, "verified");
    assert.equal(receipts[1]?.status, "verified");
    assert.equal(receipts[2]?.status, "skipped_unconfigured");
    assert.equal(receipts[4]?.status, "rerouted");
    assert.equal(receipts[4]?.reroutedTo, "local-notarized-archive");
    assert.ok(fs.existsSync(path.join(artifactsDir, "run_chaos_1-github-notarize-gist-fallback.json")));
    assert.ok(
      events.some(
        (e) =>
          e.type === "chain:reroute" &&
          e.hopId === "github-notarize-gist" &&
          e.panicMessage.includes("ARTICLE 9 CONTINGENCY"),
      ),
    );
  } finally {
    store.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Fastify HTTP, SSE replay, Fleet, Chaos, and Static SPA routes work end-to-end", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-http-"));
  const cfgPath = path.join(tmpDir, "quibble.config.json");
  const staticDir = path.join(tmpDir, "web-dist");

  const cfg = makeFullyConfiguredTestConfig(loadQuibbleConfig());
  await fsp.writeFile(cfgPath, JSON.stringify(cfg, null, 2), "utf8");
  await fsp.mkdir(staticDir, { recursive: true });
  await fsp.writeFile(
    path.join(staticDir, "index.html"),
    "<!doctype html><html><body>quibble-spa-ok</body></html>",
    "utf8",
  );

  const mockState = {
    issueState: "open" as "open" | "closed",
    authHeadersSeen: [] as Array<string | null>,
    gatewayCalls: [] as Array<{ method: string; url: string }>,
  };

  const container = await createQuibbleServer({
    configPath: cfgPath,
    dbPath: path.join(tmpDir, "state.db"),
    staticDir,
    localSandboxRoot: path.join(tmpDir, "sprites"),
    fetchImpl: createFullChainMockFetch(mockState),
    sleepImpl: async () => undefined,
  });

  try {
    const address = await container.app.listen({ port: 0, host: "127.0.0.1" });

    // Static SPA check
    const spaRes = await fetch(`${address}/`);
    assert.equal(spaRes.status, 200);
    assert.ok((await spaRes.text()).includes("quibble-spa-ok"));

    // Fleet + EnvProof check
    const fleetRes = await fetch(`${address}/api/fleet`);
    assert.equal(fleetRes.status, 200);
    const fleetJson = (await fleetRes.json()) as {
      sprites: unknown[];
      envProof: { secretsFound: number; gatewayMode: boolean };
    };
    assert.ok(fleetJson.sprites.length >= 3);
    assert.equal(fleetJson.envProof.secretsFound, 0);
    assert.equal(fleetJson.envProof.gatewayMode, true);

    // Chaos sabotage toggle check
    const sabotageRes = await fetch(`${address}/api/chaos/sabotage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hopId: "slack-bot-decree", enabled: true }),
    });
    assert.equal(sabotageRes.status, 200);
    const chaosGet = await fetch(`${address}/api/chaos`);
    const chaosJson = (await chaosGet.json()) as { activeCount: number };
    assert.equal(chaosJson.activeCount, 1);

    // Create run + poll completion + test SSE replay on reconnect
    const createRes = await fetch(`${address}/api/runs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Center a div" }),
    });
    assert.equal(createRes.status, 202);
    const created = (await createRes.json()) as { runId: string; streamUrl: string };

    // Wait for async run completion (with bounded deadline)
    let phase = "convening";
    for (let i = 0; i < 60; i++) {
      const snapRes = await fetch(`${address}/api/runs/${created.runId}`);
      const snap = (await snapRes.json()) as { phase: string };
      phase = snap.phase;
      if (phase === "completed" || phase === "failed") {
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(phase, "completed");

    // Verify GET /api/runs grouping
    const listRes = await fetch(`${address}/api/runs`);
    const listJson = (await listRes.json()) as {
      today: Array<{ runId: string }>;
      runs: Array<{ runId: string }>;
    };
    assert.ok(listJson.today.some((r) => r.runId === created.runId));

    // Verify GET /api/runs/:id has 8 hop receipts including rerouted slack-bot-decree
    const detailRes = await fetch(`${address}/api/runs/${created.runId}`);
    const detail = (await detailRes.json()) as {
      hops: Array<{ hopId: string; status: string }>;
    };
    assert.equal(detail.hops.length, 8);
    assert.equal(
      detail.hops.find((h) => h.hopId === "slack-bot-decree")?.status,
      "rerouted",
    );

    // Verify GET /api/runs/:id/proofs runs live Gateway read-back probes with zero keys
    const proofsRes = await fetch(`${address}/api/runs/${created.runId}/proofs`);
    assert.equal(proofsRes.status, 200);
    const proofsJson = (await proofsRes.json()) as {
      authMode: string;
      github: { ok: boolean; issueNumber: number | null };
      pinecone: { ok: boolean };
      agentmail: { ok: boolean };
      slack: { ok: boolean };
    };
    assert.equal(proofsJson.authMode, "fly_gateway_zero_secrets");
    assert.equal(proofsJson.github.ok, true);
    assert.equal(proofsJson.github.issueNumber, 42);
    assert.equal(proofsJson.pinecone.ok, true);
    assert.equal(proofsJson.agentmail.ok, true);

    // Verify SSE stream replays persisted events on connect
    const sseAbort = new AbortController();
    const sseRes = await fetch(`${address}${created.streamUrl}`, {
      signal: sseAbort.signal,
    });
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body?.getReader();
    assert.ok(reader);
    const decoder = new TextDecoder();
    let sseBuffer = "";
    for (let i = 0; i < 15; i++) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      sseBuffer += decoder.decode(value, { stream: true });
      if (sseBuffer.includes("event: run:complete")) {
        break;
      }
    }
    sseAbort.abort();
    assert.ok(sseBuffer.includes("event: run:state"));
    assert.ok(sseBuffer.includes("event: chain:hop_receipt"));
    assert.ok(sseBuffer.includes("event: chain:reroute"));
    assert.ok(sseBuffer.includes("event: run:complete"));
  } finally {
    await container.app.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Hostage unlock after mid-run lock executes all 8 deferred connector hops", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-unlock-chain-"));
  const cfgPath = path.join(tmpDir, "quibble.config.json");
  const cfg = makeFullyConfiguredTestConfig(loadQuibbleConfig());
  await fsp.writeFile(cfgPath, JSON.stringify(cfg, null, 2), "utf8");

  const mockState = {
    issueState: "open" as "open" | "closed",
    authHeadersSeen: [] as Array<string | null>,
    gatewayCalls: [] as Array<{ method: string; url: string }>,
  };
  const baseFetch = createFullChainMockFetch(mockState);
  const fetchImpl: typeof fetch = async (input, init) => {
    const bodyText = typeof init?.body === "string" ? init.body : "";
    if (bodyText.includes("Submitted Apology:")) {
      return new Response(
        JSON.stringify({
          model: "openai/gpt-oss-120b",
          choices: [
            {
              message: {
                content: JSON.stringify({
                  score: 85,
                  verdict: "accepted",
                  critique: "Sincere contrition entered into the committee ledger.",
                }),
              },
            },
          ],
          usage: { prompt_tokens: 40, completion_tokens: 18, total_tokens: 58 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return baseFetch(input, init);
  };

  const container = await createQuibbleServer({
    configPath: cfgPath,
    dbPath: path.join(tmpDir, "state.db"),
    localSandboxRoot: path.join(tmpDir, "sprites"),
    fetchImpl,
    sleepImpl: async () => undefined,
  });

  try {
    const address = await container.app.listen({ port: 0, host: "127.0.0.1" });

    const createRes = await fetch(`${address}/api/runs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prompt: "greet me",
        simulateImpatience: true,
      }),
    });
    assert.equal(createRes.status, 202);
    const created = (await createRes.json()) as { runId: string; streamUrl: string };

    let phase = "convening";
    for (let i = 0; i < 60; i++) {
      const snapRes = await fetch(`${address}/api/runs/${created.runId}`);
      const snap = (await snapRes.json()) as { phase: string };
      phase = snap.phase;
      if (phase === "hostage_locked" || phase === "failed") {
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(phase, "hostage_locked");

    const lockedRes = await fetch(`${address}/api/runs/${created.runId}`);
    const lockedDetail = (await lockedRes.json()) as {
      oneLineVerdict: string | null;
      hops: Array<{ hopId: string; status: string }>;
    };
    assert.equal(lockedDetail.oneLineVerdict, null);
    assert.equal(lockedDetail.hops.length, 0);

    const apologizeRes = await fetch(`${address}/api/runs/${created.runId}/apologize`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        apologyText:
          "I am sincerely sorry for rushing the committee and appreciate your careful deliberation.",
      }),
    });
    assert.equal(apologizeRes.status, 200);
    const apologizeJson = (await apologizeRes.json()) as {
      judgment: { verdict: string; score: number };
      hostage: { status: string };
      decryptedVerdict: string | null;
    };
    assert.equal(apologizeJson.judgment.verdict, "accepted");
    assert.ok(apologizeJson.judgment.score >= 70);
    assert.equal(apologizeJson.hostage.status, "decrypted");
    assert.ok(apologizeJson.decryptedVerdict);

    const unlockedRes = await fetch(`${address}/api/runs/${created.runId}`);
    assert.equal(unlockedRes.status, 200);
    const unlockedDetail = (await unlockedRes.json()) as {
      phase: string;
      oneLineVerdict: string | null;
      formalMemoMarkdown: string | null;
      hostage: { status: string };
      metrics: { hopsVerified: number } | null;
      hops: Array<{ hopId: string; status: string }>;
    };
    assert.equal(unlockedDetail.phase, "completed");
    assert.equal(unlockedDetail.hostage.status, "decrypted");
    assert.ok(unlockedDetail.oneLineVerdict);
    assert.ok(unlockedDetail.formalMemoMarkdown);
    assert.equal(unlockedDetail.hops.length, 8);
    assert.equal(unlockedDetail.metrics?.hopsVerified, 8);
  } finally {
    await container.app.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});
