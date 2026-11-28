import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { QuibbleSSEEvent } from "@quibble/shared";
import { RunCommitteeUseCase } from "../application/committeeEngine.js";
import { HandleHostageUseCase } from "../application/hostageUseCase.js";
import { RunEventBus } from "../application/runEventBus.js";
import {
  combineImpatienceSignals,
  detectImpatienceHeuristic,
} from "../domain/impatience.js";
import {
  canTransitionPhase,
  InvalidPhaseTransitionError,
  transitionPhase,
} from "../domain/runStateMachine.js";
import {
  loadQuibbleConfig,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import { AgentMailClient } from "../infrastructure/connectors/AgentMailClient.js";
import { PineconeMemoryClient } from "../infrastructure/connectors/PineconeMemoryClient.js";
import { GatewayClient } from "../infrastructure/gateway/GatewayClient.js";
import { LLMRouter } from "../infrastructure/llm/LLMRouter.js";
import { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";
import { SpriteFleetManager } from "../infrastructure/sprites/SpriteFleetManager.js";
import {
  HostageVault,
  HostageVaultError,
} from "../infrastructure/vault/hostageVault.js";

function makeStep2Config(base: Readonly<QuibbleConfig>): QuibbleConfig {
  const cloned = structuredClone(base) as QuibbleConfig;
  cloned.connectors.groq.connectionId = "conn_groq_step2";
  cloned.connectors.openrouter.connectionId = "conn_openrouter_step2";
  cloned.connectors.pinecone.connectionId = "conn_pinecone_step2";
  cloned.connectors.agentmail.connectionId = "conn_agentmail_step2";
  return cloned;
}

function createCommitteeMockFetch(options?: {
  readonly emailPayloads?: Array<{ url: string; body: string }>;
  readonly pineconeUpserts?: Array<unknown>;
}): typeof fetch {
  let turnCounter = 0;

  return async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const rawBody = typeof init?.body === "string" ? init.body : "{}";

    if (url.includes("/pinecone/") || url.includes("conn_pinecone_step2")) {
      if (url.includes("/documents/search") || url.endsWith("/query")) {
        return new Response(JSON.stringify({ matches: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      options?.pineconeUpserts?.push(JSON.parse(rawBody));
      return new Response(JSON.stringify({ upserted_count: 1 }), {
        status: 202,
        headers: { "content-type": "application/json" },
      });
    }

    if (url.includes("/agentmail/")) {
      if (url.includes("/messages/send")) {
        options?.emailPayloads?.push({ url, body: rawBody });
        return new Response(JSON.stringify({ message_id: "am_msg_001" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ messages: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    // LLM calls (Groq primary)
    const parsed = JSON.parse(rawBody) as {
      messages?: Array<{ role: string; content: string }>;
    };
    const systemContent = parsed.messages?.[0]?.content ?? "";
    const userContent = parsed.messages?.[1]?.content ?? "";

    let contentJson: unknown;
    if (systemContent.includes("ImpatienceClassification")) {
      const impatient = /hurry|too slow|skip|forever/i.test(userContent);
      contentJson = {
        impatient,
        confidence: impatient ? 0.92 : 0.08,
        offenseSummary: impatient
          ? "Detected disrespectful rush directive."
          : "Petitioner maintained acceptable decorum.",
      };
    } else if (systemContent.includes("ApologyJudgment")) {
      const sincere =
        userContent.toLowerCase().includes("emotional labor") ||
        userContent.toLowerCase().includes("sincere") ||
        userContent.toLowerCase().includes("five");
      contentJson = sincere
        ? {
            score: 88,
            verdict: "accepted",
            critique:
              "Adequate contrition. The committee reluctantly accepts your tribute.",
          }
        : {
            score: 18,
            verdict: "rejected",
            critique:
              "A single 'sorry' scores 18/100. Acknowledge the emotional labor of five Linux VMs.",
          };
    } else if (systemContent.includes("CommitteeVerdict")) {
      const impatientFlag = userContent.includes("Impatience Detected: true");
      contentJson = {
        oneLineAnswer: "2 + 2 equals 4 under Peano arithmetic.",
        formalMemoMarkdown: "# Formal Memorandum\n\nConfirmed via Peano successor loop.",
        absurdityJustification:
          "Five microVMs deliberated for three rounds to certify elementary addition.",
        impatienceDetected: impatientFlag,
      };
    } else {
      turnCounter += 1;
      const isClause = systemContent.includes("Counsel Clause");
      const isDread = systemContent.includes("Philosopher Dread");
      contentJson = {
        stance: isClause ? "objection" : isDread ? "dissent" : "motion",
        message: `Procedural argument #${turnCounter} filed under Bylaw 404.${turnCounter}.`,
        disagreesWithPrior: isClause || isDread,
        imaginaryCitation: "Bylaw 404.9(c)",
      };
    }

    return new Response(
      JSON.stringify({
        model: "openai/gpt-oss-120b",
        choices: [{ message: { content: JSON.stringify(contentJson) } }],
        usage: { prompt_tokens: 90, completion_tokens: 28, total_tokens: 118 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
}

test("HostageVault encrypts with AES-256-GCM, unlinks plaintext, detects tampering, and decrypts cleanly", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-vault-"));
  try {
    const vault = new HostageVault(tmpDir);
    const lock = await vault.writeAndLockVerdict("run_vault_1", "SECRET_ANSWER_42");

    assert.equal(await vault.hasPlaintextFile("run_vault_1"), false);
    assert.equal(await vault.hasLockedFile("run_vault_1"), true);
    assert.equal(vault.hasInMemoryKey("run_vault_1"), true);

    // Confirm ciphertext does not leak plaintext on disk
    const lockedDiskText = await fsp.readFile(lock.lockedFilePath, "utf8");
    assert.equal(lockedDiskText.includes("SECRET_ANSWER_42"), false);

    // Tamper check
    const parsedEnvelope = JSON.parse(lockedDiskText) as {
      version: number;
      algorithm: string;
      runId: string;
      ivHex: string;
      authTagHex: string;
      ciphertextBase64: string;
      lockedAt: string;
    };
    const origCipher = Buffer.from(parsedEnvelope.ciphertextBase64, "base64");
    origCipher[0] = (origCipher[0] ?? 0) ^ 0xff;
    const tamperedPath = `${lock.lockedFilePath}`;
    await fsp.writeFile(
      tamperedPath,
      JSON.stringify({ ...parsedEnvelope, ciphertextBase64: origCipher.toString("base64") }),
      "utf8",
    );

    await assert.rejects(
      () => vault.unlockAndDecryptVerdict("run_vault_1"),
      (err: unknown) => err instanceof HostageVaultError && err.code === "VAULT_TAMPERED",
    );

    // Restore untampered envelope and verify decryption + cleanup
    await fsp.writeFile(tamperedPath, lockedDiskText, "utf8");
    const decrypted = await vault.unlockAndDecryptVerdict("run_vault_1");
    assert.equal(decrypted, "SECRET_ANSWER_42");
    assert.equal(await vault.hasLockedFile("run_vault_1"), false);
    assert.equal(vault.hasInMemoryKey("run_vault_1"), false);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Impatience detection and committee state machine enforce valid guards", () => {
  const polite = detectImpatienceHeuristic("What is 2+2?");
  assert.equal(polite.detected, false);

  const rushed = detectImpatienceHeuristic("Center a div, hurry up and just answer!");
  assert.equal(rushed.detected, true);
  assert.ok(rushed.matchedTriggers.includes("hurry_up"));
  assert.ok(rushed.matchedTriggers.includes("just_answer"));

  const combinedLlmOnly = combineImpatienceSignals(polite, {
    impatient: true,
    confidence: 0.85,
    offenseSummary: "Subtle contempt for deliberation cadence.",
  });
  assert.equal(combinedLlmOnly.detected, true);

  assert.equal(canTransitionPhase("convening", "debating"), true);
  assert.equal(transitionPhase("debating", "hostage_locked"), "hostage_locked");
  assert.equal(transitionPhase("hostage_locked", "restored"), "restored");
  assert.throws(
    () => transitionPhase("restored", "completed"),
    (err: unknown) => err instanceof InvalidPhaseTransitionError,
  );
});

test("RunCommitteeUseCase executes multi-persona deliberation, zero-secret audit, Python verification, and verdict", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-engine-"));
  const store = new SqliteStateStore(path.join(tmpDir, "state.db"));

  try {
    const cfg = makeStep2Config(loadQuibbleConfig());
    const gateway = new GatewayClient(cfg, { fetchImpl: createCommitteeMockFetch() });
    const llmRouter = new LLMRouter(cfg, gateway);
    const fleet = new SpriteFleetManager(cfg, {
      spritesToken: null,
      localSandboxRoot: path.join(tmpDir, "sprites"),
      gatewayClient: gateway,
    });
    const vault = new HostageVault(path.join(tmpDir, "vault"));
    const pinecone = new PineconeMemoryClient(cfg, gateway, store);
    const agentMail = new AgentMailClient(cfg, gateway);
    const eventBus = new RunEventBus(store);
    const memosDir = path.join(tmpDir, "memos");
    const artifactsDir = path.join(tmpDir, "artifacts");

    const hostageUseCase = new HandleHostageUseCase({
      config: cfg,
      store,
      vault,
      fleet,
      llmRouter,
      pinecone,
      agentMail,
      eventBus,
      memosDir,
      artifactsDir,
    });

    const committee = new RunCommitteeUseCase({
      config: cfg,
      store,
      fleet,
      llmRouter,
      pinecone,
      hostageUseCase,
      eventBus,
      memosDir,
      artifactsDir,
    });

    const emitted: QuibbleSSEEvent[] = [];
    const unsubscribe = eventBus.subscribeAll((evt) => emitted.push(evt));

    const result = await committee.execute({
      runId: "run_peaceful_1",
      prompt: "What is 2+2?",
      randomFn: () => 0.1,
    });
    unsubscribe();
    hostageUseCase.dispose();

    assert.equal(result.phase, "completed");
    assert.equal(result.hostageLocked, false);
    assert.equal(result.verdict?.oneLineAnswer, "2 + 2 equals 4 under Peano arithmetic.");
    assert.ok(result.envProof);
    assert.equal(result.envProof.secretsDetectedCount, 0);
    assert.ok(result.verification);
    assert.equal(result.verification.exitCode, 0);
    assert.ok(result.verification.stdout.includes("VERIFIED_CHECKS=1"));
    assert.ok(result.metrics.derailCount >= 1);
    assert.ok(result.metrics.tokensBurned > 0);
    assert.ok(fs.existsSync(path.join(memosDir, "run_peaceful_1.md")));
    assert.ok(fs.existsSync(path.join(artifactsDir, "run_peaceful_1.md")));
    assert.ok(emitted.some((e) => e.type === "security:env_proof"));
    assert.ok(emitted.some((e) => e.type === "os:proof_artifact"));
    assert.ok(emitted.some((e) => e.type === "run:complete"));
  } finally {
    store.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});

test("Hostage Mode locks verdict on impatience, rejects weak apologies, decrypts on >=70, and restores checkpoint on refuse", async () => {
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "quibble-hostage-"));
  const store = new SqliteStateStore(path.join(tmpDir, "state.db"));

  try {
    const cfg = makeStep2Config(loadQuibbleConfig());
    const emailPayloads: Array<{ url: string; body: string }> = [];
    const gateway = new GatewayClient(cfg, {
      fetchImpl: createCommitteeMockFetch({ emailPayloads }),
    });
    const llmRouter = new LLMRouter(cfg, gateway);
    const fleet = new SpriteFleetManager(cfg, {
      spritesToken: null,
      localSandboxRoot: path.join(tmpDir, "sprites"),
      gatewayClient: gateway,
    });
    const vault = new HostageVault(path.join(tmpDir, "vault"));
    const pinecone = new PineconeMemoryClient(cfg, gateway, store);
    const agentMail = new AgentMailClient(cfg, gateway);
    const eventBus = new RunEventBus(store);
    const memosDir = path.join(tmpDir, "memos");
    const artifactsDir = path.join(tmpDir, "artifacts");

    const hostageUseCase = new HandleHostageUseCase({
      config: cfg,
      store,
      vault,
      fleet,
      llmRouter,
      pinecone,
      agentMail,
      eventBus,
      memosDir,
      artifactsDir,
      mailPollIntervalMs: 60_000,
    });

    const committee = new RunCommitteeUseCase({
      config: cfg,
      store,
      fleet,
      llmRouter,
      pinecone,
      hostageUseCase,
      eventBus,
      memosDir,
      artifactsDir,
    });

    // Run 1: impatient prompt triggers lock, rejects "sorry", then unlocks on sincere apology
    const lockedRun = await committee.execute({
      runId: "run_impatient_1",
      prompt: "What is 2+2? Hurry up!",
      recipientEmail: "judge@fly.dev",
    });

    assert.equal(lockedRun.phase, "hostage_locked");
    assert.equal(lockedRun.hostageLocked, true);
    assert.equal(await vault.hasPlaintextFile("run_impatient_1"), false);
    assert.equal(await vault.hasLockedFile("run_impatient_1"), true);
    assert.equal(emailPayloads.length, 1);

    const hiddenSummary = store.getRunSummary("run_impatient_1", [], []);
    assert.equal(hiddenSummary?.oneLineVerdict, null);
    assert.ok(hiddenSummary?.hostage.checkpointId);

    const rejected = await hostageUseCase.submitApology("run_impatient_1", "sorry");
    assert.equal(rejected.judgment.verdict, "rejected");
    assert.ok(rejected.judgment.score < 70);
    assert.equal(rejected.decryptedVerdict, null);
    assert.equal(await vault.hasLockedFile("run_impatient_1"), true);

    const accepted = await hostageUseCase.submitApology(
      "run_impatient_1",
      "I am genuinely sorry for rushing everyone and I appreciate your careful work.",
    );
    assert.equal(accepted.judgment.verdict, "accepted");
    assert.ok(accepted.judgment.score >= 70);
    assert.equal(accepted.decryptedVerdict, "2 + 2 equals 4 under Peano arithmetic.");
    assert.equal(await vault.hasLockedFile("run_impatient_1"), false);

    // Run 2: Refuse to apologize triggers real Checkpoint Restore, redacts verdict, and logs permanent grudge
    const coreWorkspace = fleet.getLocalWorkspaceDir(cfg.app.primarySpriteName);
    await fsp.mkdir(coreWorkspace, { recursive: true });
    const sentinelFile = path.join(coreWorkspace, "baseline.txt");
    await fsp.writeFile(sentinelFile, "CLEAN_STATE", "utf8");

    const lockedRun2 = await committee.execute({
      runId: "run_refuse_2",
      prompt: "What is 2+2? Just answer right now!",
    });
    assert.equal(lockedRun2.phase, "hostage_locked");

    // Simulate file created/modified during run on core sprite
    await fsp.writeFile(sentinelFile, "DIRTY_POST_RUN", "utf8");
    await fsp.writeFile(path.join(coreWorkspace, "ephemeral.txt"), "SHOULD_VANISH", "utf8");

    const refused = await hostageUseCase.refuseToApologize("run_refuse_2");
    assert.equal(refused.hostage.status, "checkpoint_restored");
    assert.equal(await fsp.readFile(sentinelFile, "utf8"), "CLEAN_STATE");
    assert.equal(fs.existsSync(path.join(coreWorkspace, "ephemeral.txt")), false);
    assert.equal(await vault.hasLockedFile("run_refuse_2"), false);

    const restoredSummary = store.getRunSummary("run_refuse_2", [], []);
    assert.equal(restoredSummary?.phase, "restored");
    assert.equal(restoredSummary?.oneLineVerdict, null);
    assert.equal(restoredSummary?.formalMemoMarkdown, null);
    assert.equal(restoredSummary?.absurdityJustification, null);

    const grudges = store.queryPrecedentGrudges("2+2");
    assert.ok(grudges.some((g) => g.outcome === "Refused to apologize"));
    hostageUseCase.dispose();
  } finally {
    store.close();
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
});
