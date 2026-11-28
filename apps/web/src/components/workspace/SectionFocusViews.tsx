import {
  ArrowRight,
  ArrowsClockwise,
  ChatCenteredText,
  CheckCircle,
  Cpu,
  Database,
  EnvelopeSimple,
  FileText,
  Fire,
  GithubLogo,
  Link as LinkIcon,
  LockOpen,
  LockSimple,
  PaperPlaneTilt,
  Play,
  ShieldCheck,
  TerminalWindow,
  WarningOctagon,
} from "@phosphor-icons/react";
import type {
  EnvProofAudit,
  HopId,
  HopReceipt,
  HopSabotageState,
  HostageState,
  PersonaId,
  PrecedentEntry,
  RunListItem,
  RunListResponse,
  SpriteTelemetry,
} from "@quibble/shared";
import type { TimelineRerouteNotice } from "../../hooks/useChoreographedTimeline.js";
import { Mascot } from "../mascots/Mascot.js";
import { ChainHopPreviewFeed, SecurityEnvProofCard } from "./ActCards.js";
import { HostageCard } from "./HostageCard.js";

const PIPELINE_BLUEPRINT: ReadonlyArray<{
  readonly hopId: HopId;
  readonly order: number;
  readonly provider: string;
  readonly title: string;
  readonly detail: string;
  readonly accentClass: string;
  readonly icon: typeof EnvelopeSimple;
}> = [
  {
    hopId: "intake-verify",
    order: 1,
    provider: "AgentMail / Web",
    title: "Intake Docket Certification",
    detail: "Reads inbox message reference via Fly Gateway & stamps docket.",
    accentClass: "text-[#7A8718] dark:text-[#CCFF00]",
    icon: EnvelopeSimple,
  },
  {
    hopId: "llm-consensus",
    order: 2,
    provider: "Groq / Ollama / OpenRouter",
    title: "LLM Transcript Hash Seal",
    detail: "Cross-verifies persisted debate turns against cryptographic digest.",
    accentClass: "text-[#2563EB] dark:text-blue-400",
    icon: Cpu,
  },
  {
    hopId: "pinecone-precedent",
    order: 3,
    provider: "Pinecone",
    title: "Semantic Grudge Memory",
    detail: "Upserts vector doc and verifies namespace count via describe_index_stats.",
    accentClass: "text-[#059669] dark:text-[#2AD17E]",
    icon: Database,
  },
  {
    hopId: "github-open-issue",
    order: 4,
    provider: "GitHub Issues",
    title: "Open Public Record Issue",
    detail: "Files official parliamentary docket Issue & verifies GET state=open.",
    accentClass: "text-[#181615] dark:text-zinc-200",
    icon: GithubLogo,
  },
  {
    hopId: "github-notarize-gist",
    order: 5,
    provider: "GitHub Gists / Comments",
    title: "Notarize 1-Page Decision Memo",
    detail: "Archives signed committee memo & verifies read-back checksum.",
    accentClass: "text-[#7C4DFF] dark:text-purple-400",
    icon: FileText,
  },
  {
    hopId: "slack-bot-decree",
    order: 6,
    provider: "Slack Bot",
    title: "Broadcast Executive Decree",
    detail: "Posts to #quibble-committee & fetches permalink via Fly Gateway.",
    accentClass: "text-[#DB2777] dark:text-pink-400",
    icon: ChatCenteredText,
  },
  {
    hopId: "slack-user-audit",
    order: 7,
    provider: "Slack User",
    title: "Independent Human Account Audit",
    detail: "Queries conversations.history + auth.test using independent OAuth connector.",
    accentClass: "text-[#EA580C] dark:text-orange-400",
    icon: CheckCircle,
  },
  {
    hopId: "agentmail-deliver-and-close",
    order: 8,
    provider: "AgentMail + GitHub Seal",
    title: "Deliver Verdict & Close Issue",
    detail: "Dispatches final 1-line email, verifies delivery GET, and closes Issue.",
    accentClass: "text-[#B45309] dark:text-[#FFD84D]",
    icon: PaperPlaneTilt,
  },
];

export function ConnectorChainSectionView({
  runId,
  promptText,
  verdict,
  hops,
  activeHopId,
  reroutes,
  sabotageStates,
  precedentLookup,
  submittingRun,
  onToggleSabotage,
  onRunPipelineDemo,
  onBackToCommittee,
}: {
  readonly runId: string | null;
  readonly promptText: string;
  readonly verdict: string | null;
  readonly hops: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly reroutes: readonly TimelineRerouteNotice[];
  readonly sabotageStates: readonly HopSabotageState[];
  readonly precedentLookup: {
    readonly source: "pinecone" | "local_ledger";
    readonly matches: readonly PrecedentEntry[];
  } | null;
  readonly submittingRun: boolean;
  readonly onToggleSabotage: (hopId: HopId, enabled: boolean) => Promise<void>;
  readonly onRunPipelineDemo: () => Promise<void>;
  readonly onBackToCommittee: () => void;
}) {
  const receiptByHop = new Map<HopId, HopReceipt>();
  for (const r of hops) {
    receiptByHop.set(r.hopId, r);
  }
  const sabotageByHop = new Map<HopId, HopSabotageState>();
  for (const s of sabotageStates) {
    sabotageByHop.set(s.hopId, s);
  }

  const verifiedCount = hops.filter(
    (h) => h.status === "verified" || h.status === "rerouted",
  ).length;
  const armedSabotages = sabotageStates.filter((s) => s.enabled).length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] p-4 sm:p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <Mascot variant="relay" size={48} trackMouse={true} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C8DCFF]/70 dark:bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-mono-code font-bold uppercase text-blue-900 dark:text-blue-300">
                <LinkIcon size={11} weight="bold" aria-hidden="true" />
                8-Hop Verified Contraption
              </span>
              {armedSabotages > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-rose-700 dark:text-rose-300">
                  {armedSabotages} chaos 503 armed
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--quibble-ink)]">
              Fly.io Connector Gateway Pipeline ({verifiedCount}/8 Verified)
            </h2>
            <p className="text-xs text-[var(--quibble-muted)]">
              Every step runs write -&gt; immediate read-back verification through Fly Gateway with zero secrets on disk.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {runId && (
            <button
              type="button"
              onClick={onBackToCommittee}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-3.5 py-2 text-xs font-semibold text-[var(--quibble-ink)] hover:bg-[var(--quibble-canvas)] cursor-pointer"
            >
              <span>Committee Room</span>
            </button>
          )}
          <button
            type="button"
            disabled={submittingRun}
            onClick={() => void onRunPipelineDemo()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#181615] text-white hover:bg-neutral-800 dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-4 py-2 text-xs font-black uppercase tracking-wider disabled:opacity-60 transition-all cursor-pointer"
          >
            <Play size={12} weight="fill" aria-hidden="true" />
            <span>{submittingRun ? "Launching..." : "Test 8-Hop Run"}</span>
          </button>
        </div>
      </div>

      {/* Live Run Receipts + Interactive "Verify Live via Gateway" if present */}
      {runId && hops.length > 0 && (
        <section aria-label="Active run 8-hop live receipts" className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--quibble-muted)]">
              Live External Receipts · Docket {runId}
            </h3>
            <span className="text-xs font-mono-code text-[var(--quibble-muted)] truncate max-w-xs">
              &ldquo;{promptText}&rdquo;
            </span>
          </div>
          <ChainHopPreviewFeed
            runId={runId}
            promptText={promptText}
            verdictText={verdict}
            hops={hops}
            activeHopId={activeHopId}
            activeBeatLabel={null}
            reroutes={reroutes}
            precedentLookup={precedentLookup}
          />
        </section>
      )}

      {/* 8-Hop Blueprint + Inline Chaos Sabotage Matrix */}
      <section aria-label="8-hop architecture blueprint" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--quibble-muted)]">
            Pipeline Architecture &amp; Live Chaos Controls
          </h3>
          <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
            Article 9 rerouting active
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {PIPELINE_BLUEPRINT.map((step) => {
            const Icon = step.icon;
            const receipt = receiptByHop.get(step.hopId);
            const sabotaged = sabotageByHop.get(step.hopId)?.enabled ?? false;
            return (
              <div
                key={step.hopId}
                className={`rounded-2xl border p-3.5 transition-all ${
                  sabotaged
                    ? "border-rose-500/40 bg-rose-500/8 dark:bg-rose-500/12"
                    : receipt?.status === "verified"
                      ? "border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)]"
                      : "border-[var(--quibble-border)] bg-[var(--quibble-ivory)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]">
                      <Icon size={17} weight="duotone" className={step.accentClass} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                          0{step.order}
                        </span>
                        <span className="text-xs font-bold text-[var(--quibble-ink)] truncate">
                          {step.title}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                        {step.provider}
                        {receipt ? ` · ${receipt.latencyMs}ms` : ""}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-mono-code font-semibold ${
                      receipt?.status === "verified"
                        ? "bg-emerald-500/15 text-emerald-800 dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]"
                        : receipt?.status === "rerouted"
                          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          : sabotaged
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                            : "bg-[var(--quibble-canvas)] text-[var(--quibble-muted)]"
                    }`}
                  >
                    {receipt ? receipt.status : sabotaged ? "503 armed" : "standby"}
                  </span>
                </div>

                <p className="mt-2 text-xs text-[var(--quibble-muted)] leading-snug">
                  {receipt?.readBackSnippet ?? step.detail}
                </p>

                <div className="mt-2.5 pt-2 border-t border-[var(--quibble-border)] flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                    Force 503 Failover
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sabotaged}
                    onClick={() => void onToggleSabotage(step.hopId, !sabotaged)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      sabotaged
                        ? "border-rose-600 bg-rose-500"
                        : "border-[var(--quibble-border-strong)] bg-[var(--quibble-canvas)]"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        sabotaged ? "translate-x-4" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function HostageVaultSectionView({
  activeRunId,
  activeHostage,
  runs,
  submittingRun,
  apologySubmitting,
  apologyRefusing,
  onSelectRunForTribunal,
  onTriggerDemoHostage,
  onSubmitApology,
  onRefuseApology,
}: {
  readonly activeRunId: string | null;
  readonly activeHostage: HostageState;
  readonly runs: RunListResponse;
  readonly submittingRun: boolean;
  readonly apologySubmitting: boolean;
  readonly apologyRefusing: boolean;
  readonly onSelectRunForTribunal: (runId: string) => void;
  readonly onTriggerDemoHostage: () => Promise<void>;
  readonly onSubmitApology: (text: string) => Promise<void>;
  readonly onRefuseApology: () => Promise<void>;
}) {
  const vaultedRuns = runs.runs.filter(
    (r) =>
      r.hostageStatus !== "none" ||
      r.impatienceDetected ||
      r.phase === "hostage_locked" ||
      r.phase === "restored",
  );
  const lockedCount = vaultedRuns.filter(
    (r) => r.hostageStatus === "locked" || r.hostageStatus === "apology_rejected",
  ).length;
  const restoredCount = vaultedRuns.filter(
    (r) => r.hostageStatus === "checkpoint_restored" || r.phase === "restored",
  ).length;
  const unlockedCount = vaultedRuns.filter(
    (r) => r.hostageStatus === "decrypted",
  ).length;

  const renderBadge = (item: RunListItem) => {
    if (item.hostageStatus === "locked" || item.hostageStatus === "apology_rejected") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-white">
          <LockSimple size={11} weight="bold" aria-hidden="true" />
          locked
        </span>
      );
    }
    if (item.hostageStatus === "checkpoint_restored" || item.phase === "restored") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-amber-800 dark:text-amber-300">
          <WarningOctagon size={11} weight="bold" aria-hidden="true" />
          checkpoint restored
        </span>
      );
    }
    if (item.hostageStatus === "decrypted") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-600/20 dark:border-[#CCFF00]/30 dark:bg-[#CCFF00]/15 px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-emerald-800 dark:text-[#CCFF00]">
          <LockOpen size={11} weight="bold" aria-hidden="true" />
          unlocked
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--quibble-canvas)] border border-[var(--quibble-border)] px-2.5 py-0.5 text-[10px] font-mono-code text-[var(--quibble-muted)]">
        {item.phase}
      </span>
    );
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-rose-500/25 bg-gradient-to-br from-rose-50/75 via-[#FDFBF7] to-[#FFFFFF] dark:from-[#1A0D12] dark:via-[#121216] dark:to-[#0A0A0D] p-4 sm:p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <Mascot variant="dread" size={50} trackMouse={true} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-mono-code font-bold uppercase text-white">
                <LockSimple size={11} weight="bold" aria-hidden="true" />
                AES-256-GCM Hostage Vault
              </span>
              <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                {lockedCount} locked · {restoredCount} restored · {unlockedCount} pardoned
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--quibble-ink)]">
              Hostage Vault &amp; Sincerity Tribunal
            </h2>
            <p className="text-xs text-[var(--quibble-muted)]">
              Rushing the committee encrypts the verdict on Sprite disk and snapshots the VM until you apologize sincerely (&gt;=70/100) or restore the checkpoint.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={submittingRun}
          onClick={() => void onTriggerDemoHostage()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black uppercase tracking-wider disabled:opacity-60 transition-colors cursor-pointer"
        >
          <Fire size={13} weight="bold" aria-hidden="true" />
          <span>{submittingRun ? "Locking..." : "Trigger Hostage Lock"}</span>
        </button>
      </div>

      {/* Interactive Tribunal for Selected Hostage Run */}
      {activeRunId && activeHostage.status !== "none" && (
        <HostageCard
          hostage={activeHostage}
          onSubmitApology={onSubmitApology}
          onRefuse={onRefuseApology}
          submitting={apologySubmitting}
          refusing={apologyRefusing}
        />
      )}

      {/* Historical & Active Vault Entries */}
      <section aria-label="Vaulted hostage dockets" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--quibble-muted)]">
            Detained &amp; Audited Dockets ({vaultedRuns.length})
          </h3>
          <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
            Click a docket to apologize or inspect rollback
          </span>
        </div>

        {vaultedRuns.length === 0 ? (
          <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[var(--quibble-ink)]">
              No insulted committees recorded yet.
            </p>
            <p className="text-xs text-[var(--quibble-muted)] max-w-md mx-auto">
              Tell quibble to &ldquo;hurry up&rdquo; or click Trigger Hostage Lock above to see AES-256-GCM encryption and Fly Sprite checkpoints in action.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {vaultedRuns.map((item) => {
              const isSelected = item.runId === activeRunId;
              const isLocked =
                item.hostageStatus === "locked" ||
                item.hostageStatus === "apology_rejected";
              return (
                <button
                  key={item.runId}
                  type="button"
                  onClick={() => onSelectRunForTribunal(item.runId)}
                  className={`w-full flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    isSelected
                      ? "border-rose-500/45 bg-rose-500/8 dark:bg-rose-500/12 shadow-xs"
                      : "border-[var(--quibble-border)] bg-[var(--quibble-paper)] hover:border-[var(--quibble-border-strong)]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {renderBadge(item)}
                      <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                        {item.runId}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--quibble-ink)] truncate">
                      {item.prompt}
                    </p>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs font-semibold text-[var(--quibble-ink)]">
                    <span>{isLocked ? "Open Tribunal & Apologize" : "Inspect Record"}</span>
                    <ArrowRight size={12} weight="bold" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function EnvProofSectionView({
  envProof,
  sprites,
  auditingEnv,
  onRunEnvAudit,
}: {
  readonly envProof: EnvProofAudit | null;
  readonly sprites: readonly SpriteTelemetry[];
  readonly auditingEnv: boolean;
  readonly onRunEnvAudit: () => Promise<void>;
}) {
  const totalLines = envProof ? envProof.commandOutput.split(/\r?\n/).length : 0;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-emerald-600/25 bg-[var(--quibble-ivory)] dark:border-[#CCFF00]/25 p-4 sm:p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <Mascot variant="slouch" size={48} trackMouse={true} />
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 dark:bg-[#CCFF00]/15 px-2.5 py-0.5 text-[10px] font-mono-code font-bold uppercase text-emerald-800 dark:text-[#CCFF00] mb-0.5">
              <ShieldCheck size={11} weight="bold" aria-hidden="true" />
              Zero Keys on Disk · Hardware Proof
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--quibble-ink)]">
              Live MicroVM Environment &amp; Fleet Proof
            </h2>
            <p className="text-xs text-[var(--quibble-muted)]">
              Inspects live environment variables, ~/.ssh, and ~/.config inside the isolated Firecracker Sprite.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onRunEnvAudit()}
          disabled={auditingEnv}
          className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-[#181615] text-white hover:bg-neutral-800 dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-4 py-2 text-xs font-black uppercase tracking-wider disabled:opacity-60 transition-all cursor-pointer"
        >
          <ArrowsClockwise
            size={13}
            weight="bold"
            className={auditingEnv ? "animate-spin shrink-0" : "shrink-0"}
            aria-hidden="true"
          />
          <span>{auditingEnv ? "Auditing..." : "Run Live Env Audit"}</span>
        </button>
      </div>

      {/* Live Shell Exfiltration Terminal */}
      <SecurityEnvProofCard proof={envProof} visibleLinesCount={totalLines} />

      {/* Scanned Keys + Sprite Roster */}
      {envProof && (
        <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-4">
          <div className="flex items-center gap-2 mb-2">
            <TerminalWindow
              size={15}
              weight="duotone"
              className="text-[#7A8718] dark:text-[#CCFF00]"
              aria-hidden="true"
            />
            <h3 className="text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--quibble-ink)]">
              {envProof.checkedKeys.length} Scanned Environment Keys
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {envProof.checkedKeys.map((key) => (
              <span
                key={key}
                className="rounded-lg border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-2 py-0.5 text-[10px] font-mono-code text-[var(--quibble-muted)]"
              >
                {key}
              </span>
            ))}
          </div>
        </div>
      )}

      <section aria-label="Isolated Sprite microVM fleet" className="space-y-2.5">
        <h3 className="px-1 text-xs font-mono-code font-bold uppercase tracking-wider text-[var(--quibble-muted)]">
          Isolated Sprite Fleet ({sprites.length})
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {sprites.map((sprite) => {
            const personaForSprite: PersonaId =
              sprite.persona === "worker"
                ? "slouch"
                : sprite.persona === "core"
                  ? "quibble"
                  : sprite.persona;
            return (
              <div
                key={sprite.spriteName}
                className="flex items-center gap-3 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3.5"
              >
                <Mascot variant={personaForSprite} size={34} trackMouse={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold font-mono-code text-[var(--quibble-ink)] truncate">
                      {sprite.spriteName}
                    </span>
                    <span className="rounded-full bg-[var(--quibble-canvas)] border border-[var(--quibble-border)] px-2 py-0.5 text-[10px] font-mono-code text-[var(--quibble-ink)]">
                      {sprite.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] font-mono-code text-[var(--quibble-muted)] truncate">
                    {sprite.executionMode}
                    {sprite.lastLatencyMs !== null ? ` · ${sprite.lastLatencyMs}ms` : ""}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
