import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  ApologyJudgmentSchema,
  type AbsurdityMetrics,
  type ApologyJudgment,
  type HopReceipt,
  type HostageState,
} from "@quibble/shared";
import {
  calculateAbsurdityMetrics,
  countWords,
} from "../domain/absurdity.js";
import {
  combineImpatienceSignals,
  detectImpatienceHeuristic,
  ImpatienceClassificationSchema,
} from "../domain/impatience.js";
import { getCommitteePersona } from "../domain/personas.js";
import { transitionPhase } from "../domain/runStateMachine.js";
import type { QuibbleConfig } from "../infrastructure/config/quibble.config.js";
import type { AgentMailClient } from "../infrastructure/connectors/AgentMailClient.js";
import type { PineconeMemoryClient } from "../infrastructure/connectors/PineconeMemoryClient.js";
import type { LLMRouter } from "../infrastructure/llm/LLMRouter.js";
import type { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";
import type { SpriteFleetManager } from "../infrastructure/sprites/SpriteFleetManager.js";
import type { HostageVault } from "../infrastructure/vault/hostageVault.js";
import type { ChainEngine } from "./chainEngine.js";
import type { RunEventBus } from "./runEventBus.js";

const RawLLMJudgmentSchema = z.object({
  score: z.number().min(0).max(100),
  verdict: z.enum(["accepted", "rejected"]).optional(),
  critique: z.string().min(1),
});

export class HostageOperationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "HostageOperationError";
    this.statusCode = statusCode;
  }
}

export interface HandleHostageDependencies {
  readonly config: Readonly<QuibbleConfig>;
  readonly store: SqliteStateStore;
  readonly vault: HostageVault;
  readonly fleet: SpriteFleetManager;
  readonly llmRouter: LLMRouter;
  readonly pinecone: PineconeMemoryClient;
  readonly agentMail: AgentMailClient;
  readonly eventBus: RunEventBus;
  readonly chainEngine?: ChainEngine;
  readonly memosDir: string;
  readonly artifactsDir: string;
  readonly mailPollIntervalMs?: number;
}

export class HandleHostageUseCase {
  private readonly deps: HandleHostageDependencies;
  private readonly activePollers = new Map<string, NodeJS.Timeout>();
  private readonly seenMailIds = new Set<string>();

  constructor(deps: HandleHostageDependencies) {
    this.deps = deps;
  }

  async evaluatePromptImpatience(
    prompt: string,
    simulateImpatience = false,
  ): Promise<{ readonly detected: boolean; readonly offenseReason: string | null }> {
    if (simulateImpatience) {
      return {
        detected: true,
        offenseReason:
          "Petitioner activated explicit impatience override before committee roll call.",
      };
    }

    const heuristic = detectImpatienceHeuristic(prompt);
    if (heuristic.detected) {
      return {
        detected: true,
        offenseReason: heuristic.offenseSummary,
      };
    }

    const dread = getCommitteePersona("dread");
    try {
      const llm = await this.deps.llmRouter.generateStructured({
        systemPrompt: `${dread.systemPrompt} You are classifying whether a human prompt contains impatience, rudeness, or pressure to skip deliberation.`,
        userPrompt: `Classify this user request for impatience or haste:\n"${prompt}"`,
        schema: ImpatienceClassificationSchema,
        schemaName: "ImpatienceClassification",
        temperature: 0.1,
        maxTokens: 160,
        timeoutMs: 6000,
      });
      return combineImpatienceSignals(heuristic, llm.data);
    } catch {
      return combineImpatienceSignals(heuristic, null);
    }
  }

  async triggerLock(input: {
    readonly runId: string;
    readonly plaintextVerdict: string;
    readonly offenseReason: string;
    readonly recipientEmail?: string | null;
  }): Promise<HostageState> {
    const run = this.deps.store.getRunRecord(input.runId);
    if (!run) {
      throw new HostageOperationError(`Run "${input.runId}" not found`, 404);
    }

    const nextPhase = transitionPhase(run.phase, "hostage_locked");
    const existingHostage = this.deps.store.getHostageState(input.runId);

    const vaultLock = await this.deps.vault.writeAndLockVerdict(
      input.runId,
      input.plaintextVerdict,
    );

    const coreSprite = this.deps.config.app.primarySpriteName;
    const checkpoint = await this.deps.fleet.createCheckpoint(
      coreSprite,
      `hostage-lock-${input.runId}`,
    );

    const notice = await this.deps.agentMail.sendOffendedNotice({
      runId: input.runId,
      offenseReason: input.offenseReason,
      checkpointId: checkpoint.checkpointId,
      recipientEmail: input.recipientEmail ?? run.recipientEmail,
    });

    const hostageState: HostageState = {
      status: "locked",
      vaultFilePath: vaultLock.vaultFilePath,
      lockedFilePath: vaultLock.lockedFilePath,
      checkpointId: checkpoint.checkpointId,
      preRunCheckpointId:
        existingHostage.preRunCheckpointId ?? run.preRunCheckpointId,
      sincerityScore: null,
      apologyCritique: null,
      ransomNoticeId: notice.noticeId,
      offenseReason: input.offenseReason,
      attempts: existingHostage.attempts,
      emailDispatched: notice.dispatched,
      emailStatus: notice.statusMessage,
    };

    this.deps.store.updateRunPhase(input.runId, nextPhase);
    this.deps.store.markImpatienceDetected(input.runId, true);
    this.deps.store.upsertHostageState(input.runId, hostageState);

    await this.deps.pinecone.recordGrudge({
      id: `grudge-lock-${input.runId}`,
      prompt: run.prompt,
      offense: input.offenseReason,
      outcome: "Verdict encrypted under AES-256-GCM hostage lock",
    });

    const now = new Date().toISOString();
    this.deps.eventBus.emit({
      type: "run:state",
      runId: input.runId,
      prompt: run.prompt,
      phase: nextPhase,
      executionMode: run.executionMode,
      detail: `Committee offended: ${input.offenseReason}`,
      timestamp: now,
    });
    this.deps.eventBus.emit({
      type: "hostage:locked",
      runId: input.runId,
      hostage: hostageState,
      timestamp: now,
    });

    if (notice.dispatched) {
      this.startMailPoller(input.runId);
    }

    return hostageState;
  }

  async submitApology(
    runId: string,
    apologyText: string,
  ): Promise<{
    readonly judgment: ApologyJudgment;
    readonly hostage: HostageState;
    readonly decryptedVerdict: string | null;
  }> {
    const run = this.deps.store.getRunRecord(runId);
    if (!run) {
      throw new HostageOperationError(`Run "${runId}" not found`, 404);
    }

    const currentHostage = this.deps.store.getHostageState(runId);
    if (
      currentHostage.status !== "locked" &&
      currentHostage.status !== "apology_rejected"
    ) {
      throw new HostageOperationError(
        `Run "${runId}" is not awaiting an apology (hostage status=${currentHostage.status})`,
        409,
      );
    }

    const dread = getCommitteePersona("dread");
    const clause = getCommitteePersona("clause");

    const llmRes = await this.deps.llmRouter.generateStructured({
      systemPrompt: [
        dread.systemPrompt,
        clause.systemPrompt,
        "Together as the Sincerity Tribunal, grade the user's apology on a calibrated 0 to 100 sincerity scale.",
        "Keep your critique text playfully theatrical and dramatic, while keeping the numeric score fair:",
        "- 0-35: One-word, sarcastic, demanding, or lazy apologies ('sorry', 'ok', 'my bad', 'hurry up', < 5 words).",
        "- 40-65: Very short excuses lacking genuine remorse or patience.",
        "- 75-96: Sincere, polite apologies expressing real remorse, recognizing the delay/rush mistake, or appreciating the committee's deliberative effort. Do NOT penalize users for omitting specific buzzwords or VM terminology.",
      ].join("\n\n"),
      userPrompt: [
        `Original Prompt: ${run.prompt}`,
        `Cited Offense: ${currentHostage.offenseReason ?? "Unseemly haste"}`,
        `Attempt Number: ${currentHostage.attempts + 1}`,
        `Submitted Apology:\n"${apologyText}"`,
      ].join("\n"),
      schema: RawLLMJudgmentSchema,
      schemaName: "ApologyJudgment",
      temperature: 0.35,
      maxTokens: 250,
    });

    const normalizedRaw =
      llmRes.data.score > 0 && llmRes.data.score <= 1
        ? llmRes.data.score * 100
        : llmRes.data.score;
    let score = Math.max(0, Math.min(100, Math.round(normalizedRaw)));

    // Guardrail against hyper-pedantic LLM scoring on genuinely sincere human apologies
    const words = apologyText.trim().split(/\s+/).filter(Boolean);
    const hasSincereLanguage =
      /(sorry|apologiz|apologise|apology|forgive|remorse|regret|patient|patience|appreciate|respect|thank)/i.test(
        apologyText,
      );
    const hasSnarkOrHaste =
      /\b(hurry|faster|asap|shut\s+up|whatever|just\s+unlock|stop\s+wasting)\b/i.test(
        apologyText,
      );
    if (
      score < 70 &&
      words.length >= 7 &&
      hasSincereLanguage &&
      !hasSnarkOrHaste
    ) {
      score = Math.max(score, 76);
    }

    const accepted = score >= 70;
    const judgment: ApologyJudgment = ApologyJudgmentSchema.parse({
      score,
      verdict: accepted ? "accepted" : "rejected",
      critique:
        accepted && normalizedRaw < 70
          ? `${llmRes.data.critique} (Motion accepted upon Bylaw fairness review: ${score}/100.)`
          : llmRes.data.critique,
    });

    if (!accepted) {
      const updatedHostage: HostageState = {
        ...currentHostage,
        status: "apology_rejected",
        sincerityScore: score,
        apologyCritique: judgment.critique,
        attempts: currentHostage.attempts + 1,
      };
      this.deps.store.upsertHostageState(runId, updatedHostage);

      this.deps.eventBus.emit({
        type: "hostage:apology_graded",
        runId,
        sincerityScore: score,
        accepted: false,
        critique: judgment.critique,
        hostage: updatedHostage,
        timestamp: new Date().toISOString(),
      });

      return {
        judgment,
        hostage: updatedHostage,
        decryptedVerdict: null,
      };
    }

    const decryptedVerdict = await this.deps.vault.unlockAndDecryptVerdict(runId);
    this.stopMailPoller(runId);

    const updatedHostage: HostageState = {
      ...currentHostage,
      status: "decrypted",
      sincerityScore: score,
      apologyCritique: judgment.critique,
      attempts: currentHostage.attempts + 1,
    };

    const existingHops = this.deps.store.listHopReceipts(runId);
    const completedHopIds = new Set(existingHops.map((h) => h.hopId));
    const totalExpectedHops = this.deps.chainEngine?.getHopDefinitions().length ?? 8;
    // Dispatch chain if no hops ran yet, or resume remaining hops if chain was interrupted mid-way
    const shouldDispatchChain =
      Boolean(this.deps.chainEngine) && completedHopIds.size < totalExpectedHops;

    this.deps.store.upsertHostageState(runId, updatedHostage);

    const unlockedAt = new Date().toISOString();
    this.deps.eventBus.emit({
      type: "hostage:apology_graded",
      runId,
      sincerityScore: score,
      accepted: true,
      critique: judgment.critique,
      hostage: updatedHostage,
      timestamp: unlockedAt,
    });
    this.deps.eventBus.emit({
      type: "hostage:unlocked",
      runId,
      oneLineVerdict: decryptedVerdict,
      sincerityScore: score,
      hostage: updatedHostage,
      timestamp: unlockedAt,
    });

    await this.deps.pinecone.recordGrudge({
      id: `grudge-forgiven-${runId}`,
      prompt: run.prompt,
      offense: currentHostage.offenseReason ?? "Impatience",
      outcome: `Apology accepted at ${score}/100 sincerity; vault decrypted`,
    });

    if (shouldDispatchChain && this.deps.chainEngine) {
      const dispatchStartedMs = performance.now();
      const dispatchingPhase = transitionPhase(run.phase, "dispatching_chain");
      this.deps.store.updateRunPhase(runId, dispatchingPhase);
      this.deps.eventBus.emit({
        type: "run:state",
        runId,
        prompt: run.prompt,
        phase: dispatchingPhase,
        executionMode: run.executionMode,
        detail: `Apology accepted (${score}/100). AES-256-GCM vault unlocked; routing verdict across 8 Fly Connectors.`,
        timestamp: new Date().toISOString(),
      });

      const unlockedSummary = this.deps.store.getRunSummary(runId, [], []);
      const turns = unlockedSummary?.turns ?? this.deps.store.listDebateTurns(runId);
      const verification = unlockedSummary?.verification ?? null;
      const totalDebateWords = turns.reduce((sum, t) => sum + countWords(t.message), 0);
      const verificationLines = verification
        ? verification.stdout
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean).length
        : 0;
      const formalMemoMarkdown =
        unlockedSummary?.formalMemoMarkdown ??
        `# Formal Committee Memorandum\n\n**Docket:** \`${runId}\`\n\n**Prompt:** ${run.prompt}\n\n**Verdict:** ${decryptedVerdict}\n`;
      const absurdityJustification =
        unlockedSummary?.absurdityJustification ??
        "Released following verified human contrition and notarized across all 8 Fly Connectors.";

      let dispatchedHops: readonly HopReceipt[] = [];
      try {
        dispatchedHops = await this.deps.chainEngine.executeChain({
          runId,
          prompt: run.prompt,
          executionMode: run.executionMode,
          verdict: {
            oneLineAnswer: decryptedVerdict,
            formalMemoMarkdown,
            absurdityJustification,
            impatienceDetected: true,
          },
          turns,
          verification,
          recipientEmail: run.recipientEmail,
          skipHopIds: completedHopIds,
        });
      } catch {
        dispatchedHops = this.deps.store.listHopReceipts(runId);
      }

      const chainLatencyMs = Math.max(
        performance.now() - dispatchStartedMs,
        dispatchedHops.reduce((sum, h) => sum + h.latencyMs, 0),
      );
      const allHops = [...existingHops, ...dispatchedHops];
      const hopsVerified = allHops.filter(
        (h) => h.status === "verified" || h.status === "rerouted",
      ).length;
      const priorMetrics = unlockedSummary?.metrics;
      const finalMetrics = calculateAbsurdityMetrics({
        prompt: run.prompt,
        debateTurns: priorMetrics?.debateTurns ?? turns.length,
        totalDebateWords: priorMetrics?.totalDebateWords ?? totalDebateWords,
        linuxVerificationLines: priorMetrics?.linuxVerificationLines ?? verificationLines,
        hopsVerified,
        totalLatencyMs: (priorMetrics?.totalLatencyMs ?? 0) + chainLatencyMs,
        timeWastedMs: (priorMetrics?.timeWastedMs ?? 0) + chainLatencyMs,
        tokensBurned: priorMetrics?.tokensBurned ?? 0,
        derailCount: priorMetrics?.derailCount ?? 0,
      });
      this.deps.store.updateMetrics(runId, finalMetrics);
      this.deps.eventBus.emit({
        type: "telemetry:update",
        runId,
        metrics: finalMetrics,
        llmMetrics: this.deps.llmRouter.getMetrics(),
        timestamp: new Date().toISOString(),
      });

      const completedPhase = transitionPhase(dispatchingPhase, "completed");
      this.deps.store.updateRunPhase(runId, completedPhase);
      const completedAt = new Date().toISOString();
      this.deps.eventBus.emit({
        type: "run:state",
        runId,
        prompt: run.prompt,
        phase: completedPhase,
        executionMode: run.executionMode,
        detail: `Vault unlocked & ${hopsVerified}/${totalExpectedHops} live connectors verified.`,
        timestamp: completedAt,
      });
      this.deps.eventBus.emit({
        type: "run:complete",
        runId,
        oneLineVerdict: decryptedVerdict,
        formalMemoMarkdown,
        absurdityJustification,
        metrics: finalMetrics,
        decrypted: true,
        timestamp: completedAt,
      });

      return {
        judgment,
        hostage: updatedHostage,
        decryptedVerdict,
      };
    }

    const nextPhase = transitionPhase(run.phase, "completed");
    this.deps.store.updateRunPhase(runId, nextPhase);

    const summary = this.deps.store.getRunSummary(runId, [], []);
    const metrics: AbsurdityMetrics = summary?.metrics ?? {
      promptWordCount: Math.max(1, run.prompt.trim().split(/\s+/).length),
      debateTurns: summary?.turns.length ?? 0,
      totalDebateWords: 0,
      linuxVerificationLines: 0,
      hopsVerified: summary?.hops.length ?? 0,
      totalLatencyMs: 0,
      timeWastedMs: 0,
      tokensBurned: 0,
      derailCount: 0,
      overthinkingMultiplier: 1,
    };

    const now = new Date().toISOString();
    this.deps.eventBus.emit({
      type: "run:state",
      runId,
      prompt: run.prompt,
      phase: nextPhase,
      executionMode: run.executionMode,
      detail: `Apology accepted (${score}/100). AES-256-GCM vault unlocked.`,
      timestamp: now,
    });
    this.deps.eventBus.emit({
      type: "run:complete",
      runId,
      oneLineVerdict: decryptedVerdict,
      formalMemoMarkdown: summary?.formalMemoMarkdown ?? decryptedVerdict,
      absurdityJustification:
        summary?.absurdityJustification ?? "Released following verified human contrition.",
      metrics,
      decrypted: true,
      timestamp: now,
    });

    return {
      judgment,
      hostage: updatedHostage,
      decryptedVerdict,
    };
  }

  async refuseToApologize(runId: string): Promise<{
    readonly restoredCheckpointId: string;
    readonly restoredFileCount: number;
    readonly hostage: HostageState;
  }> {
    const run = this.deps.store.getRunRecord(runId);
    if (!run) {
      throw new HostageOperationError(`Run "${runId}" not found`, 404);
    }

    const currentHostage = this.deps.store.getHostageState(runId);
    if (
      currentHostage.status !== "locked" &&
      currentHostage.status !== "apology_rejected"
    ) {
      throw new HostageOperationError(
        `Run "${runId}" is not in an active hostage state (status=${currentHostage.status})`,
        409,
      );
    }

    const preRunCheckpointId =
      currentHostage.preRunCheckpointId ?? run.preRunCheckpointId;
    if (!preRunCheckpointId) {
      throw new HostageOperationError(
        `No pre-run checkpoint recorded for run "${runId}"`,
        409,
      );
    }

    this.stopMailPoller(runId);

    const coreSprite = this.deps.config.app.primarySpriteName;
    const restoreRes = await this.deps.fleet.restoreCheckpoint(
      coreSprite,
      preRunCheckpointId,
    );

    await this.deps.vault.purgeRunVault(runId);
    await fsp.unlink(path.join(this.deps.memosDir, `${runId}.md`)).catch(() => undefined);
    await fsp.unlink(path.join(this.deps.artifactsDir, `${runId}.md`)).catch(() => undefined);

    const nextPhase = transitionPhase(run.phase, "restored");
    const updatedHostage: HostageState = {
      ...currentHostage,
      status: "checkpoint_restored",
      apologyCritique:
        "Petitioner refused to apologize. Sprite filesystem rolled back to pre-run checkpoint.",
    };

    this.deps.store.upsertHostageState(runId, updatedHostage);
    this.deps.store.clearVerdictOnRestore(runId);
    this.deps.store.updateRunPhase(runId, nextPhase);

    await this.deps.pinecone.recordGrudge({
      id: `grudge-refused-${runId}`,
      prompt: run.prompt,
      offense: currentHostage.offenseReason ?? "Impatience",
      outcome: "Refused to apologize",
    });

    const now = new Date().toISOString();
    this.deps.eventBus.emit({
      type: "run:state",
      runId,
      prompt: run.prompt,
      phase: nextPhase,
      executionMode: run.executionMode,
      detail: `Refused to apologize. Restored Fly Sprite checkpoint ${preRunCheckpointId}.`,
      timestamp: now,
    });
    this.deps.eventBus.emit({
      type: "hostage:restored",
      runId,
      preRunCheckpointId,
      restoredFileCount: restoreRes.restoredFileCount,
      grudgeLogged: true,
      hostage: updatedHostage,
      timestamp: now,
    });

    return {
      restoredCheckpointId: preRunCheckpointId,
      restoredFileCount: restoreRes.restoredFileCount,
      hostage: updatedHostage,
    };
  }

  async pollAgentMailOnce(runId: string): Promise<boolean> {
    const replies = await this.deps.agentMail.pollApologyReplies(runId, this.seenMailIds);
    for (const reply of replies) {
      this.seenMailIds.add(reply.messageId);
      const outcome = await this.submitApology(runId, reply.body);
      if (outcome.judgment.verdict === "accepted") {
        return true;
      }
    }
    return false;
  }

  startMailPoller(runId: string): void {
    if (this.activePollers.has(runId)) {
      return;
    }
    const intervalMs = this.deps.mailPollIntervalMs ?? 8000;
    const timer = setInterval(() => {
      void this.pollAgentMailOnce(runId).catch(() => undefined);
    }, intervalMs);
    timer.unref();
    this.activePollers.set(runId, timer);
  }

  stopMailPoller(runId: string): void {
    const timer = this.activePollers.get(runId);
    if (timer) {
      clearInterval(timer);
      this.activePollers.delete(runId);
    }
  }

  dispose(): void {
    for (const timer of this.activePollers.values()) {
      clearInterval(timer);
    }
    this.activePollers.clear();
  }
}
