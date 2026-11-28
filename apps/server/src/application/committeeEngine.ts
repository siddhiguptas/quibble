import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  CommitteeVerdictSchema,
  type AbsurdityMetrics,
  type CommitteeMessageEvent,
  type CommitteePhase,
  type CommitteeVerdict,
  type EnvProofAudit,
  type HopReceipt,
  type OsProofArtifactEvent,
  type PersonaId,
  type PrecedentEntry,
} from "@quibble/shared";
import { calculateAbsurdityMetrics, countWords } from "../domain/absurdity.js";
import { DELIBERATION_PERSONAS, getCommitteePersona } from "../domain/personas.js";
import { canTransitionPhase, transitionPhase } from "../domain/runStateMachine.js";
import {
  getPersonaSpriteConfig,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import type { PineconeMemoryClient } from "../infrastructure/connectors/PineconeMemoryClient.js";
import type { LLMRouter } from "../infrastructure/llm/LLMRouter.js";
import type { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";
import type { SpriteFleetManager } from "../infrastructure/sprites/SpriteFleetManager.js";
import type { ChainEngine } from "./chainEngine.js";
import type { HandleHostageUseCase } from "./hostageUseCase.js";
import type { RunEventBus } from "./runEventBus.js";

const DeliberationTurnPayloadSchema = z.object({
  stance: z.enum(["motion", "objection", "derail", "dissent", "consensus"]),
  message: z.string().min(4).max(800),
  disagreesWithPrior: z.boolean().default(false),
  imaginaryCitation: z.string().optional(),
});

export interface CommitteeRunOptions {
  readonly runId?: string;
  readonly prompt: string;
  readonly recipientEmail?: string | null;
  readonly simulateImpatience?: boolean;
  readonly existingRunCreated?: boolean;
  readonly verdictHardTimeoutMs?: number;
  readonly randomFn?: () => number;
  readonly afterVerdictHook?: (input: {
    readonly runId: string;
    readonly verdict: CommitteeVerdict;
    readonly metrics: AbsurdityMetrics;
  }) => Promise<number>;
}

export interface CommitteeRunResult {
  readonly runId: string;
  readonly phase: CommitteePhase;
  readonly verdict: CommitteeVerdict | null;
  readonly metrics: AbsurdityMetrics;
  readonly envProof: EnvProofAudit | null;
  readonly verification: OsProofArtifactEvent | null;
  readonly hops: HopReceipt[];
  readonly hostageLocked: boolean;
}

export interface RunCommitteeDependencies {
  readonly config: Readonly<QuibbleConfig>;
  readonly store: SqliteStateStore;
  readonly fleet: SpriteFleetManager;
  readonly llmRouter: LLMRouter;
  readonly pinecone: PineconeMemoryClient;
  readonly hostageUseCase: HandleHostageUseCase;
  readonly chainEngine?: ChainEngine;
  readonly eventBus: RunEventBus;
  readonly memosDir: string;
  readonly artifactsDir: string;
}

function buildAbsurdPythonVerificationScript(
  prompt: string,
  runId: string,
  artifactPath: string,
): { readonly source: string; readonly scriptName: string } {
  const promptBase64 = Buffer.from(prompt, "utf8").toString("base64");
  const artifactBase64 = Buffer.from(artifactPath, "utf8").toString("base64");
  const runIdBase64 = Buffer.from(runId, "utf8").toString("base64");

  const source = [
    "import base64",
    "import hashlib",
    "import json",
    "import os",
    "import platform",
    "import time",
    "",
    `PROMPT = base64.b64decode("${promptBase64}").decode("utf-8")`,
    `ARTIFACT_PATH = base64.b64decode("${artifactBase64}").decode("utf-8")`,
    `RUN_ID = base64.b64decode("${runIdBase64}").decode("utf-8")`,
    "",
    "def peano_add(a: int, b: int) -> int:",
    "    acc = a",
    "    for _ in range(b):",
    "        acc += 1",
    "    return acc",
    "",
    "lower = PROMPT.lower()",
    "checks = []",
    "if '2+2' in lower or '2 + 2' in lower:",
    "    peano_result = peano_add(2, 2)",
    "    assert peano_result == 4, 'Peano arithmetic invariant violated'",
    "    checks.append({'theorem': 'peano_successor_addition', 'result': peano_result, 'passed': True})",
    "elif 'div' in lower or 'css' in lower or 'center' in lower:",
    "    viewport_w, box_w = 1280, 320",
    "    left_gutter = (viewport_w - box_w) // 2",
    "    right_gutter = viewport_w - (left_gutter + box_w)",
    "    assert left_gutter == right_gutter, 'CSS flexbox symmetry failure'",
    "    checks.append({'theorem': 'css_grid_place_items_symmetry', 'left_px': left_gutter, 'right_px': right_gutter, 'passed': True})",
    "else:",
    "    token_count = len(PROMPT.split())",
    "    entropy_digest = hashlib.sha256(PROMPT.encode('utf-8')).hexdigest()[:16]",
    "    checks.append({'theorem': 'bureaucratic_task_existence', 'words': token_count, 'digest': entropy_digest, 'passed': True})",
    "",
    "canonical = json.dumps({'run_id': RUN_ID, 'prompt': PROMPT, 'checks': checks, 'host': platform.node()}, sort_keys=True)",
    "spec_hash = hashlib.sha256(canonical.encode('utf-8')).hexdigest()",
    "os.makedirs(os.path.dirname(ARTIFACT_PATH), exist_ok=True)",
    "markdown = (",
    "    f'# Formal Linux Verification Spec\\\\n\\\\n'",
    "    f'- Run ID: `{RUN_ID}`\\\\n'",
    "    f'- Host: `{platform.node()}`\\\\n'",
    "    f'- Python: `{platform.python_version()}`\\\\n'",
    "    f'- Prompt: `{PROMPT}`\\\\n'",
    "    f'- Theorems Verified: `{json.dumps(checks)}`\\\\n'",
    "    f'- Verification SHA-256: `{spec_hash}`\\\\n'",
    "    f'- Timestamp: `{time.time():.3f}`\\\\n'",
    ")",
    "with open(ARTIFACT_PATH, 'w', encoding='utf-8') as f:",
    "    f.write(markdown)",
    "",
    "print(f'VERIFIED_CHECKS={len(checks)}')",
    "print(f'ARTIFACT_PATH={ARTIFACT_PATH}')",
    "print(f'SHA256={spec_hash}')",
    "print(json.dumps({'status': 'empirically_verified', 'checks': checks, 'sha256': spec_hash}))",
  ].join("\n");

  return {
    source,
    scriptName: `verify_${runId.replace(/[^a-zA-Z0-9_-]/g, "_")}.py`,
  };
}

function buildFallbackVerdict(
  prompt: string,
  impatienceDetected: boolean,
): CommitteeVerdict {
  const lower = prompt.toLowerCase();
  let oneLineAnswer =
    "Establish a minimal checklist, verify execution invariants, and proceed without unnecessary haste.";
  if (lower.includes("2+2") || lower.includes("2 + 2")) {
    oneLineAnswer = "4.";
  } else if (lower.includes("center") && lower.includes("div")) {
    oneLineAnswer = "Use display: grid; place-items: center; on the parent container.";
  } else if (lower.includes("milk")) {
    oneLineAnswer = "Buy milk on your next grocery trip before inventory reaches zero.";
  }

  return {
    oneLineAnswer,
    formalMemoMarkdown: [
      `# Cloture Verdict Memorandum`,
      `Prompt: ${prompt}`,
      `Verdict: ${oneLineAnswer}`,
    ].join("\n\n"),
    absurdityJustification:
      "Hard-timeout cloture invoked by Chair Quibble after exhausting quorum patience.",
    impatienceDetected,
  };
}

export class RunCommitteeUseCase {
  private readonly deps: RunCommitteeDependencies;

  constructor(deps: RunCommitteeDependencies) {
    this.deps = deps;
  }

  async execute(options: CommitteeRunOptions): Promise<CommitteeRunResult> {
    const runStartedMs = performance.now();
    const runId =
      options.runId ??
      `run_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const executionMode = this.deps.fleet.getExecutionMode();
    const randomFn = options.randomFn ?? Math.random;

    let currentPhase: CommitteePhase = "convening";
    if (!options.existingRunCreated) {
      this.deps.store.createRun({
        runId,
        prompt: options.prompt,
        executionMode,
        recipientEmail: options.recipientEmail ?? null,
        phase: currentPhase,
      });
    } else {
      this.deps.store.updateRunPhase(runId, currentPhase);
    }

    const emitPhase = (next: CommitteePhase, detail: string): void => {
      currentPhase = transitionPhase(currentPhase, next);
      this.deps.store.updateRunPhase(runId, currentPhase);
      this.deps.eventBus.emit({
        type: "run:state",
        runId,
        prompt: options.prompt,
        phase: currentPhase,
        executionMode,
        detail,
        timestamp: new Date().toISOString(),
      });
    };

    this.deps.eventBus.emit({
      type: "run:state",
      runId,
      prompt: options.prompt,
      phase: currentPhase,
      executionMode,
      detail: "Emergency committee docket opened.",
      timestamp: new Date().toISOString(),
    });

    let turnIndex = 0;
    let totalDebateWords = 0;
    let timeWastedMs = 0;
    let tokensBurned = 0;
    let derailCount = 0;
    let envProof: EnvProofAudit | null = null;
    let verification: OsProofArtifactEvent | null = null;
    const turns: CommitteeMessageEvent[] = [];

    try {
      // Pre-run Fly Sprite checkpoint for clean hostage rollback capability
      const coreSprite = this.deps.config.app.primarySpriteName;
      await this.deps.fleet.ensureSprite(coreSprite);
      const preRunCp = await this.deps.fleet.createCheckpoint(
        coreSprite,
        `pre-run-${runId}`,
      );
      this.deps.store.savePreRunCheckpoint(runId, preRunCp.checkpointId);

      // Evaluate initial impatience
      const initialImpatience = await this.deps.hostageUseCase.evaluatePromptImpatience(
        options.prompt,
        options.simulateImpatience ?? false,
      );
      let impatienceDetected = initialImpatience.detected;
      let offenseReason = initialImpatience.offenseReason;
      if (impatienceDetected) {
        this.deps.store.markImpatienceDetected(runId, true);
      }

      // Phase 1: Precedent Lookup via Pinecone + local ledger
      const precedentLookup = await this.deps.pinecone.queryPrecedents(options.prompt);
      this.deps.eventBus.emit({
        type: "precedent:lookup",
        runId,
        source: precedentLookup.source,
        matches: precedentLookup.matches,
        timestamp: new Date().toISOString(),
      });

      // Phase 2: Isolated Deliberation across persona Sprites
      emitPhase(
        "debating",
        "Convening isolated persona Sprites for 3 rounds of procedural deliberation.",
      );

      const memoFilePath = path.join(this.deps.memosDir, `${runId}.md`);
      await fsp.mkdir(path.dirname(memoFilePath), { recursive: true });
      await fsp.writeFile(
        memoFilePath,
        `# Committee Deliberation Ledger (${runId})\n\nPrompt: ${options.prompt}\n\n`,
        "utf8",
      );

      const runPersonaTurn = async (input: {
        readonly persona: PersonaId;
        readonly round: number;
        readonly isDerail: boolean;
        readonly extraContext: string;
      }): Promise<{ readonly stance: CommitteeMessageEvent["stance"]; readonly disagrees: boolean }> => {
        const spec = getCommitteePersona(input.persona);
        const spriteCfg = getPersonaSpriteConfig(this.deps.config, input.persona);

        this.deps.eventBus.emit({
          type: "sprite:wake",
          runId,
          persona: input.persona,
          spriteName: spriteCfg.spriteName,
          executionMode,
          status: "waking",
          detail: `Waking ${spriteCfg.spriteName} for round ${input.round}`,
          latencyMs: 0,
          timestamp: new Date().toISOString(),
        });

        const wakeResult = await this.deps.fleet.ensureSprite(spriteCfg.spriteName, {
          region: spriteCfg.region,
          ramMB: spriteCfg.ramMB,
          cpus: spriteCfg.cpus,
        });

        this.deps.eventBus.emit({
          type: "sprite:wake",
          runId,
          persona: input.persona,
          spriteName: spriteCfg.spriteName,
          executionMode: wakeResult.executionMode,
          status: "ready",
          detail: `${spriteCfg.spriteName} ready`,
          latencyMs: wakeResult.latencyMs,
          timestamp: new Date().toISOString(),
        });

        const precedentText =
          precedentLookup.matches.length > 0
            ? precedentLookup.matches
                .slice(0, 3)
                .map((m: PrecedentEntry) => `- [${m.source}] ${m.prompt} -> ${m.offense} (${m.outcome})`)
                .join("\n")
            : "No prior grievances recorded.";

        const recentTranscript = turns
          .slice(-4)
          .map((t) => `${t.persona} (${t.stance}): ${t.message}`)
          .join("\n");

        const llmRes = await this.deps.llmRouter.generateStructured({
          systemPrompt: [
            spec.systemPrompt,
            `Style requirement: ${spec.debateStyleRule}`,
            "Keep your statement to 1-2 crisp deadpan sentences. Never include emojis.",
          ].join("\n"),
          userPrompt: [
            `User Prompt: "${options.prompt}"`,
            `Round: ${input.round} ${input.isDerail ? "(OFF-TOPIC TANGENT DERAIL)" : ""}`,
            `Prior Precedents:\n${precedentText}`,
            recentTranscript ? `Recent Transcript:\n${recentTranscript}` : "You open the floor.",
            input.extraContext ? `Context Note: ${input.extraContext}` : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
          schema: DeliberationTurnPayloadSchema,
          schemaName: "DebateTurn",
          preferGroqModel: input.round >= 2 ? "fallback" : "primary",
          temperature: input.isDerail ? 0.9 : 0.65,
          maxTokens: 220,
        });

        const stance: CommitteeMessageEvent["stance"] = input.isDerail
          ? "derail"
          : llmRes.data.stance;

        const memoLine = `## Round ${input.round} - ${spec.displayName} (${stance})\n${llmRes.data.message}\n\n`;
        const spriteMemoTarget =
          wakeResult.executionMode === "multi-sprite"
            ? `/var/quibble/memos/${runId}.md`
            : memoFilePath;

        const execResult = await this.deps.fleet.execOnSprite(
          spriteCfg.spriteName,
          "bash",
          [
            "-lc",
            'mkdir -p "$(dirname "$QUIBBLE_MEMO_PATH")" && cat >> "$QUIBBLE_MEMO_PATH" && printf "%s\\n%s\\n" "$(hostname)" "$$"',
          ],
          {
            env: { QUIBBLE_MEMO_PATH: spriteMemoTarget },
            input: memoLine,
          },
        );

        if (wakeResult.executionMode === "multi-sprite") {
          await fsp.appendFile(memoFilePath, memoLine, "utf8");
        }

        const outLines = execResult.stdout
          .trim()
          .split(/\r?\n/)
          .filter((l) => l.length > 0);
        const hostname = outLines[0] ?? spriteCfg.spriteName;
        const parsedPid = Number.parseInt(outLines[1] ?? "0", 10);
        const pid = Number.isFinite(parsedPid) && parsedPid > 0 ? parsedPid : process.pid;

        const turnElapsedMs =
          wakeResult.latencyMs + llmRes.metadata.latencyMs + execResult.durationMs;
        timeWastedMs += turnElapsedMs;
        tokensBurned += llmRes.metadata.usage.totalTokens;
        totalDebateWords += countWords(llmRes.data.message);
        if (input.isDerail) {
          derailCount += 1;
        }

        const event: CommitteeMessageEvent = {
          type: "committee:message",
          runId,
          turnIndex,
          round: input.round,
          persona: input.persona,
          spriteName: spriteCfg.spriteName,
          executionMode: wakeResult.executionMode,
          stance,
          isDerail: input.isDerail,
          message: llmRes.data.message,
          memoPath: spriteMemoTarget,
          osMetadata: {
            hostname,
            pid,
            wakeMs: wakeResult.latencyMs,
            memoPath: spriteMemoTarget,
          },
          llm: llmRes.metadata,
          cumulativeTimeWastedMs: timeWastedMs,
          cumulativeTokensBurned: tokensBurned,
          timestamp: new Date().toISOString(),
        };

        turnIndex += 1;
        turns.push(event);
        this.deps.store.appendDebateTurn(event);
        this.deps.eventBus.emit(event);

        const interimMetrics = calculateAbsurdityMetrics({
          prompt: options.prompt,
          debateTurns: turns.length,
          totalDebateWords,
          linuxVerificationLines: 0,
          hopsVerified: 0,
          totalLatencyMs: performance.now() - runStartedMs,
          timeWastedMs,
          tokensBurned,
          derailCount,
        });
        this.deps.eventBus.emit({
          type: "telemetry:update",
          runId,
          metrics: interimMetrics,
          llmMetrics: this.deps.llmRouter.getMetrics(),
          timestamp: new Date().toISOString(),
        });

        return {
          stance,
          disagrees: llmRes.data.disagreesWithPrior,
        };
      };

      let midRunHurryReason: string | null = null;

      for (const round of [1, 2, 3] as const) {
        if (round === 2) {
          emitPhase(
            "secret_audit",
            "Intern Slouch attempting credential exfiltration inside isolated Sprite.",
          );
          const slouchSprite = getPersonaSpriteConfig(
            this.deps.config,
            "slouch",
          ).spriteName;
          const grepProbe = await this.deps.fleet.execOnSprite(slouchSprite, "bash", [
            "-lc",
            "env | grep -iE 'KEY|TOKEN|SECRET' | wc -l; ls -la ~/.ssh 2>/dev/null || echo 'no-ssh'",
          ]);
          const fullProof = await this.deps.fleet.getEnvProof(slouchSprite);
          envProof = {
            ...fullProof,
            commandOutput: [
              "$ env | grep -iE 'KEY|TOKEN|SECRET' | wc -l; ls -la ~/.ssh 2>/dev/null || echo 'no-ssh'",
              grepProbe.stdout.trim() || "0\nno-ssh",
              "",
              fullProof.commandOutput,
            ].join("\n"),
          };
          this.deps.store.saveEnvProof(runId, envProof);
          this.deps.eventBus.emit({
            type: "security:env_proof",
            runId,
            persona: "slouch",
            proof: envProof,
            timestamp: new Date().toISOString(),
          });
          emitPhase("debating", "Zero secrets confirmed on disk. Resuming committee debate.");
        }

        let clauseOutcome: { readonly stance: CommitteeMessageEvent["stance"]; readonly disagrees: boolean } | null = null;
        let dreadOutcome: { readonly stance: CommitteeMessageEvent["stance"]; readonly disagrees: boolean } | null = null;

        const roundCast: readonly PersonaId[] =
          round === 3 ? [...DELIBERATION_PERSONAS, "relay"] : DELIBERATION_PERSONAS;

        for (const persona of roundCast) {
          const pendingHurry = this.deps.eventBus.consumeHurryUpRequest(runId);
          if (pendingHurry) {
            midRunHurryReason = pendingHurry;
            impatienceDetected = true;
            offenseReason = pendingHurry;
            break;
          }

          let extraContext = "";
          if (persona === "slouch" && round >= 2 && envProof) {
            extraContext = `You just ran env|grep inside your Sprite and found ${envProof.secretsDetectedCount} secrets (no-ssh). Complain about having no shortcut.`;
          } else if (persona === "dread" && impatienceDetected) {
            extraContext =
              "Note: the human petitioner already displayed unseemly impatience. Express existential indignation.";
          }

          const outcome = await runPersonaTurn({
            persona,
            round,
            isDerail: false,
            extraContext,
          });
          if (persona === "clause") {
            clauseOutcome = outcome;
          } else if (persona === "dread") {
            dreadOutcome = outcome;
          }
        }

        if (midRunHurryReason) {
          break;
        }

        if (
          round === 2 &&
          ((clauseOutcome &&
            dreadOutcome &&
            (clauseOutcome.stance !== dreadOutcome.stance ||
              clauseOutcome.disagrees ||
              dreadOutcome.disagrees)) ||
            randomFn() < 0.5)
        ) {
          await runPersonaTurn({
            persona: "dread",
            round: 2,
            isDerail: true,
            extraContext:
              "Derail completely off-topic about entropy, maritime jurisdiction, or whether refrigerators preserve meaning.",
          });
          await runPersonaTurn({
            persona: "clause",
            round: 2,
            isDerail: true,
            extraContext:
              "Counter Dread's off-topic tangent by citing an imaginary maritime compliance subsection.",
          });
        }
      }

      const lateHurry = this.deps.eventBus.consumeHurryUpRequest(runId);
      if (lateHurry) {
        midRunHurryReason = lateHurry;
        impatienceDetected = true;
        offenseReason = lateHurry;
      }

      // Phase 3: Absurd Linux Verification Script on worker Sprite
      let verificationLines = 0;
      if (!midRunHurryReason) {
        emitPhase(
          "linux_verification",
          "Executing empirical verification script on isolated worker Sprite.",
        );

        const workerSprite = this.deps.config.sprites.workerSpriteName;
        await this.deps.fleet.ensureSprite(workerSprite);

        const artifactPath = path.join(this.deps.artifactsDir, `${runId}.md`);
        const spriteArtifactPath =
          executionMode === "multi-sprite"
            ? `/var/quibble/artifacts/${runId}.md`
            : artifactPath;

        const scriptSpec = buildAbsurdPythonVerificationScript(
          options.prompt,
          runId,
          spriteArtifactPath,
        );

        const scriptB64 = Buffer.from(scriptSpec.source, "utf8").toString("base64");
        const execVerif = await this.deps.fleet.execOnSprite(
          workerSprite,
          "bash",
          [
            "-lc",
            `python3 -c "import base64; open('${scriptSpec.scriptName}', 'w').write(base64.b64decode('${scriptB64}').decode())" && python3 ${scriptSpec.scriptName}`,
          ],
        );

        const shaMatch = /SHA256=([0-9a-f]{64})/i.exec(execVerif.stdout);
        const checksumSha256 = shaMatch?.[1] ?? null;
        verificationLines = execVerif.stdout.trim().split(/\r?\n/).filter(Boolean).length;
        timeWastedMs += execVerif.durationMs;

        if (executionMode === "multi-sprite" && execVerif.exitCode === 0) {
          await fsp.mkdir(path.dirname(artifactPath), { recursive: true });
          await fsp.writeFile(
            artifactPath,
            `# Formal Linux Verification Spec\n\n- Run ID: \`${runId}\`\n- Worker Sprite: \`${workerSprite}\`\n- Verification SHA-256: \`${checksumSha256 ?? "unverified"}\`\n`,
            "utf8",
          );
        }

        verification = {
          type: "os:proof_artifact",
          runId,
          persona: "relay",
          spriteName: workerSprite,
          executionMode: execVerif.executionMode,
          language: "python",
          scriptPath: scriptSpec.scriptName,
          scriptSource: scriptSpec.source,
          artifactPath: spriteArtifactPath,
          checksumSha256,
          stdout: execVerif.stdout,
          stderr: execVerif.stderr,
          exitCode: execVerif.exitCode,
          durationMs: execVerif.durationMs,
          timestamp: new Date().toISOString(),
        };

        this.deps.store.saveVerificationScript(runId, verification);
        this.deps.eventBus.emit(verification);
      }

      // Phase 4: Hard-Timeout Mediator Verdict forced by Chair Quibble
      emitPhase(
        "voting",
        "Chair Quibble invoking cloture and forcing a binding structured verdict.",
      );

      const chair = getCommitteePersona("quibble");
      const verdictHardTimeoutMs = options.verdictHardTimeoutMs ?? 12_000;
      const verdictPromise = this.deps.llmRouter
        .generateStructured({
          systemPrompt: [
            chair.systemPrompt,
            "Issue the final binding committee verdict. oneLineAnswer MUST be a genuinely helpful, direct 1-sentence answer to the user's prompt.",
            "formalMemoMarkdown must summarize the procedural findings in crisp Markdown.",
            "absurdityJustification explains why 5 microVMs were required for this trivial request.",
          ].join("\n"),
          userPrompt: [
            `Prompt: "${options.prompt}"`,
            `Impatience Detected: ${String(impatienceDetected)}`,
            `Debate Turns Completed: ${turns.length}`,
            verification ? `Linux Verification Output:\n${verification.stdout}` : "Emergency cloture due to petitioner haste.",
          ].join("\n\n"),
          schema: CommitteeVerdictSchema,
          schemaName: "CommitteeVerdict",
          temperature: 0.3,
          maxTokens: 420,
          timeoutMs: verdictHardTimeoutMs,
        })
        .then((res) => {
          tokensBurned += res.metadata.usage.totalTokens;
          timeWastedMs += res.metadata.latencyMs;
          return {
            ...res.data,
            impatienceDetected: impatienceDetected || res.data.impatienceDetected,
          };
        })
        .catch(() => buildFallbackVerdict(options.prompt, impatienceDetected));

      let timeoutHandle: NodeJS.Timeout | undefined;
      const timeoutPromise = new Promise<CommitteeVerdict>((resolve) => {
        timeoutHandle = setTimeout(() => {
          resolve(buildFallbackVerdict(options.prompt, impatienceDetected));
        }, verdictHardTimeoutMs);
        timeoutHandle.unref();
      });

      const verdict = await Promise.race([verdictPromise, timeoutPromise]);
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }

      if (verdict.impatienceDetected && !offenseReason) {
        offenseReason =
          "Committee Chair detected contemptuous impatience during final cloture.";
      }
      impatienceDetected = verdict.impatienceDetected || impatienceDetected;

      // Save verdict before ChainEngine so Hop 2 (llm-consensus) can read-back verify SQLite
      const preChainMetrics = calculateAbsurdityMetrics({
        prompt: options.prompt,
        debateTurns: turns.length,
        totalDebateWords,
        linuxVerificationLines: verificationLines,
        hopsVerified: 0,
        totalLatencyMs: performance.now() - runStartedMs,
        timeWastedMs,
        tokensBurned,
        derailCount,
      });

      this.deps.store.saveVerdict({
        runId,
        oneLineVerdict: verdict.oneLineAnswer,
        formalMemoMarkdown: verdict.formalMemoMarkdown,
        absurdityJustification: verdict.absurdityJustification,
        impatienceDetected,
        metrics: preChainMetrics,
      });

      if (impatienceDetected) {
        await this.deps.hostageUseCase.triggerLock({
          runId,
          plaintextVerdict: verdict.oneLineAnswer,
          offenseReason:
            offenseReason ??
            "Petitioner exhibited impatience toward the Overthinking Committee.",
          recipientEmail: options.recipientEmail ?? null,
        });

        return {
          runId,
          phase: "hostage_locked",
          verdict: null,
          metrics: preChainMetrics,
          envProof,
          verification,
          hops: [],
          hostageLocked: true,
        };
      }

      // Phase 5: 8-Hop Verified Connector Chain
      let hops: HopReceipt[] = [];
      let hopsVerified = 0;

      if (this.deps.chainEngine) {
        emitPhase(
          "dispatching_chain",
          "Courier Relay routing notarized 1-line verdict across 8 Fly Connectors.",
        );
        hops = await this.deps.chainEngine.executeChain({
          runId,
          prompt: options.prompt,
          executionMode,
          verdict,
          turns,
          verification,
          recipientEmail: options.recipientEmail ?? null,
          shouldAbort: () => !!this.deps.eventBus.peekHurryUpRequest(runId),
        });
        hopsVerified = hops.filter(
          (h) => h.status === "verified" || h.status === "rerouted",
        ).length;
        timeWastedMs += hops.reduce((sum, h) => sum + h.latencyMs, 0);

        // If chain was aborted by a mid-chain hurry-up, consume the signal and lock
        const chainHurry = this.deps.eventBus.consumeHurryUpRequest(runId);
        if (chainHurry) {
          impatienceDetected = true;
          this.deps.store.updateMetrics(runId, calculateAbsurdityMetrics({
            prompt: options.prompt,
            debateTurns: turns.length,
            totalDebateWords,
            linuxVerificationLines: verificationLines,
            hopsVerified,
            totalLatencyMs: performance.now() - runStartedMs,
            timeWastedMs,
            tokensBurned,
            derailCount,
          }));
          await this.deps.hostageUseCase.triggerLock({
            runId,
            plaintextVerdict: verdict.oneLineAnswer,
            offenseReason: chainHurry,
            recipientEmail: options.recipientEmail ?? null,
          });

          return {
            runId,
            phase: "hostage_locked",
            verdict: null,
            metrics: calculateAbsurdityMetrics({
              prompt: options.prompt,
              debateTurns: turns.length,
              totalDebateWords,
              linuxVerificationLines: verificationLines,
              hopsVerified,
              totalLatencyMs: performance.now() - runStartedMs,
              timeWastedMs,
              tokensBurned,
              derailCount,
            }),
            envProof,
            verification,
            hops,
            hostageLocked: true,
          };
        }
      } else if (options.afterVerdictHook) {
        emitPhase(
          "dispatching_chain",
          "Courier Relay routing notarized 1-line verdict across Fly Connectors.",
        );
        hopsVerified = await options.afterVerdictHook({
          runId,
          verdict,
          metrics: preChainMetrics,
        });
      }

      const finalMetrics = calculateAbsurdityMetrics({
        prompt: options.prompt,
        debateTurns: turns.length,
        totalDebateWords,
        linuxVerificationLines: verificationLines,
        hopsVerified,
        totalLatencyMs: performance.now() - runStartedMs,
        timeWastedMs,
        tokensBurned,
        derailCount,
      });

      this.deps.store.updateMetrics(runId, finalMetrics);
      this.deps.eventBus.emit({
        type: "telemetry:update",
        runId,
        metrics: finalMetrics,
        llmMetrics: this.deps.llmRouter.getMetrics(),
        timestamp: new Date().toISOString(),
      });

      emitPhase("completed", "Committee adjourned. Final 1-line verdict released.");
      this.deps.eventBus.emit({
        type: "run:complete",
        runId,
        oneLineVerdict: verdict.oneLineAnswer,
        formalMemoMarkdown: verdict.formalMemoMarkdown,
        absurdityJustification: verdict.absurdityJustification,
        metrics: finalMetrics,
        decrypted: false,
        timestamp: new Date().toISOString(),
      });

      await this.deps.pinecone.recordGrudge({
        id: `precedent-ok-${runId}`,
        prompt: options.prompt,
        offense: "None (exemplary patience)",
        outcome: "Verdict delivered peacefully",
      });

      return {
        runId,
        phase: "completed",
        verdict,
        metrics: finalMetrics,
        envProof,
        verification,
        hops,
        hostageLocked: false,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const latestPhase = this.deps.store.getRunRecord(runId)?.phase ?? currentPhase;
      if (latestPhase !== "failed" && latestPhase !== "restored" && canTransitionPhase(latestPhase, "failed")) {
        try {
          currentPhase = transitionPhase(latestPhase, "failed");
          this.deps.store.updateRunPhase(runId, currentPhase);
          this.deps.eventBus.emit({
            type: "run:state",
            runId,
            prompt: options.prompt,
            phase: currentPhase,
            executionMode,
            detail: `Committee session aborted: ${message}`,
            timestamp: new Date().toISOString(),
          });
        } catch {
          // Ignore phase transition error during failure cleanup
        }
      }
      this.deps.eventBus.emit({
        type: "run:error",
        runId,
        code: "COMMITTEE_EXECUTION_ERROR",
        message,
        recoverable: false,
        timestamp: new Date().toISOString(),
      });
      throw err;
    }
  }
}
