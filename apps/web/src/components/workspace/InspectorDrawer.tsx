import { useState } from "react";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CheckCircle,
  Cpu,
  Link as LinkIcon,
  ShieldCheck,
  SlidersHorizontal,
  Warning,
  WarningOctagon,
  X,
} from "@phosphor-icons/react";
import type {
  EnvProofAudit,
  HopId,
  HopReceipt,
  HopSabotageState,
  PersonaId,
  SpriteTelemetry,
} from "@quibble/shared";
import { Mascot } from "../mascots/Mascot.js";

const DEFAULT_HOPS_META: ReadonlyArray<{
  readonly hopId: HopId;
  readonly order: number;
  readonly provider: string;
  readonly title: string;
}> = [
  { hopId: "intake-verify", order: 1, provider: "agentmail", title: "Intake Docket Verification" },
  { hopId: "llm-consensus", order: 2, provider: "groq / ollama / openrouter", title: "LLM Transcript Hash Seal" },
  { hopId: "pinecone-precedent", order: 3, provider: "pinecone", title: "Pinecone Precedent Upsert" },
  { hopId: "github-open-issue", order: 4, provider: "github", title: "GitHub Public Record Open" },
  { hopId: "github-notarize-gist", order: 5, provider: "github", title: "Notarize 1-Page Memo via GitHub Gist" },
  { hopId: "slack-bot-decree", order: 6, provider: "slack_bot", title: "Slack Bot Executive Decree" },
  { hopId: "slack-user-audit", order: 7, provider: "slack", title: "Slack User History Audit" },
  { hopId: "agentmail-deliver-and-close", order: 8, provider: "agentmail", title: "AgentMail Deliver & GitHub Seal" },
];

export type InspectorTab = "chain" | "fleet";

export interface InspectorDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly activeTab: InspectorTab;
  readonly onTabChange: (tab: InspectorTab) => void;
  readonly receipts: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly sabotageStates: readonly HopSabotageState[];
  readonly onToggleSabotage: (hopId: HopId, enabled: boolean) => Promise<void>;
  readonly sprites: readonly SpriteTelemetry[];
  readonly envProof: EnvProofAudit | null;
  readonly onRunEnvAudit: () => Promise<void>;
  readonly auditingEnv: boolean;
}

function HopStatusBadge({ status }: { readonly status: HopReceipt["status"] }) {
  if (status === "verified") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-600/20 dark:border-[#CCFF00]/30 dark:bg-[#CCFF00]/12 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-emerald-800 dark:text-[#CCFF00]">
        <CheckCircle size={11} weight="bold" aria-hidden="true" />
        verified
      </span>
    );
  }
  if (status === "rerouted") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-amber-800 dark:text-amber-300">
        <Warning size={11} weight="bold" aria-hidden="true" />
        rerouted
      </span>
    );
  }
  if (status === "skipped_unconfigured") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--quibble-canvas)] px-2 py-0.5 text-[10px] font-mono-code font-medium text-[var(--quibble-muted)]">
        skipped
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-rose-700 dark:text-rose-300">
        <WarningOctagon size={11} weight="bold" aria-hidden="true" />
        failed
      </span>
    );
  }
  if (status === "writing" || status === "verifying") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-blue-700 dark:text-blue-300">
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--quibble-border)] px-2 py-0.5 text-[10px] font-mono-code text-[var(--quibble-muted)]">
      pending
    </span>
  );
}

export function InspectorDrawer({
  open,
  onClose,
  activeTab,
  onTabChange,
  receipts,
  activeHopId,
  sabotageStates,
  onToggleSabotage,
  sprites,
  envProof,
  onRunEnvAudit,
  auditingEnv,
}: InspectorDrawerProps) {
  const [togglingHop, setTogglingHop] = useState<HopId | null>(null);
  const [showCheckedKeys, setShowCheckedKeys] = useState(false);

  if (!open) {
    return null;
  }

  const receiptByHop = new Map<HopId, HopReceipt>();
  for (const r of receipts) {
    receiptByHop.set(r.hopId, r);
  }

  const sabotageByHop = new Map<HopId, HopSabotageState>();
  for (const s of sabotageStates) {
    sabotageByHop.set(s.hopId, s);
  }

  return (
    <aside
      aria-label="Live inspector drawer"
      className="fixed inset-y-3 right-3 z-40 flex w-[328px] shrink-0 flex-col quibble-ivory-panel p-3.5 shadow-xl xl:static xl:shadow-none"
    >
      {/* Header + Segmented Pill Tabs */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--quibble-border)]">
        <div className="flex rounded-full bg-[var(--quibble-canvas)] p-1 border border-[var(--quibble-border)] flex-1">
          <button
            type="button"
            onClick={() => onTabChange("chain")}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "chain"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            <LinkIcon size={13} weight="bold" aria-hidden="true" />
            <span>Chaos &amp; Hops</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange("fleet")}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "fleet"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            <Cpu size={13} weight="duotone" aria-hidden="true" />
            <span>Fleet &amp; Env</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector drawer"
          className="rounded-xl p-1.5 text-[var(--quibble-muted)] hover:bg-[var(--quibble-paper)] xl:hidden cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 overflow-y-auto pt-3 pr-0.5 space-y-2.5">
        {activeTab === "chain" ? (
          <>
            <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3 text-xs text-[var(--quibble-muted)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal size={14} weight="duotone" aria-hidden="true" />
                <span>Toggle Sabotage to force 503 failover</span>
              </div>
            </div>

            {DEFAULT_HOPS_META.map((hop) => {
              const receipt = receiptByHop.get(hop.hopId);
              const sabotage = sabotageByHop.get(hop.hopId);
              const isActive = activeHopId === hop.hopId && !receipt;
              const status: HopReceipt["status"] =
                receipt?.status ?? (isActive ? "writing" : "pending");
              const sabotaged = sabotage?.enabled ?? false;

              return (
                <div
                  key={hop.hopId}
                  className={`rounded-2xl border p-2.5 transition-all ${
                    sabotaged
                      ? "border-rose-500/40 bg-rose-500/8 dark:bg-rose-500/12"
                      : isActive
                        ? "border-blue-500/50 bg-blue-500/8 dark:border-[#CCFF00]/45 dark:bg-[#CCFF00]/8 shadow-xs"
                        : "border-[var(--quibble-border)] bg-[var(--quibble-paper)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                          0{hop.order}
                        </span>
                        <span className="text-xs font-bold truncate text-[var(--quibble-ink)]">
                          {hop.title}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                        {hop.provider}
                        {receipt ? ` · ${receipt.latencyMs}ms` : ""}
                        {receipt?.proofHash ? ` · #${receipt.proofHash.slice(0, 7)}` : ""}
                      </p>
                    </div>
                    <HopStatusBadge status={status} />
                  </div>

                  {receipt?.reroutedTo && (
                    <p className="mt-1.5 font-mono-code text-[10px] text-amber-800 dark:text-amber-300 bg-amber-500/12 rounded-lg px-2 py-1">
                      Rerouted -&gt; {receipt.reroutedTo}
                    </p>
                  )}

                  {/* Chaos Sabotage Switch & Link */}
                  <div className="mt-2 pt-2 border-t border-[var(--quibble-border)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--quibble-muted)]">
                        Sabotage Hop
                      </span>
                      {receipt?.externalUrl && (
                        <a
                          href={receipt.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#7A8718] dark:text-[#CCFF00] hover:underline"
                        >
                          <span>Receipt</span>
                          <ArrowSquareOut size={11} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sabotaged}
                      aria-label={`Sabotage ${hop.title}`}
                      disabled={togglingHop === hop.hopId}
                      onClick={() => {
                        setTogglingHop(hop.hopId);
                        void onToggleSabotage(hop.hopId, !sabotaged).finally(() =>
                          setTogglingHop(null),
                        );
                      }}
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
          </>
        ) : (
          <>
            {/* One-Click Live Env Audit Card (Single-line crisp button!) */}
            <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldCheck
                    size={16}
                    weight="duotone"
                    className="text-[#6B7914] dark:text-[#CCFF00] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[var(--quibble-ink)] truncate">
                    Zero-Secret Proof
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onRunEnvAudit()}
                  disabled={auditingEnv}
                  className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-[#181615] text-white hover:bg-neutral-800 dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-3 py-1.5 text-[11px] font-bold tracking-tight disabled:opacity-60 transition-all cursor-pointer"
                >
                  <ArrowsClockwise
                    size={12}
                    weight="bold"
                    className={auditingEnv ? "animate-spin shrink-0" : "shrink-0"}
                    aria-hidden="true"
                  />
                  <span>{auditingEnv ? "Auditing..." : "Run Live Audit"}</span>
                </button>
              </div>

              {envProof ? (
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between rounded-xl bg-emerald-500/12 border border-emerald-600/20 dark:bg-[#CCFF00]/10 dark:border-[#CCFF00]/25 px-2.5 py-1.5 font-mono-code text-emerald-900 dark:text-[#CCFF00]">
                    <span>secretsFound: {envProof.secretsFound}</span>
                    <span>authHeaders: {envProof.gatewayAuthHeaderCount}</span>
                  </div>
                  <p className="font-mono-code text-[var(--quibble-muted)]">
                    host: {envProof.hostname} ({envProof.executionMode})
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCheckedKeys((prev) => !prev)}
                    className="text-[#7A8718] dark:text-[#CCFF00] font-semibold hover:underline cursor-pointer"
                  >
                    {showCheckedKeys
                      ? "Hide scanned keys"
                      : `Show ${envProof.checkedKeys.length} scanned env keys`}
                  </button>
                  {showCheckedKeys && (
                    <pre className="max-h-36 overflow-auto rounded-xl bg-[#0D0D11] border border-white/10 p-2.5 text-[10px] text-[#e7e5e4] font-mono-code">
                      {envProof.commandOutput}
                    </pre>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--quibble-muted)]">
                  Click Run Live Audit to inspect keys directly inside the microVM.
                </p>
              )}
            </div>

            {/* Live Sprite Fleet Roster using Landing Mascots */}
            <div className="space-y-2">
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
                    className="flex items-center gap-2.5 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3"
                  >
                    <Mascot
                      variant={personaForSprite}
                      size={32}
                      trackMouse={false}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold font-mono-code truncate text-[var(--quibble-ink)]">
                          {sprite.spriteName}
                        </span>
                        <span className="shrink-0 rounded-full bg-[var(--quibble-canvas)] border border-[var(--quibble-border)] px-2 py-0.5 text-[10px] font-mono-code text-[var(--quibble-ink)]">
                          {sprite.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-mono-code text-[var(--quibble-muted)]">
                        <span>{sprite.executionMode}</span>
                        {sprite.lastLatencyMs !== null && (
                          <span>· {sprite.lastLatencyMs}ms</span>
                        )}
                        {sprite.lastCommandExitCode !== null && (
                          <span>· exit {sprite.lastCommandExitCode}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
