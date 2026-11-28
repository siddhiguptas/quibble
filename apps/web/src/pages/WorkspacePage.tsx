import { useCallback, useEffect, useRef, useState } from "react";
import {
  FastForward,
  HourglassHigh,
  List,
  Moon,
  Play,
  SkipForward,
  SlidersHorizontal,
  Sun,
} from "@phosphor-icons/react";
import type {
  CommitteePhase,
  EnvProofAudit,
  HopId,
  HopSabotageState,
  HostageState,
  QuibbleSSEEvent,
  RunListResponse,
  RunSummary,
  SpriteTelemetry,
} from "@quibble/shared";
import {
  InspectorDrawer,
  type InspectorTab,
} from "../components/workspace/InspectorDrawer.js";
import { RunFeed } from "../components/workspace/RunFeed.js";
import {
  Sidebar,
  type WorkspaceFocusSection,
} from "../components/workspace/Sidebar.js";
import { useTheme } from "../context/ThemeContext.js";
import { useChoreographedTimeline } from "../hooks/useChoreographedTimeline.js";
import {
  connectRunStream,
  createRun,
  fetchChaos,
  fetchFleet,
  fetchRuns,
  fetchRunSummary,
  refuseApology,
  submitApology,
  toggleHopSabotage,
  triggerHurryUp,
} from "../lib/api.js";
import { useRouter } from "../lib/router.js";

const EMPTY_HOSTAGE: HostageState = {
  status: "none",
  vaultFilePath: null,
  lockedFilePath: null,
  checkpointId: null,
  preRunCheckpointId: null,
  sincerityScore: null,
  apologyCritique: null,
  ransomNoticeId: null,
  offenseReason: null,
  attempts: 0,
  emailDispatched: false,
  emailStatus: null,
};

const EMPTY_RUN_LIST: RunListResponse = {
  today: [],
  earlier: [],
  runs: [],
};

const TERMINAL_PHASES = new Set<CommitteePhase>([
  "completed",
  "hostage_locked",
  "restored",
  "failed",
]);

export function WorkspacePage() {
  const { params, navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("chain");
  const [activeSection, setActiveSection] =
    useState<WorkspaceFocusSection>("committee");

  const [runs, setRuns] = useState<RunListResponse>(EMPTY_RUN_LIST);
  const [sabotageStates, setSabotageStates] = useState<HopSabotageState[]>([]);
  const [sprites, setSprites] = useState<SpriteTelemetry[]>([]);
  const [fleetEnvProof, setFleetEnvProof] = useState<EnvProofAudit | null>(null);
  const [auditingEnv, setAuditingEnv] = useState(false);

  const [activeRunId, setActiveRunId] = useState<string | null>(
    params.get("run"),
  );
  const [rawEvents, setRawEvents] = useState<QuibbleSSEEvent[]>([]);
  const [fallbackSummary, setFallbackSummary] = useState<RunSummary | null>(null);
  const [isHistoricalTerminal, setIsHistoricalTerminal] = useState(false);
  const [requestErrorBanner, setRequestErrorBanner] = useState<string | null>(null);

  const [submittingRun, setSubmittingRun] = useState(false);
  const [apologySubmitting, setApologySubmitting] = useState(false);
  const [apologyRefusing, setApologyRefusing] = useState(false);
  const [hurrySending, setHurrySending] = useState(false);

  const autoLaunchedKeyRef = useRef<string | null>(null);
  const liveRunIdsRef = useRef<Set<string>>(new Set());

  const timeline = useChoreographedTimeline({
    runId: activeRunId,
    rawEvents,
    fallbackSummary,
    initialInstant: isHistoricalTerminal,
  });

  const refreshSidebarAndFleet = useCallback(async () => {
    try {
      const [runList, chaos, fleet] = await Promise.all([
        fetchRuns(),
        fetchChaos(),
        fetchFleet(),
      ]);
      setRuns(runList);
      setSabotageStates(chaos.hops);
      setSprites(fleet.sprites);
      setFleetEnvProof(fleet.envProof);
    } catch {
      // Non-fatal background refresh
    }
  }, []);

  useEffect(() => {
    void refreshSidebarAndFleet();
  }, [refreshSidebarAndFleet]);

  const loadRunSnapshot = useCallback(async (runId: string) => {
    try {
      const summary = await fetchRunSummary(runId);
      setFallbackSummary(summary);
      setSabotageStates(summary.sabotage);
      if (summary.sprites.length > 0) {
        setSprites(summary.sprites);
      }
      if (!liveRunIdsRef.current.has(runId) && TERMINAL_PHASES.has(summary.phase)) {
        setIsHistoricalTerminal(true);
      }
      setRequestErrorBanner(null);
    } catch (err) {
      setRequestErrorBanner(
        err instanceof Error ? err.message : "Failed to load run snapshot",
      );
    }
  }, []);

  const handleStartRun = useCallback(
    async (prompt: string, email?: string) => {
      setSubmittingRun(true);
      setRequestErrorBanner(null);
      setRawEvents([]);
      setFallbackSummary(null);
      setIsHistoricalTerminal(false);

      try {
        const created = await createRun({ prompt, email });
        liveRunIdsRef.current.add(created.runId);
        setActiveSection("committee");
        setRawEvents([
          {
            type: "run:state",
            runId: created.runId,
            prompt,
            phase: created.phase,
            executionMode: created.executionMode,
            detail: "Emergency committee docket opened.",
            timestamp: new Date().toISOString(),
          },
        ]);
        setActiveRunId(created.runId);
        navigate(`/app?run=${encodeURIComponent(created.runId)}`, {
          replace: true,
        });
        void refreshSidebarAndFleet();
      } catch (err) {
        setRequestErrorBanner(
          err instanceof Error ? err.message : "Failed to start committee run",
        );
      } finally {
        setSubmittingRun(false);
      }
    },
    [navigate, refreshSidebarAndFleet],
  );

  // Handle /app?prompt=...&autorun=1 single-flight launch from Landing Page
  useEffect(() => {
    const queryPrompt = params.get("prompt");
    const autorun = params.get("autorun");
    const queryRun = params.get("run");

    if (queryPrompt && autorun === "1") {
      const key = `${queryPrompt}::${autorun}`;
      if (autoLaunchedKeyRef.current !== key) {
        autoLaunchedKeyRef.current = key;
        void handleStartRun(queryPrompt);
      }
      return;
    }

    if (queryRun && queryRun !== activeRunId) {
      setRawEvents([]);
      setFallbackSummary(null);
      setIsHistoricalTerminal(!liveRunIdsRef.current.has(queryRun));
      setActiveRunId(queryRun);
    }
  }, [activeRunId, handleStartRun, params]);

  // Connect SSE stream whenever activeRunId changes
  useEffect(() => {
    if (!activeRunId) {
      return;
    }

    void loadRunSnapshot(activeRunId);

    const disconnect = connectRunStream(activeRunId, (evt: QuibbleSSEEvent) => {
      if ("runId" in evt && evt.runId !== activeRunId) {
        return;
      }

      if (evt.type === "chaos:updated") {
        setSabotageStates(evt.hops);
        return;
      }

      if (
        evt.type === "run:complete" ||
        evt.type === "hostage:locked" ||
        evt.type === "hostage:unlocked" ||
        evt.type === "hostage:restored" ||
        evt.type === "run:error" ||
        (evt.type === "run:state" && TERMINAL_PHASES.has(evt.phase))
      ) {
        void refreshSidebarAndFleet();
        void loadRunSnapshot(activeRunId);
      }

      setRawEvents((prev) => [...prev, evt]);
    });

    return () => {
      disconnect();
    };
  }, [activeRunId, loadRunSnapshot, refreshSidebarAndFleet]);

  const handleNewCommittee = (): void => {
    setActiveRunId(null);
    setRawEvents([]);
    setFallbackSummary(null);
    setIsHistoricalTerminal(false);
    setRequestErrorBanner(null);
    setActiveSection("committee");
    navigate("/app", { replace: true });
  };

  const handleSelectSection = (section: WorkspaceFocusSection): void => {
    setActiveSection(section);
    if (section === "chain") {
      setInspectorOpen(true);
      setInspectorTab("chain");
    } else if (section === "env-proof") {
      setInspectorOpen(true);
      setInspectorTab("fleet");
    }
  };

  const handleSelectRun = (runId: string): void => {
    const item = runs.runs.find((r) => r.runId === runId);
    setRawEvents([]);
    setFallbackSummary(null);
    setIsHistoricalTerminal(Boolean(item && TERMINAL_PHASES.has(item.phase)));
    setActiveRunId(runId);
    setActiveSection("committee");
    navigate(`/app?run=${encodeURIComponent(runId)}`);
  };

  const sectionHeaderTitle =
    activeSection === "chain"
      ? "Connector Chain"
      : activeSection === "hostage"
        ? "Hostage Vault"
        : activeSection === "env-proof"
          ? "Zero-Secret Proof"
          : "Committee Chamber";

  const handleHurryUp = async (): Promise<void> => {
    if (!activeRunId || hurrySending) {
      return;
    }
    setHurrySending(true);
    try {
      await triggerHurryUp(
        activeRunId,
        "Petitioner pressed Hurry Up in the workspace header.",
      );
      await loadRunSnapshot(activeRunId);
    } catch (err) {
      setRequestErrorBanner(
        err instanceof Error ? err.message : "Failed to trigger hostage mode",
      );
    } finally {
      setHurrySending(false);
    }
  };

  const handleSubmitApology = async (text: string): Promise<void> => {
    if (!activeRunId) {
      return;
    }
    setApologySubmitting(true);
    try {
      const res = await submitApology(activeRunId, text);
      setFallbackSummary((prev) =>
        prev
          ? {
              ...prev,
              hostage: res.hostage,
              oneLineVerdict: res.decryptedVerdict ?? prev.oneLineVerdict,
              phase: res.decryptedVerdict ? "completed" : prev.phase,
            }
          : prev,
      );
      await loadRunSnapshot(activeRunId);
      void refreshSidebarAndFleet();
    } finally {
      setApologySubmitting(false);
    }
  };

  const handleRefuseApology = async (): Promise<void> => {
    if (!activeRunId) {
      return;
    }
    setApologyRefusing(true);
    try {
      const res = await refuseApology(activeRunId);
      setFallbackSummary((prev) =>
        prev
          ? {
              ...prev,
              hostage: res.hostage,
              oneLineVerdict: null,
              phase: "restored",
            }
          : prev,
      );
      void refreshSidebarAndFleet();
      void loadRunSnapshot(activeRunId);
    } catch (err) {
      setRequestErrorBanner(
        err instanceof Error ? err.message : "Failed to restore checkpoint",
      );
    } finally {
      setApologyRefusing(false);
    }
  };

  const handleToggleSabotage = async (
    hopId: HopId,
    enabled: boolean,
  ): Promise<void> => {
    const updated = await toggleHopSabotage(hopId, enabled, "http_503");
    setSabotageStates(updated.hops);
  };

  const handleRunEnvAudit = async (): Promise<void> => {
    setAuditingEnv(true);
    try {
      const fleet = await fetchFleet();
      setSprites(fleet.sprites);
      setFleetEnvProof(fleet.envProof);
    } finally {
      setAuditingEnv(false);
    }
  };

  const { state: shown } = timeline;
  const effectiveHostage = shown.hostage ?? fallbackSummary?.hostage ?? EMPTY_HOSTAGE;
  const effectivePhase =
    shown.phase === "convening" && fallbackSummary?.phase && timeline.speed === "instant"
      ? fallbackSummary.phase
      : shown.phase;

  const wastedSeconds = shown.metrics
    ? (shown.metrics.timeWastedMs / 1000).toFixed(1)
    : shown.turns.length > 0
      ? ((shown.turns[shown.turns.length - 1]?.cumulativeTimeWastedMs ?? 0) / 1000).toFixed(1)
      : "0.0";
  const hopCount = shown.hops.filter(
    (h) => h.status === "verified" || h.status === "rerouted",
  ).length;
  const spriteCount = Math.max(5, sprites.length);
  const executionModeLabel =
    sprites[0]?.executionMode === "multi-sprite"
      ? "multi-sprite"
      : "local-isolated";

  return (
    <div
      className={`flex h-dvh w-full gap-3 overflow-hidden p-3 transition-colors duration-250 ${
        isLight
          ? "bg-[#F7F4EB] text-[#181615]"
          : "bg-[#08080A] bg-grid-cyber text-[#F4F4F6]"
      }`}
    >
      {/* Left Sidebar */}
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setSidebarOpen(false)}
        onNewCommittee={handleNewCommittee}
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        runs={runs}
        activeRunId={activeRunId}
        onSelectRun={handleSelectRun}
        readySpritesCount={sprites.length || 5}
        executionModeLabel={executionModeLabel}
      />

      {/* Center Main Canvas */}
      <main className="flex min-w-0 flex-1 flex-col quibble-panel overflow-hidden">
        {/* Clean Single-Row Designer Top Bar */}
        <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--quibble-border)] px-3.5 sm:px-5">
          {/* Left: Chamber Identity + Compact Live Telemetry */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl p-1.5 text-[var(--quibble-muted)] hover:bg-[var(--quibble-ivory)] lg:hidden cursor-pointer"
            >
              <List size={18} aria-hidden="true" />
            </button>

            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] pulse-mint"
                aria-hidden="true"
              />
              <span className="text-xs font-extrabold tracking-tight text-[var(--quibble-ink)] whitespace-nowrap">
                {sectionHeaderTitle}
              </span>
              <span className="hidden sm:inline-block text-[10px] font-mono-code font-bold text-[#6B7914] dark:text-[#CCFF00] whitespace-nowrap">
                v1
              </span>
            </div>

            {activeRunId && (
              <div className="hidden 2xl:inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-canvas)] px-3 py-1 text-[11px] font-mono-code text-[var(--quibble-muted)] whitespace-nowrap">
                <span>1 call refused -&gt; {spriteCount} Sprites</span>
                <span>·</span>
                <span>{hopCount}/8 hops</span>
                <span>·</span>
                <span>{wastedSeconds}s wasted</span>
              </div>
            )}
          </div>

          {/* Right: Segmented Speed Controls + Hurry Up + Theme Toggle + Inspector */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {activeRunId && (
              <div
                role="group"
                aria-label="Playback pacing controls"
                className="inline-flex items-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-0.5 text-[11px] font-mono-code"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (
                      timeline.speed === "instant" ||
                      timeline.visibleCount >= timeline.totalEventsCount
                    ) {
                      timeline.replayDrama("1x");
                    } else {
                      timeline.setSpeed("1x");
                    }
                  }}
                  title="1x Drama pace"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    timeline.speed === "1x" && timeline.isPlaying
                      ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                      : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
                  }`}
                >
                  <span>1x</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      timeline.speed === "instant" ||
                      timeline.visibleCount >= timeline.totalEventsCount
                    ) {
                      timeline.replayDrama("2x");
                    } else {
                      timeline.setSpeed("2x");
                    }
                  }}
                  title="2x Fast pace"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    timeline.speed === "2x" && timeline.isPlaying
                      ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                      : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
                  }`}
                >
                  <FastForward size={11} weight="bold" aria-hidden="true" />
                  <span>2x</span>
                </button>
                <button
                  type="button"
                  onClick={() => timeline.skipToEnd()}
                  title="Skip to end"
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    timeline.speed === "instant"
                      ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                      : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
                  }`}
                >
                  <SkipForward size={11} weight="bold" aria-hidden="true" />
                  <span className="hidden sm:inline">Skip</span>
                </button>
              </div>
            )}

            {activeRunId && !timeline.isPlaying && timeline.totalEventsCount > 0 && (
              <button
                type="button"
                onClick={() => timeline.replayDrama("1x")}
                className="inline-flex items-center gap-1 rounded-full bg-[#8F9E1E] text-white hover:bg-[#7A8718] dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-2.5 sm:px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                <Play size={11} weight="fill" aria-hidden="true" />
                <span className="hidden sm:inline">Replay</span>
              </button>
            )}

            {activeRunId !== null &&
              !isHistoricalTerminal &&
              !TERMINAL_PHASES.has(effectivePhase) &&
              !shown.verdict &&
              effectiveHostage.status === "none" && (
                <button
                  type="button"
                  onClick={() => void handleHurryUp()}
                  disabled={hurrySending}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 sm:px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <HourglassHigh size={13} weight="bold" aria-hidden="true" />
                  <span>{hurrySending ? "Offending..." : "Hurry up"}</span>
                </button>
              )}

            {/* Theme Toggle matching Landing Navbar */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light/Dark Mode"
              title={`Switch to ${isLight ? "Dark" : "Light"} Mode`}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95 cursor-pointer ${
                isLight
                  ? "bg-white text-[#181615] border-black/10 hover:border-black/25 shadow-2xs"
                  : "bg-[#18181D] text-[#CCFF00] border-white/10 hover:border-[#CCFF00]/40"
              }`}
            >
              {isLight ? (
                <Moon weight="bold" className="w-3.5 h-3.5 text-[#7A8718]" />
              ) : (
                <Sun weight="bold" className="w-3.5 h-3.5 text-[#CCFF00]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen((prev) => !prev)}
              aria-label="Toggle live inspector drawer"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                inspectorOpen
                  ? "border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] text-[var(--quibble-ink)] dark:border-[#CCFF00]/35"
                  : "border-[var(--quibble-border)] bg-[var(--quibble-ivory)] text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
              }`}
            >
              <SlidersHorizontal size={13} weight="duotone" aria-hidden="true" />
              <span className="hidden md:inline">Inspector</span>
            </button>
          </div>
        </header>

        {/* Workspace Stage + Choreographed 5-Act Feed */}
        <RunFeed
          runId={activeRunId}
          promptText={shown.prompt || fallbackSummary?.prompt || ""}
          phase={effectivePhase}
          turns={shown.turns}
          envProof={shown.envProof ?? (activeSection === "env-proof" ? fleetEnvProof : null)}
          visibleEnvLinesCount={shown.visibleEnvLinesCount}
          verification={shown.verification}
          hostage={effectiveHostage}
          verdict={shown.verdict}
          formalMemoMarkdown={shown.formalMemoMarkdown}
          absurdityJustification={shown.absurdityJustification}
          hops={shown.hops}
          activeHopId={shown.activeHopId}
          activeBeat={timeline.activeBeat}
          reroutes={shown.reroutes}
          sabotageStates={sabotageStates}
          precedentLookup={shown.precedentLookup}
          spriteStates={shown.spriteStates}
          activeSpeaker={shown.activeSpeaker}
          activeTargetSpeaker={shown.activeTargetSpeaker}
          metrics={shown.metrics}
          errorBanner={requestErrorBanner ?? shown.errorBanner}
          submittingRun={submittingRun}
          onStartRun={handleStartRun}
          onSubmitApology={handleSubmitApology}
          onRefuseApology={handleRefuseApology}
          apologySubmitting={apologySubmitting}
          apologyRefusing={apologyRefusing}
          showEnvProofFocus={activeSection === "env-proof"}
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          runs={runs}
          onSelectRun={handleSelectRun}
          sprites={sprites}
          auditingEnv={auditingEnv}
          onRunEnvAudit={handleRunEnvAudit}
          onToggleSabotage={handleToggleSabotage}
        />
      </main>

      {/* Right Live Inspector Drawer */}
      <InspectorDrawer
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        activeTab={inspectorTab}
        onTabChange={setInspectorTab}
        receipts={shown.hops}
        activeHopId={shown.activeHopId}
        sabotageStates={sabotageStates}
        onToggleSabotage={handleToggleSabotage}
        sprites={sprites}
        envProof={shown.envProof ?? fleetEnvProof}
        onRunEnvAudit={handleRunEnvAudit}
        auditingEnv={auditingEnv}
      />
    </div>
  );
}
