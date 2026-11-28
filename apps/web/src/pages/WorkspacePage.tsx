import { useCallback, useEffect, useRef, useState } from "react";
import {
  HourglassHigh,
  List,
  SlidersHorizontal,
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
  QuibbleSSEEvent,
  RunListResponse,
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

export function WorkspacePage() {
  const { params, navigate } = useRouter();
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
  const [promptText, setPromptText] = useState("");
  const [phase, setPhase] = useState<CommitteePhase>("idle");
  const [turns, setTurns] = useState<CommitteeMessageEvent[]>([]);
  const [envProof, setEnvProof] = useState<EnvProofAudit | null>(null);
  const [verification, setVerification] =
    useState<OsProofArtifactEvent | null>(null);
  const [hops, setHops] = useState<HopReceipt[]>([]);
  const [activeHopId, setActiveHopId] = useState<HopId | null>(null);
  const [hostage, setHostage] = useState<HostageState>(EMPTY_HOSTAGE);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [formalMemoMarkdown, setFormalMemoMarkdown] = useState<string | null>(
    null,
  );
  const [absurdityJustification, setAbsurdityJustification] = useState<
    string | null
  >(null);
  const [metrics, setMetrics] = useState<AbsurdityMetrics | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [submittingRun, setSubmittingRun] = useState(false);
  const [apologySubmitting, setApologySubmitting] = useState(false);
  const [apologyRefusing, setApologyRefusing] = useState(false);
  const [hurrySending, setHurrySending] = useState(false);

  const autoLaunchedKeyRef = useRef<string | null>(null);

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
      setActiveRunId(summary.runId);
      setPromptText(summary.prompt);
      setPhase(summary.phase);
      setTurns(summary.turns);
      setEnvProof(summary.envProof);
      setVerification(summary.verification);
      setHops(summary.hops);
      setHostage(summary.hostage);
      setVerdict(summary.oneLineVerdict);
      setFormalMemoMarkdown(summary.formalMemoMarkdown);
      setAbsurdityJustification(summary.absurdityJustification);
      setMetrics(summary.metrics);
      setSabotageStates(summary.sabotage);
      if (summary.sprites.length > 0) {
        setSprites(summary.sprites);
      }
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to load run snapshot",
      );
    }
  }, []);

  const handleStartRun = useCallback(
    async (prompt: string, email?: string) => {
      setSubmittingRun(true);
      setErrorBanner(null);
      setTurns([]);
      setEnvProof(null);
      setVerification(null);
      setHops([]);
      setActiveHopId(null);
      setHostage(EMPTY_HOSTAGE);
      setVerdict(null);
      setFormalMemoMarkdown(null);
      setAbsurdityJustification(null);
      setMetrics(null);
      setPromptText(prompt);
      setPhase("convening");

      try {
        const created = await createRun({ prompt, email });
        setActiveRunId(created.runId);
        navigate(`/app?run=${encodeURIComponent(created.runId)}`, {
          replace: true,
        });
        void refreshSidebarAndFleet();
      } catch (err) {
        setErrorBanner(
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
      void loadRunSnapshot(queryRun);
    }
  }, [activeRunId, handleStartRun, loadRunSnapshot, params]);

  // Connect SSE stream whenever activeRunId changes
  useEffect(() => {
    if (!activeRunId) {
      return;
    }

    void loadRunSnapshot(activeRunId);

    const disconnect = connectRunStream(activeRunId, (evt: QuibbleSSEEvent) => {
      switch (evt.type) {
        case "run:state":
          setPromptText(evt.prompt);
          setPhase(evt.phase);
          if (evt.phase === "completed" || evt.phase === "hostage_locked" || evt.phase === "restored" || evt.phase === "failed") {
            void refreshSidebarAndFleet();
          }
          break;

        case "committee:message":
          setTurns((prev) => {
            if (prev.some((t) => t.turnIndex === evt.turnIndex)) {
              return prev;
            }
            return [...prev, evt];
          });
          break;

        case "security:env_proof":
          setEnvProof(evt.proof);
          setFleetEnvProof(evt.proof);
          break;

        case "os:proof_artifact":
          setVerification(evt);
          break;

        case "chain:hop_start":
          setActiveHopId(evt.hopId);
          setInspectorTab("chain");
          break;

        case "chain:hop_receipt":
          setActiveHopId(null);
          setHops((prev) => {
            const filtered = prev.filter((h) => h.hopId !== evt.receipt.hopId);
            return [...filtered, evt.receipt].sort((a, b) => a.order - b.order);
          });
          break;

        case "chain:reroute":
          setActiveHopId(null);
          setHops((prev) => {
            const filtered = prev.filter((h) => h.hopId !== evt.receipt.hopId);
            return [...filtered, evt.receipt].sort((a, b) => a.order - b.order);
          });
          break;

        case "chaos:updated":
          setSabotageStates(evt.hops);
          break;

        case "hostage:locked":
          setHostage(evt.hostage);
          setVerdict(null);
          void refreshSidebarAndFleet();
          break;

        case "hostage:apology_graded":
          setHostage(evt.hostage);
          break;

        case "hostage:unlocked":
          setHostage(evt.hostage);
          setVerdict(evt.oneLineVerdict);
          void refreshSidebarAndFleet();
          break;

        case "hostage:restored":
          setHostage(evt.hostage);
          setVerdict(null);
          void refreshSidebarAndFleet();
          break;

        case "telemetry:update":
          setMetrics(evt.metrics);
          break;

        case "run:complete":
          setVerdict(evt.oneLineVerdict);
          setFormalMemoMarkdown(evt.formalMemoMarkdown);
          setAbsurdityJustification(evt.absurdityJustification);
          setMetrics(evt.metrics);
          void refreshSidebarAndFleet();
          break;

        case "run:error":
          setErrorBanner(evt.message);
          void refreshSidebarAndFleet();
          break;

        case "sprite:wake":
        case "precedent:lookup":
        case "heartbeat":
          break;
      }
    });

    return () => {
      disconnect();
    };
  }, [activeRunId, loadRunSnapshot, refreshSidebarAndFleet]);

  const handleNewCommittee = (): void => {
    setActiveRunId(null);
    setPromptText("");
    setPhase("idle");
    setTurns([]);
    setEnvProof(null);
    setVerification(null);
    setHops([]);
    setActiveHopId(null);
    setHostage(EMPTY_HOSTAGE);
    setVerdict(null);
    setFormalMemoMarkdown(null);
    setAbsurdityJustification(null);
    setMetrics(null);
    setErrorBanner(null);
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
      setErrorBanner(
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
      setHostage(res.hostage);
      if (res.decryptedVerdict) {
        setVerdict(res.decryptedVerdict);
        setPhase("completed");
      }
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
      setHostage(res.hostage);
      setPhase("restored");
      setVerdict(null);
      void refreshSidebarAndFleet();
    } catch (err) {
      setErrorBanner(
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

  const wastedSeconds = metrics
    ? (metrics.timeWastedMs / 1000).toFixed(1)
    : turns.length > 0
      ? ((turns[turns.length - 1]?.cumulativeTimeWastedMs ?? 0) / 1000).toFixed(1)
      : "0.0";
  const hopCount = hops.filter(
    (h) => h.status === "verified" || h.status === "rerouted",
  ).length;
  const spriteCount = Math.max(5, sprites.length);
  const executionModeLabel =
    sprites[0]?.executionMode === "multi-sprite"
      ? "multi-sprite"
      : "local-isolated";

  return (
    <div className="flex h-dvh w-full gap-3 overflow-hidden bg-[var(--quibble-canvas)] p-3">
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
        onSelectRun={(runId) => {
          setActiveRunId(runId);
          navigate(`/app?run=${encodeURIComponent(runId)}`);
        }}
        readySpritesCount={sprites.length || 5}
        executionModeLabel={executionModeLabel}
      />

      {/* Center Main Canvas */}
      <main className="flex min-w-0 flex-1 flex-col quibble-panel overflow-hidden">
        {/* Top Minimal Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--quibble-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl p-1.5 text-[var(--quibble-muted)] hover:bg-[var(--quibble-ivory)] lg:hidden cursor-pointer"
            >
              <List size={18} aria-hidden="true" />
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs font-semibold">
              <span>quibble Committee v1</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-[11px] font-mono-code text-[var(--quibble-muted)]">
              1 call refused -&gt; {spriteCount} Sprites · {hopCount}/8 hops ·{" "}
              {wastedSeconds}s wasted
            </span>

            {activeRunId &&
              phase !== "hostage_locked" &&
              phase !== "restored" &&
              hostage.status === "none" && (
                <button
                  type="button"
                  onClick={() => void handleHurryUp()}
                  disabled={hurrySending}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#be123c]/25 bg-[var(--quibble-blush)]/65 px-3 py-1 text-xs font-semibold text-[#9f1239] hover:bg-[var(--quibble-blush)] disabled:opacity-50 cursor-pointer"
                >
                  <HourglassHigh size={13} weight="bold" aria-hidden="true" />
                  <span>{hurrySending ? "Offending..." : "Hurry up"}</span>
                </button>
              )}

            <button
              type="button"
              onClick={() => setInspectorOpen((prev) => !prev)}
              aria-label="Toggle live inspector drawer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs font-medium hover:bg-[var(--quibble-canvas)] cursor-pointer"
            >
              <SlidersHorizontal size={14} weight="duotone" aria-hidden="true" />
              <span>Inspector</span>
            </button>
          </div>
        </header>

        {/* Workspace Main Feed / Orb Composer */}
        <RunFeed
          runId={activeRunId}
          promptText={promptText}
          phase={phase}
          turns={turns}
          envProof={envProof ?? (activeSection === "env-proof" ? fleetEnvProof : null)}
          verification={verification}
          hostage={hostage}
          verdict={verdict}
          formalMemoMarkdown={formalMemoMarkdown}
          absurdityJustification={absurdityJustification}
          hops={hops}
          metrics={metrics}
          errorBanner={errorBanner}
          submittingRun={submittingRun}
          onStartRun={handleStartRun}
          onSubmitApology={handleSubmitApology}
          onRefuseApology={handleRefuseApology}
          apologySubmitting={apologySubmitting}
          apologyRefusing={apologyRefusing}
          showEnvProofFocus={activeSection === "env-proof"}
        />
      </main>

      {/* Right Live Inspector Drawer */}
      <InspectorDrawer
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        activeTab={inspectorTab}
        onTabChange={setInspectorTab}
        receipts={hops}
        activeHopId={activeHopId}
        sabotageStates={sabotageStates}
        onToggleSabotage={handleToggleSabotage}
        sprites={sprites}
        envProof={envProof ?? fleetEnvProof}
        onRunEnvAudit={handleRunEnvAudit}
        auditingEnv={auditingEnv}
      />
    </div>
  );
}
