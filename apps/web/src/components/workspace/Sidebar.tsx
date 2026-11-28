import {
  ArrowLeft,
  ChatCircleDots,
  CheckCircle,
  Link as LinkIcon,
  LockSimple,
  Plus,
  ShieldCheck,
  SidebarSimple,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { RunListItem, RunListResponse } from "@quibble/shared";
import { Mascot } from "../mascots/Mascot.js";
import { RouterLink } from "../../lib/router.js";

export type WorkspaceFocusSection =
  | "committee"
  | "chain"
  | "hostage"
  | "env-proof";

export interface SidebarProps {
  readonly open: boolean;
  readonly collapsed: boolean;
  readonly onToggleCollapse: () => void;
  readonly onCloseMobile: () => void;
  readonly onNewCommittee: () => void;
  readonly activeSection: WorkspaceFocusSection;
  readonly onSelectSection: (section: WorkspaceFocusSection) => void;
  readonly runs: RunListResponse;
  readonly activeRunId: string | null;
  readonly onSelectRun: (runId: string) => void;
  readonly readySpritesCount: number;
  readonly executionModeLabel: string;
}

function RunStatusIndicator({ item }: { readonly item: RunListItem }) {
  if (item.phase === "hostage_locked" || item.hostageStatus === "apology_rejected") {
    return (
      <span
        className="inline-flex items-center gap-1 shrink-0 text-[#b4234c] dark:text-rose-400"
        title="Hostage locked"
      >
        <LockSimple size={13} weight="bold" aria-hidden="true" />
      </span>
    );
  }
  if (item.phase === "completed") {
    return (
      <span
        className="inline-flex items-center gap-1 shrink-0 text-[#6B7914] dark:text-[#CCFF00]"
        title="Completed"
      >
        <CheckCircle size={13} weight="fill" aria-hidden="true" />
      </span>
    );
  }
  if (item.phase === "failed" || item.phase === "restored") {
    return (
      <span
        className="inline-flex items-center gap-1 shrink-0 text-[var(--quibble-muted)]"
        title={item.phase}
      >
        <WarningOctagon size={13} weight="bold" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--quibble-tangerine)] pulse-mint"
      aria-hidden="true"
    />
  );
}

export function Sidebar({
  open,
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  onNewCommittee,
  activeSection,
  onSelectSection,
  runs,
  activeRunId,
  onSelectRun,
  readySpritesCount,
  executionModeLabel,
}: SidebarProps) {
  const hostageCount = runs.runs.filter(
    (r) => r.hostageStatus === "locked" || r.hostageStatus === "apology_rejected",
  ).length;
  const vaultedCount = runs.runs.filter(
    (r) => r.hostageStatus !== "none" || r.impatienceDetected,
  ).length;

  const navItems: ReadonlyArray<{
    readonly id: WorkspaceFocusSection;
    readonly label: string;
    readonly icon: typeof ChatCircleDots;
    readonly pill?: string;
    readonly pillUrgent?: boolean;
  }> = [
    { id: "committee", label: "Committee Room", icon: ChatCircleDots },
    { id: "chain", label: "Connector Chain", icon: LinkIcon, pill: "8 hops" },
    {
      id: "hostage",
      label: "Hostage Vault",
      icon: LockSimple,
      pill: hostageCount > 0 ? `${hostageCount} locked` : vaultedCount > 0 ? `${vaultedCount}` : undefined,
      pillUrgent: hostageCount > 0,
    },
    { id: "env-proof", label: "Zero-Secret Proof", icon: ShieldCheck, pill: "0 keys" },
  ];

  const renderRunGroup = (title: string, items: readonly RunListItem[]) => {
    if (items.length === 0) {
      return null;
    }
    return (
      <div className="mb-4">
        <p className="px-2.5 mb-1.5 text-[10px] font-mono-code uppercase tracking-wider text-[var(--quibble-muted)]">
          {title}
        </p>
        <ul className="space-y-1">
          {items.map((item) => {
            const active = item.runId === activeRunId;
            return (
              <li key={item.runId}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectRun(item.runId);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--quibble-paper)] font-semibold text-[var(--quibble-ink)] border border-[var(--quibble-border-strong)] dark:border-[#CCFF00]/35 shadow-xs"
                      : "text-[var(--quibble-muted)] hover:bg-[var(--quibble-paper)]/70 hover:text-[var(--quibble-ink)] border border-transparent"
                  }`}
                >
                  <span className="truncate">{item.prompt}</span>
                  <RunStatusIndicator item={item} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  if (collapsed) {
    return (
      <aside className="hidden lg:flex w-16 shrink-0 flex-col items-center justify-between py-4 quibble-ivory-panel">
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="rounded-xl p-2 text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)] hover:bg-[var(--quibble-paper)] cursor-pointer"
          >
            <SidebarSimple size={18} weight="duotone" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onNewCommittee}
            aria-label="New committee session"
            className="rounded-full bg-[#181615] p-2.5 text-white dark:bg-[#CCFF00] dark:text-[#08080A] shadow-xs cursor-pointer"
          >
            <Plus size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>
        <RouterLink
          to="/"
          aria-label="Return to landing page"
          className="rounded-xl p-2 text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </RouterLink>
      </aside>
    );
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-3 left-3 z-40 flex w-[262px] shrink-0 flex-col justify-between quibble-ivory-panel p-3.5 transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-[115%]"
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Row matching Landing Navbar */}
          <div className="flex items-center justify-between gap-2 px-1 pb-3">
            <RouterLink to="/" className="flex items-center gap-2 no-underline text-inherit group">
              <Mascot variant="quibble" size={30} trackMouse={true} />
              <span className="text-lg font-extrabold tracking-[-0.04em] text-[var(--quibble-ink)]">
                quibble
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-mono-code font-black uppercase tracking-wider bg-[#8F9E1E] text-white dark:bg-[#CCFF00] dark:text-[#08080A]">
                FLY.IO
              </span>
            </RouterLink>
            <button
              type="button"
              onClick={() => {
                onToggleCollapse();
                onCloseMobile();
              }}
              aria-label="Collapse sidebar"
              className="rounded-xl p-1.5 text-[var(--quibble-muted)] hover:bg-[var(--quibble-paper)] hover:text-[var(--quibble-ink)] cursor-pointer"
            >
              <SidebarSimple size={18} weight="duotone" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Action Pill matching Landing Hero CTA */}
          <button
            type="button"
            onClick={() => {
              onNewCommittee();
              onCloseMobile();
            }}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#181615] text-white hover:bg-neutral-800 dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-4 py-2.5 text-xs font-black uppercase tracking-wider shadow-sm dark:shadow-[0_0_18px_rgba(204,255,0,0.28)] transition-all active:scale-95 cursor-pointer"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            <span>New Committee</span>
          </button>

          {/* Section Navigation */}
          <nav aria-label="Workspace views" className="space-y-1 mb-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--quibble-paper)] font-bold text-[var(--quibble-ink)] border border-[var(--quibble-border-strong)] dark:border-[#CCFF00]/35"
                      : "text-[var(--quibble-muted)] hover:bg-[var(--quibble-paper)]/65 hover:text-[var(--quibble-ink)] border border-transparent"
                  }`}
                >
                  <Icon
                    size={16}
                    weight="duotone"
                    className={isSelected ? "text-[#7A8718] dark:text-[#CCFF00]" : ""}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-left truncate">{item.label}</span>
                  {item.pill && (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-mono-code font-bold ${
                        item.pillUrgent
                          ? "bg-rose-600 text-white"
                          : "bg-[var(--quibble-canvas)] border border-[var(--quibble-border)] text-[var(--quibble-muted)]"
                      }`}
                    >
                      {item.pill}
                    </span>
                  )}
                </button>
              );
            })}
            <RouterLink
              to="/"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--quibble-muted)] hover:bg-[var(--quibble-paper)]/65 hover:text-[var(--quibble-ink)] no-underline"
            >
              <ArrowLeft size={16} weight="duotone" aria-hidden="true" />
              <span>Back to Landing</span>
            </RouterLink>
          </nav>

          {/* Chronological Run History */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 border-t border-[var(--quibble-border)] pt-3">
            {runs.runs.length === 0 ? (
              <p className="px-2.5 text-xs text-[var(--quibble-muted)]">
                No committee dockets recorded yet.
              </p>
            ) : (
              <>
                {renderRunGroup("TODAY", runs.today)}
                {renderRunGroup("EARLIER", runs.earlier)}
              </>
            )}
          </div>
        </div>

        {/* Bottom Fleet Status Footer */}
        <div className="mt-3 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--quibble-ink)]">
            <span
              className="h-2 w-2 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] pulse-mint"
              aria-hidden="true"
            />
            <span>{readySpritesCount} Sprites Ready</span>
          </div>
          <p className="mt-0.5 text-[11px] font-mono-code text-[var(--quibble-muted)]">
            0 Keys on Disk · {executionModeLabel}
          </p>
        </div>
      </aside>
    </>
  );
}
