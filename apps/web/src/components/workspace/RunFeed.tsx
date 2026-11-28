import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Code,
  EnvelopeSimple,
  Fire,
  ShieldCheck,
  ShoppingBag,
} from "@phosphor-icons/react";
import type {
  AbsurdityMetrics,
  CommitteeMessageEvent,
  CommitteePhase,
  EnvProofAudit,
  HopId,
  HopReceipt,
  HopSabotageState,
  HostageState,
  OsProofArtifactEvent,
  PersonaId,
  PrecedentEntry,
  RunListResponse,
  SpriteLifecycleStatus,
  SpriteTelemetry,
} from "@quibble/shared";
import { AnimatePresence, motion } from "framer-motion";
import type {
  ChoreographedActiveBeat,
  TimelineRerouteNotice,
} from "../../hooks/useChoreographedTimeline.js";
import { useSmartAutoScroll } from "../../hooks/useSmartAutoScroll.js";
import { Mascot } from "../mascots/Mascot.js";
import {
  ActDivider,
  ChainHopPreviewFeed,
  CommitteeTurnCard,
  DraftingTypingBubble,
  FinalVerdictReceiptCard,
  OsVerificationCard,
  PrecedentBannerCard,
  SecurityEnvProofCard,
} from "./ActCards.js";
import { BureaucracyStage } from "./BureaucracyStage.js";
import { HostageCard } from "./HostageCard.js";
import {
  ConnectorChainSectionView,
  EnvProofSectionView,
  HostageVaultSectionView,
} from "./SectionFocusViews.js";
import type { WorkspaceFocusSection } from "./Sidebar.js";

const STARTER_CARDS = [
  {
    prompt: "Center a div",
    subtitle: "Triggers CSS symmetry verification",
    icon: Code,
    tileClass:
      "bg-[#FFD84D]/70 text-[#181615] dark:bg-amber-400/18 dark:text-amber-300 border border-black/10 dark:border-amber-400/30",
  },
  {
    prompt: "Remind me to buy milk",
    subtitle: "Triggers existential dairy debate",
    icon: ShoppingBag,
    tileClass:
      "bg-[#C2F2D6]/80 text-[#181615] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00] border border-black/10 dark:border-[#CCFF00]/30",
  },
  {
    prompt: "What is 2 + 2?",
    subtitle: "Runs Peano proof on Python worker",
    icon: Calculator,
    tileClass:
      "bg-[#C8DCFF]/80 text-[#181615] dark:bg-blue-500/20 dark:text-blue-300 border border-black/10 dark:border-blue-400/30",
  },
  {
    prompt: "Hurry up and pick lunch",
    subtitle: "Triggers instant Hostage Mode",
    icon: Fire,
    tileClass:
      "bg-[#FDE2EB] text-[#9f1239] dark:bg-rose-500/20 dark:text-rose-300 border border-black/10 dark:border-rose-400/30",
  },
] as const;

export interface RunFeedProps {
  readonly runId: string | null;
  readonly promptText: string;
  readonly phase: CommitteePhase;
  readonly turns: readonly CommitteeMessageEvent[];
  readonly envProof: EnvProofAudit | null;
  readonly visibleEnvLinesCount: number;
  readonly verification: OsProofArtifactEvent | null;
  readonly hostage: HostageState;
  readonly verdict: string | null;
  readonly formalMemoMarkdown: string | null;
  readonly absurdityJustification: string | null;
  readonly hops: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly activeBeat: ChoreographedActiveBeat | null;
  readonly reroutes: readonly TimelineRerouteNotice[];
  readonly sabotageStates: readonly HopSabotageState[];
  readonly precedentLookup: {
    readonly source: "pinecone" | "local_ledger";
    readonly matches: readonly PrecedentEntry[];
  } | null;
  readonly spriteStates: Readonly<
    Partial<Record<PersonaId, { status: SpriteLifecycleStatus; latencyMs: number }>>
  >;
  readonly activeSpeaker: PersonaId | null;
  readonly activeTargetSpeaker: PersonaId | null;
  readonly metrics: AbsurdityMetrics | null;
  readonly errorBanner: string | null;
  readonly submittingRun: boolean;
  readonly onStartRun: (prompt: string, email?: string) => Promise<void>;
  readonly onSubmitApology: (text: string) => Promise<void>;
  readonly onRefuseApology: () => Promise<void>;
  readonly apologySubmitting: boolean;
  readonly apologyRefusing: boolean;
  readonly showEnvProofFocus: boolean;
  readonly activeSection: WorkspaceFocusSection;
  readonly onSelectSection: (section: WorkspaceFocusSection) => void;
  readonly runs: RunListResponse;
  readonly onSelectRun: (runId: string) => void;
  readonly sprites: readonly SpriteTelemetry[];
  readonly auditingEnv: boolean;
  readonly onRunEnvAudit: () => Promise<void>;
  readonly onToggleSabotage: (hopId: HopId, enabled: boolean) => Promise<void>;
}

export function RunFeed({
  runId,
  promptText,
  phase,
  turns,
  envProof,
  visibleEnvLinesCount,
  verification,
  hostage,
  verdict,
  formalMemoMarkdown,
  absurdityJustification,
  hops,
  activeHopId,
  activeBeat,
  reroutes,
  sabotageStates,
  precedentLookup,
  spriteStates,
  activeSpeaker,
  activeTargetSpeaker,
  metrics,
  errorBanner,
  submittingRun,
  onStartRun,
  onSubmitApology,
  onRefuseApology,
  apologySubmitting,
  apologyRefusing,
  showEnvProofFocus,
  activeSection,
  onSelectSection,
  runs,
  onSelectRun,
  sprites,
  auditingEnv,
  onRunEnvAudit,
  onToggleSabotage,
}: RunFeedProps) {
  const [composerPrompt, setComposerPrompt] = useState("");
  const [composerEmail, setComposerEmail] = useState("");
  const [expandedTurns, setExpandedTurns] = useState<Record<number, boolean>>({});

  const activityKey = [
    runId ?? "idle",
    turns.length,
    envProof ? visibleEnvLinesCount : 0,
    verification ? 1 : 0,
    hops.length,
    activeHopId ?? "",
    activeBeat?.label ?? "",
    verdict ? 1 : 0,
    hostage.status,
    hostage.attempts,
  ].join("|");

  const {
    scrollContainerRef,
    bottomSentinelRef,
    hasUnseenBelow,
    handleScroll,
    jumpToLive,
  } = useSmartAutoScroll({
    activityKey,
    enabled: Boolean(runId),
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmed = composerPrompt.trim();
    if (!trimmed || submittingRun) {
      return;
    }
    await onStartRun(trimmed, composerEmail.trim() || undefined);
    setComposerPrompt("");
  };

  if (activeSection === "chain") {
    return (
      <ConnectorChainSectionView
        runId={runId}
        promptText={promptText}
        verdict={verdict}
        hops={hops}
        activeHopId={activeHopId}
        reroutes={reroutes}
        sabotageStates={sabotageStates}
        precedentLookup={precedentLookup}
        submittingRun={submittingRun}
        onToggleSabotage={onToggleSabotage}
        onRunPipelineDemo={() =>
          onStartRun("Center a div", composerEmail.trim() || undefined)
        }
        onBackToCommittee={() => onSelectSection("committee")}
      />
    );
  }

  if (activeSection === "hostage") {
    return (
      <HostageVaultSectionView
        activeRunId={runId}
        activeHostage={hostage}
        runs={runs}
        submittingRun={submittingRun}
        apologySubmitting={apologySubmitting}
        apologyRefusing={apologyRefusing}
        onSelectRunForTribunal={(id) => {
          onSelectRun(id);
          onSelectSection("committee");
        }}
        onTriggerDemoHostage={() =>
          onStartRun("Hurry up and pick lunch", composerEmail.trim() || undefined)
        }
        onSubmitApology={onSubmitApology}
        onRefuseApology={onRefuseApology}
      />
    );
  }

  if (activeSection === "env-proof") {
    return (
      <EnvProofSectionView
        envProof={envProof}
        sprites={sprites}
        auditingEnv={auditingEnv}
        onRunEnvAudit={onRunEnvAudit}
      />
    );
  }

  if (!runId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:py-14 overflow-y-auto">
        {/* Ambient Animated Orb cradling Expressive Landing Mascot */}
        <div className="relative mb-6 flex h-32 w-32 items-center justify-center">
          <div
            className="ambient-orb absolute inset-0 rounded-full blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)]/90 shadow-md backdrop-blur-sm">
            <Mascot variant="quibble" size={74} trackMouse={true} />
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-3.5 py-1 text-xs font-mono-code text-[var(--quibble-muted)] mb-4">
          <ShieldCheck
            size={14}
            weight="duotone"
            className="text-[#7A8718] dark:text-[#CCFF00]"
            aria-hidden="true"
          />
          <span>Fly.io Sprites · Zero API Keys on Disk</span>
        </div>

        <h1 className="text-center text-3xl sm:text-5xl font-extrabold tracking-[-0.04em] leading-[1.06] mb-7 max-w-xl text-[var(--quibble-ink)]">
          What{" "}
          <span className="font-editorial-italic font-normal text-[#2563EB] dark:text-[#CCFF00]">
            tiny
          </span>{" "}
          task shall we overthink?
        </h1>

        {/* Glowing Floating Prompt Composer */}
        <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-2xl mb-7">
          <div className="composer-halo">
            <div className="rounded-[22px] bg-[var(--quibble-paper)] p-4">
              <label htmlFor="workspace-prompt" className="sr-only">
                Task prompt for committee
              </label>
              <textarea
                id="workspace-prompt"
                rows={2}
                value={composerPrompt}
                onChange={(e) => setComposerPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (composerPrompt.trim() && !submittingRun) {
                      void onStartRun(
                        composerPrompt.trim(),
                        composerEmail.trim() || undefined,
                      );
                      setComposerPrompt("");
                    }
                  }
                }}
                placeholder="Ask something trivially simple..."
                className="w-full resize-none bg-transparent text-base text-[var(--quibble-ink)] placeholder:text-[var(--quibble-subtle)] focus:outline-none"
              />

              <div className="mt-3 pt-3 border-t border-[var(--quibble-border)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs">
                    <EnvelopeSimple
                      size={14}
                      weight="duotone"
                      className="text-[var(--quibble-muted)]"
                      aria-hidden="true"
                    />
                    <label htmlFor="optional-email" className="sr-only">
                      Optional email for AgentMail delivery
                    </label>
                    <input
                      id="optional-email"
                      type="email"
                      value={composerEmail}
                      onChange={(e) => setComposerEmail(e.target.value)}
                      placeholder="Optional email for AgentMail"
                      className="w-44 bg-transparent text-xs text-[var(--quibble-ink)] placeholder:text-[var(--quibble-subtle)] focus:outline-none"
                    />
                  </div>
                  <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                    8 verified connectors active
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={!composerPrompt.trim() || submittingRun}
                  aria-label="Send task to committee"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#181615] text-white dark:bg-[#CCFF00] dark:text-[#08080A] transition-transform hover:scale-105 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUp size={18} weight="bold" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* 2x2 Minimal Starter Cards */}
        <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
          {STARTER_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.prompt}
                type="button"
                onClick={() =>
                  void onStartRun(card.prompt, composerEmail.trim() || undefined)
                }
                disabled={submittingRun}
                className="flex items-center gap-3.5 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-3.5 text-left transition-all hover:bg-[var(--quibble-paper)] hover:border-[var(--quibble-border-strong)] dark:hover:border-[#CCFF00]/35 hover:shadow-xs cursor-pointer"
              >
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tileClass}`}
                >
                  <Icon size={18} weight="duotone" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-[var(--quibble-ink)]">
                    {card.prompt}
                  </span>
                  <span className="block text-xs text-[var(--quibble-muted)]">
                    {card.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Chronological Act partitioning: Round 1 -> Act II Env Proof -> Round 2+ -> Act III -> Act IV -> Act V
  const round1Turns = turns.filter((t) => t.round <= 1);
  const laterTurns = turns.filter((t) => t.round >= 2);
  const showActII = Boolean(envProof || activeBeat?.kind === "env_audit" || showEnvProofFocus);
  const showActIII = Boolean(verification || activeBeat?.kind === "os_proof");
  const showActIV = Boolean(
    hops.length > 0 || activeHopId !== null || phase === "dispatching_chain",
  );

  const toggleTurn = (turnIndex: number): void => {
    setExpandedTurns((prev) => ({
      ...prev,
      [turnIndex]: !prev[turnIndex],
    }));
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Live Animated SVG Committee & 8-Hop Stage */}
      <BureaucracyStage
        runId={runId}
        promptText={promptText}
        phase={phase}
        activeBeat={activeBeat}
        activeSpeaker={activeSpeaker}
        activeTargetSpeaker={activeTargetSpeaker}
        spriteStates={spriteStates}
        envProof={envProof}
        verification={verification}
        hops={hops}
        activeHopId={activeHopId}
        reroutes={reroutes}
        sabotageStates={sabotageStates}
        turnsCount={turns.length}
      />

      {/* Scrollable 5-Act Choreographed Timeline Feed */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4"
      >
        {/* Docket Prompt Header Strip */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-4 py-2.5">
          <div className="min-w-0">
            <span className="text-[10px] font-mono-code uppercase tracking-wider text-[var(--quibble-muted)]">
              Docket · {runId}
            </span>
            <p className="text-sm sm:text-base font-bold text-[var(--quibble-ink)] truncate">
              {promptText}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-3 py-1 text-[11px] font-mono-code text-[var(--quibble-ink)]">
            {phase}
          </span>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
          >
            {errorBanner}
          </div>
        )}

        {/* ACT I: Committee Deliberation (Round 1 + Precedent Lookup) */}
        {(round1Turns.length > 0 ||
          precedentLookup !== null ||
          activeBeat?.kind === "drafting" ||
          activeBeat?.kind === "precedent") && (
          <section aria-label="Act I committee deliberation" className="space-y-3">
            <ActDivider title="ACT I · COMMITTEE DELIBERATION" />

            {precedentLookup && (
              <PrecedentBannerCard
                source={precedentLookup.source}
                matches={precedentLookup.matches}
              />
            )}

            {round1Turns.map((turn) => (
              <CommitteeTurnCard
                key={`${turn.turnIndex}-${turn.timestamp}`}
                turn={turn}
                expanded={expandedTurns[turn.turnIndex] ?? false}
                onToggleExpand={() => toggleTurn(turn.turnIndex)}
              />
            ))}

            {activeBeat?.kind === "drafting" &&
              laterTurns.length === 0 &&
              !envProof &&
              activeBeat.persona && (
                <DraftingTypingBubble
                  persona={activeBeat.persona}
                  label={activeBeat.label}
                />
              )}
          </section>
        )}

        {/* ACT II: Chronological Zero-Secret Audit (Round 2 Exfiltration Bit) + Rounds 2-3 */}
        {showActII && (
          <section aria-label="Act II zero-secret audit" className="space-y-3">
            <ActDivider
              title="ACT II · ZERO-SECRET AUDIT"
              accentClass="bg-emerald-500/15 border-emerald-600/20 text-emerald-900 dark:bg-[#CCFF00]/12 dark:border-[#CCFF00]/30 dark:text-[#CCFF00]"
            />
            <SecurityEnvProofCard
              proof={envProof}
              visibleLinesCount={visibleEnvLinesCount}
            />
          </section>
        )}

        {(laterTurns.length > 0 ||
          (activeBeat?.kind === "drafting" && (laterTurns.length > 0 || Boolean(envProof)))) && (
          <section aria-label="Act II and III debate continuation" className="space-y-3">
            {laterTurns.map((turn) => (
              <CommitteeTurnCard
                key={`${turn.turnIndex}-${turn.timestamp}`}
                turn={turn}
                expanded={expandedTurns[turn.turnIndex] ?? false}
                onToggleExpand={() => toggleTurn(turn.turnIndex)}
              />
            ))}

            {activeBeat?.kind === "drafting" && activeBeat.persona && (
              <DraftingTypingBubble
                persona={activeBeat.persona}
                label={activeBeat.label}
              />
            )}
          </section>
        )}

        {/* ACT III: Empirical Linux Verification Script */}
        {showActIII && (
          <section aria-label="Act III empirical linux proof" className="space-y-3">
            <ActDivider
              title="ACT III · EMPIRICAL LINUX PROOF"
              accentClass="bg-blue-500/12 border-blue-500/25 text-blue-900 dark:bg-blue-500/15 dark:border-blue-400/30 dark:text-blue-300"
            />
            {verification ? (
              <OsVerificationCard verification={verification} />
            ) : (
              activeBeat?.persona && (
                <DraftingTypingBubble
                  persona={activeBeat.persona}
                  label={activeBeat.label}
                />
              )
            )}
          </section>
        )}

        {/* ACT IV: Live 8-App Relay (Inline External Preview Cards) */}
        {showActIV && (
          <section aria-label="Act IV live 8-app relay" className="space-y-3">
            <ActDivider
              title="ACT IV · LIVE 8-APP RELAY"
              accentClass="bg-amber-500/15 border-amber-500/25 text-amber-900 dark:bg-amber-400/12 dark:border-amber-400/30 dark:text-amber-300"
            />
            <ChainHopPreviewFeed
              runId={runId}
              promptText={promptText}
              verdictText={verdict}
              hops={hops}
              activeHopId={activeHopId}
              activeBeatLabel={
                activeBeat?.kind === "hop_transmitting" ? activeBeat.label : null
              }
              reroutes={reroutes}
              precedentLookup={precedentLookup}
            />
          </section>
        )}

        {/* Hostage Vault Lock / Sincerity Tribunal */}
        <HostageCard
          hostage={hostage}
          onSubmitApology={onSubmitApology}
          onRefuse={onRefuseApology}
          submitting={apologySubmitting}
          refusing={apologyRefusing}
        />

        {/* ACT V: Final Verdict + Bureaucracy Expense Receipt */}
        {verdict && (
          <section aria-label="Act V final verdict" className="space-y-3">
            <ActDivider
              title="ACT V · FINAL VERDICT"
              accentClass="bg-emerald-500/15 border-emerald-600/20 text-emerald-900 dark:bg-[#CCFF00]/12 dark:border-[#CCFF00]/30 dark:text-[#CCFF00]"
            />
            <FinalVerdictReceiptCard
              verdict={verdict}
              absurdityJustification={absurdityJustification}
              formalMemoMarkdown={formalMemoMarkdown}
              hops={hops}
              metrics={metrics}
              turnsCount={turns.length}
            />
          </section>
        )}

        <div ref={bottomSentinelRef} className="h-2" />
      </div>

      {/* Floating Smart Auto-Scroll Resume Pill */}
      <AnimatePresence>
        {hasUnseenBelow && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-none absolute bottom-4 inset-x-0 z-20 flex justify-center"
          >
            <button
              type="button"
              onClick={jumpToLive}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[#181615] text-white dark:bg-[#CCFF00] dark:text-[#08080A] px-4 py-1.5 text-xs font-bold shadow-md hover:scale-105 transition-transform cursor-pointer"
            >
              <ArrowDown size={13} weight="bold" aria-hidden="true" />
              <span>New activity below · Jump to live</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
