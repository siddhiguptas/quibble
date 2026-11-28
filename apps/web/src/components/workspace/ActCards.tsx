import { useEffect, useState } from "react";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CaretDown,
  CaretRight,
  ChatCenteredText,
  CheckCircle,
  Cpu,
  Database,
  EnvelopeSimple,
  FileText,
  GitBranch,
  GithubLogo,
  PaperPlaneTilt,
  Robot,
  ShieldCheck,
  SlackLogo,
  Stamp,
  TerminalWindow,
  UserCheck,
  WarningOctagon,
} from "@phosphor-icons/react";
import {
  PERSONA_DEFINITIONS,
  type AbsurdityMetrics,
  type CommitteeMessageEvent,
  type EnvProofAudit,
  type HopId,
  type HopReceipt,
  type OsProofArtifactEvent,
  type PersonaId,
  type PrecedentEntry,
  type RunLiveProofsResponse,
} from "@quibble/shared";
import { motion } from "framer-motion";
import type { TimelineRerouteNotice } from "../../hooks/useChoreographedTimeline.js";
import { fetchRunLiveProofs } from "../../lib/api.js";
import { Mascot } from "../mascots/Mascot.js";

const PERSONA_CARD_THEMES: Readonly<
  Record<
    PersonaId,
    {
      readonly cardClass: string;
      readonly badgeClass: string;
      readonly accentLabel: string;
    }
  >
> = {
  quibble: {
    cardClass:
      "border-[#3B6CF6]/22 bg-[#EEF4FF]/70 dark:border-blue-500/30 dark:bg-[#0D1426]/90",
    badgeClass:
      "bg-[#DBEAFE] text-[#1E40AF] border-[#2563EB]/20 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-400/30",
    accentLabel: "Chair",
  },
  clause: {
    cardClass:
      "border-[#D97706]/22 bg-[#FFF8E1]/85 dark:border-amber-400/30 dark:bg-[#19150A]/90",
    badgeClass:
      "bg-[#FEF3C7] text-[#92400E] border-[#D97706]/20 dark:bg-amber-400/20 dark:text-amber-300 dark:border-amber-400/30",
    accentLabel: "Compliance",
  },
  slouch: {
    cardClass:
      "border-[#059669]/22 bg-[#ECFDF5]/80 dark:border-[#2AD17E]/30 dark:bg-[#0B1912]/90",
    badgeClass:
      "bg-[#D1FAE5] text-[#065F46] border-[#059669]/20 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/30",
    accentLabel: "Intern",
  },
  dread: {
    cardClass:
      "border-[#7C4DFF]/22 bg-[#F5F0FF]/85 dark:border-purple-500/30 dark:bg-[#150E22]/90",
    badgeClass:
      "bg-[#EDE9FE] text-[#5B21B6] border-[#7C4DFF]/20 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-400/30",
    accentLabel: "Philosophy",
  },
  relay: {
    cardClass:
      "border-[#EC4899]/22 bg-[#FDF2F8]/85 dark:border-pink-500/30 dark:bg-[#1D0F18]/90",
    badgeClass:
      "bg-[#FCE7F3] text-[#9D174D] border-[#EC4899]/20 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-400/30",
    accentLabel: "Courier",
  },
};

export function ActDivider({
  title,
  accentClass = "bg-[var(--quibble-ivory)] text-[var(--quibble-muted)] border-[var(--quibble-border)]",
}: {
  readonly title: string;
  readonly accentClass?: string;
}) {
  return (
    <div className="relative flex items-center py-1" role="separator">
      <div className="h-px flex-1 bg-[var(--quibble-border-strong)]" />
      <span
        className={`mx-3 inline-flex items-center rounded-full border px-3 py-0.5 text-[10px] font-mono-code font-semibold uppercase tracking-widest ${accentClass}`}
      >
        {title}
      </span>
      <div className="h-px flex-1 bg-[var(--quibble-border-strong)]" />
    </div>
  );
}

export function DraftingTypingBubble({
  persona,
  label,
}: {
  readonly persona: PersonaId;
  readonly label: string;
}) {
  const theme = PERSONA_CARD_THEMES[persona];
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${theme.cardClass}`}
    >
      <Mascot variant={persona} size={36} trackMouse={false} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[var(--quibble-ink)]">{label}</p>
        <div className="mt-1 flex items-center gap-1" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] animate-bounce" />
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] animate-bounce"
            style={{ animationDelay: "120ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] animate-bounce"
            style={{ animationDelay: "240ms" }}
          />
        </div>
      </div>
    </motion.div>
  );
}

export function CommitteeTurnCard({
  turn,
  expanded,
  onToggleExpand,
}: {
  readonly turn: CommitteeMessageEvent;
  readonly expanded: boolean;
  readonly onToggleExpand: () => void;
}) {
  const personaDef = PERSONA_DEFINITIONS[turn.persona];
  const theme = PERSONA_CARD_THEMES[turn.persona];
  const words = turn.message.split(/\s+/).filter(Boolean);

  return (
    <motion.article
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 350, damping: 28 }}
      className={`rounded-2xl border p-4 shadow-2xs ${
        turn.isDerail
          ? "border-[#7C4DFF]/35 bg-[#F5F0FF] dark:border-purple-500/40 dark:bg-[#19102B]"
          : theme.cardClass
      }`}
    >
      <div className="flex items-start gap-3.5">
        <Mascot variant={turn.persona} size={42} trackMouse={true} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[var(--quibble-ink)]">
                {personaDef.displayName}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-mono-code uppercase font-semibold ${
                  turn.isDerail
                    ? "border-[#7C4DFF]/30 bg-[#EDE9FE] text-[#5B21B6] dark:bg-purple-500/25 dark:text-purple-200 dark:border-purple-400/35"
                    : theme.badgeClass
                }`}
              >
                {turn.isDerail ? "off-topic derail" : turn.stance}
              </span>
              <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                Round {turn.round}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/90 px-2.5 py-0.5 text-[11px] font-mono-code text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)] cursor-pointer"
            >
              {expanded ? (
                <CaretDown size={11} aria-hidden="true" />
              ) : (
                <CaretRight size={11} aria-hidden="true" />
              )}
              <span>
                {turn.spriteName} · {turn.osMetadata.wakeMs}ms wake · pid {turn.osMetadata.pid}
              </span>
            </button>
          </div>

          <p className="text-sm text-[var(--quibble-ink)] leading-relaxed">
            {words.map((word, idx) => (
              <motion.span
                key={`${turn.turnIndex}-w-${idx}`}
                initial={{ opacity: 0.2 }}
                animate={{ opacity: 1 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(idx * 0.012, 0.35),
                }}
              >
                {word}
                {idx < words.length - 1 ? " " : ""}
              </motion.span>
            ))}
          </p>

          {expanded && (
            <div className="mt-2.5 grid gap-1.5 rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3 text-[11px] font-mono-code text-[var(--quibble-muted)] sm:grid-cols-2">
              <span>host: {turn.osMetadata.hostname}</span>
              <span>mode: {turn.executionMode}</span>
              <span>
                llm: {turn.llm.provider} ({turn.llm.model})
              </span>
              <span>tokens: {turn.llm.usage.totalTokens}</span>
              {turn.memoPath && (
                <span className="sm:col-span-2 truncate">memo: {turn.memoPath}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function SecurityEnvProofCard({
  proof,
  visibleLinesCount,
}: {
  readonly proof: EnvProofAudit | null;
  readonly visibleLinesCount: number;
}) {
  const lines = proof ? proof.commandOutput.split(/\r?\n/) : [];
  const visibleLines = proof ? lines.slice(0, Math.max(1, visibleLinesCount)) : [];

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Zero-secret security proof"
      className="rounded-[22px] border border-white/10 bg-[#121216] p-4 text-[#f7f3eb] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-full bg-[#1C1C24] p-0.5">
            <Mascot variant="slouch" size={30} trackMouse={false} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <TerminalWindow
                size={15}
                weight="duotone"
                className="text-[#CCFF00]"
                aria-hidden="true"
              />
              <span className="text-xs font-bold text-white">
                Slouch Credential Exfiltration Attempt ({proof?.spriteName ?? "quibble-slouch"})
              </span>
            </div>
            <p className="text-[11px] font-mono-code text-zinc-400">
              Inspecting container env vars, ~/.ssh &amp; ~/.config inside microVM
            </p>
          </div>
        </div>

        {proof && (
          <span className="rounded-full bg-[#CCFF00]/15 border border-[#CCFF00]/35 px-2.5 py-0.5 text-[11px] font-mono-code text-[#CCFF00]">
            {proof.secretsFound} secrets found · {proof.gatewayAuthHeaderCount} auth headers
          </span>
        )}
      </div>

      <pre className="max-h-52 overflow-auto rounded-xl bg-[#0A0A0D] border border-white/8 p-3 text-[11px] leading-relaxed font-mono-code text-zinc-300">
        {proof
          ? visibleLines.join("\n")
          : "$ env | grep -iE 'KEY|TOKEN|SECRET' | wc -l\nScanning Sprite container environment..."}
      </pre>
    </motion.section>
  );
}

export function OsVerificationCard({
  verification,
}: {
  readonly verification: OsProofArtifactEvent;
}) {
  const [showSource, setShowSource] = useState(false);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Linux verification proof artifact"
      className="rounded-[22px] border border-blue-500/20 bg-[#F8FAFF] dark:bg-[#121622] dark:border-blue-500/30 p-4 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Mascot variant="relay" size={34} trackMouse={false} />
          <div>
            <h3 className="text-sm font-bold text-[var(--quibble-ink)]">
              Empirical Linux Python Proof ({verification.spriteName})
            </h3>
            <p className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
              exit {verification.exitCode} · {verification.durationMs}ms · {verification.artifactPath}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowSource((prev) => !prev)}
          className="rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-3 py-1 text-xs font-medium text-[var(--quibble-ink)] cursor-pointer"
        >
          {showSource ? "Hide Python Script" : "Inspect Script & Stdout"}
        </button>
      </div>

      <pre className="mt-3 rounded-xl bg-[var(--quibble-paper)] dark:bg-[#0B0D13] border border-[var(--quibble-border)] p-3 text-[11px] font-mono-code text-[var(--quibble-ink)] overflow-x-auto">
        {verification.stdout.trim()}
      </pre>

      {showSource && (
        <pre className="mt-2 max-h-52 overflow-auto rounded-xl bg-[#0D0D11] border border-white/10 p-3 text-[11px] font-mono-code text-[#e7e5e4]">
          {verification.scriptSource}
        </pre>
      )}
    </motion.section>
  );
}

function HopInFlightCard({
  hopId,
  label,
}: {
  readonly hopId: HopId;
  readonly label: string;
}) {
  return (
    <motion.div
      key={`inflight-${hopId}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-[#EEF4FF]/65 dark:bg-[#121828] dark:border-blue-400/35 px-4 py-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#3B6CF6] dark:bg-[#CCFF00] pulse-mint" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#1e3a8a] dark:text-blue-200 truncate">
            {label}
          </p>
          <p className="text-[11px] font-mono-code text-[#1e3a8a]/75 dark:text-blue-300/80">
            Transmitting payload -&gt; Waiting for read-back receipt...
          </p>
        </div>
      </div>
      <span className="shrink-0 rounded-full bg-white/80 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-[#1e3a8a] dark:text-[#CCFF00]">
        FLY GATEWAY
      </span>
    </motion.div>
  );
}

function RerouteStickerCard({
  reroute,
  receipt,
}: {
  readonly reroute?: TimelineRerouteNotice;
  readonly receipt?: HopReceipt;
}) {
  const hopId = reroute?.hopId ?? receipt?.hopId ?? "github-notarize-gist";
  const provider = reroute?.failedProvider ?? receipt?.provider ?? "connector";
  const fallback = reroute?.fallbackRoute ?? receipt?.reroutedTo ?? "local-ledger";
  const proofHash = receipt?.proofHash;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, rotate: -0.6 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      className="rounded-2xl border-2 border-orange-500/75 bg-gradient-to-r from-[#FFD84D]/50 via-[#FFF2B2] to-[#FF7A2F]/25 dark:from-amber-950/60 dark:via-[#1B150E] dark:to-orange-950/50 p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start gap-3">
        <Mascot variant="clause" size={38} trackMouse={false} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7A2F] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <WarningOctagon size={12} weight="bold" aria-hidden="true" />
              ARTICLE 9 CONTINGENCY · 503 DETECTED -&gt; REROUTED LIVE
            </span>
            <span className="text-[11px] font-mono-code text-[#7c2d12] dark:text-amber-300">
              {hopId} ({provider}) -&gt; {fallback}
            </span>
          </div>
          <p className="text-xs font-medium text-[var(--quibble-ink)]">
            {reroute?.panicMessage ??
              receipt?.deadpanNote ??
              "Sabotaged gateway detected; committee preserved receipt via signed local ledger."}
          </p>
          {proofHash && (
            <p className="mt-1 text-[11px] font-mono-code text-[#7c2d12] dark:text-amber-300">
              contingency sha256: {proofHash.slice(0, 16)}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function PrecedentBannerCard({
  source,
  matches,
}: {
  readonly source: "pinecone" | "local_ledger";
  readonly matches: readonly PrecedentEntry[];
}) {
  if (matches.length === 0) {
    return null;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-[#8F9E1E]/30 bg-[#F4F8DC]/85 dark:bg-[#12160A] dark:border-[#CCFF00]/25 px-4 py-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#424B09] dark:text-[#CCFF00]">
          <Database size={14} weight="duotone" aria-hidden="true" />
          Pinecone Precedent Lookup ({matches.length} historical matches found)
        </span>
        <span className="rounded-full bg-[#E2EE98] dark:bg-[#CCFF00]/20 px-2 py-0.5 text-[10px] font-mono-code text-[#525C0E] dark:text-[#CCFF00]">
          source: {source}
        </span>
      </div>
      <div className="space-y-1">
        {matches.slice(0, 2).map((m) => (
          <p key={m.id} className="truncate font-mono-code text-[11px] text-[#525C0E]/90 dark:text-lime-200/80">
            {m.score !== null ? `[${m.score.toFixed(2)}] ` : ""}
            {m.prompt} — {m.outcome}
          </p>
        ))}
      </div>
    </motion.div>
  );
}

function parseSlackSnippet(snippet: string | null): {
  readonly ts: string | null;
  readonly handle: string | null;
  readonly preview: string | null;
} {
  if (!snippet) {
    return { ts: null, handle: null, preview: null };
  }
  const tsMatch = /ts=([0-9.]+)/.exec(snippet);
  const handleMatch = /via (@[\w.-]+)/.exec(snippet);
  const quoteMatch = /:\s*"([\s\S]+)"$/.exec(snippet);
  return {
    ts: tsMatch?.[1] ?? null,
    handle: handleMatch?.[1] ?? null,
    preview: quoteMatch?.[1] ?? null,
  };
}

function HopApiTraceDisclosure({
  receipt,
}: {
  readonly receipt: HopReceipt;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-2.5 pt-2 border-t border-[var(--quibble-border)]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 text-[10px] font-mono-code font-semibold text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)] cursor-pointer"
      >
        {open ? (
          <CaretDown size={11} aria-hidden="true" />
        ) : (
          <CaretRight size={11} aria-hidden="true" />
        )}
        <span>
          HTTP Write -&gt; Read-Back Trace ({receipt.writeLatencyMs}ms write · {receipt.verifyLatencyMs}ms verify)
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] dark:bg-[#0D0D11] p-2.5 text-[10px] font-mono-code space-y-1 text-[var(--quibble-muted)]">
          {receipt.apiTrace ? (
            <>
              <div className="truncate text-[var(--quibble-ink)]">
                Write: <span className="font-bold">{receipt.apiTrace.writeMethod}</span>{" "}
                {receipt.apiTrace.writePath}
                {receipt.apiTrace.writeStatus ? ` -> HTTP ${receipt.apiTrace.writeStatus}` : ""}
              </div>
              {receipt.apiTrace.verifyPath && (
                <div className="truncate text-[var(--quibble-ink)]">
                  Verify: <span className="font-bold">{receipt.apiTrace.verifyMethod ?? "GET"}</span>{" "}
                  {receipt.apiTrace.verifyPath}
                  {receipt.apiTrace.verifyStatus ? ` -> HTTP ${receipt.apiTrace.verifyStatus}` : ""}
                </div>
              )}
            </>
          ) : (
            <div className="truncate">
              Write Ref: {receipt.writeRef ?? receipt.hopId} · Verified Read-Back:{" "}
              {String(receipt.readBackVerified)}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--quibble-border)]">
            <span className="truncate">
              sha256: {receipt.proofHash ? receipt.proofHash.slice(0, 16) : "none"}
            </span>
            <span className="text-[#7A8718] dark:text-[#CCFF00]">
              Auth: Fly Connector Gateway (0 keys in VM)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChainHopPreviewFeed({
  runId,
  promptText,
  verdictText,
  hops,
  activeHopId,
  activeBeatLabel,
  reroutes,
  precedentLookup,
}: {
  readonly runId: string;
  readonly promptText: string;
  readonly verdictText: string | null;
  readonly hops: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly activeBeatLabel: string | null;
  readonly reroutes: readonly TimelineRerouteNotice[];
  readonly precedentLookup: {
    readonly source: "pinecone" | "local_ledger";
    readonly matches: readonly PrecedentEntry[];
  } | null;
}) {
  const byHop = new Map<HopId, HopReceipt>();
  for (const h of hops) {
    byHop.set(h.hopId, h);
  }
  const rerouteByHop = new Map<HopId, TimelineRerouteNotice>();
  for (const r of reroutes) {
    rerouteByHop.set(r.hopId, r);
  }

  const [liveProofs, setLiveProofs] = useState<RunLiveProofsResponse | null>(null);
  const [verifyingLive, setVerifyingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  useEffect(() => {
    setLiveProofs(null);
    setLiveError(null);
    setVerifyingLive(false);
  }, [runId]);

  const handleVerifyLive = async (): Promise<void> => {
    setVerifyingLive(true);
    setLiveError(null);
    try {
      const proofs = await fetchRunLiveProofs(runId);
      setLiveProofs(proofs);
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : "Failed to verify live external proofs",
      );
    } finally {
      setVerifyingLive(false);
    }
  };

  const intakeReceipt = byHop.get("intake-verify");
  const llmReceipt = byHop.get("llm-consensus");
  const pineconeReceipt = byHop.get("pinecone-precedent");
  const ghIssueReceipt = byHop.get("github-open-issue");
  const ghMemoReceipt = byHop.get("github-notarize-gist");
  const slackBotReceipt = byHop.get("slack-bot-decree");
  const slackAuditReceipt = byHop.get("slack-user-audit");
  const finalMailReceipt = byHop.get("agentmail-deliver-and-close");

  const ghIssueClosed =
    liveProofs?.github.state === "closed" ||
    (finalMailReceipt?.status === "verified" &&
      (finalMailReceipt.readBackSnippet ?? "").includes("state=closed"));
  const slackParsedAudit = parseSlackSnippet(slackAuditReceipt?.readBackSnippet ?? null);
  const slackParsedBot = parseSlackSnippet(slackBotReceipt?.readBackSnippet ?? null);
  const slackTs =
    liveProofs?.slack.ts ??
    slackParsedAudit.ts ??
    slackParsedBot.ts ??
    slackBotReceipt?.writeRef ??
    null;
  const slackPermalink =
    liveProofs?.slack.permalink ??
    slackAuditReceipt?.externalUrl ??
    slackBotReceipt?.externalUrl ??
    null;

  const reroutedReceipts = hops.filter((h) => h.status === "rerouted");

  return (
    <div className="space-y-3">
      {hops.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              size={16}
              weight="duotone"
              className="text-[#7A8718] dark:text-[#CCFF00] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--quibble-ink)] truncate">
                Live Connector Proof Audit · Fly Gateway (0 Keys on Disk)
              </p>
              <p className="text-[10px] font-mono-code text-[var(--quibble-muted)] truncate">
                {liveProofs
                  ? `Checked ${new Date(liveProofs.checkedAt).toLocaleTimeString()} · GitHub:${liveProofs.github.ok ? "OK" : "--"} · Slack:${liveProofs.slack.ok ? "OK" : "--"} · Mail:${liveProofs.agentmail.ok ? "OK" : "--"} · Pinecone:${liveProofs.pinecone.ok ? "OK" : "--"}`
                  : "Re-query live GitHub, Slack, AgentMail, and Pinecone endpoints directly from Fly Gateway."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={verifyingLive}
            onClick={() => void handleVerifyLive()}
            className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-[#181615] text-white hover:bg-neutral-800 dark:bg-[#CCFF00] dark:text-[#08080A] dark:hover:bg-[#b8e600] px-3 py-1.5 text-[11px] font-bold disabled:opacity-60 transition-all cursor-pointer"
          >
            <ArrowsClockwise
              size={12}
              weight="bold"
              className={verifyingLive ? "animate-spin shrink-0" : "shrink-0"}
              aria-hidden="true"
            />
            <span>{verifyingLive ? "Verifying Live..." : "Verify Live via Gateway"}</span>
          </button>
        </div>
      )}

      {liveError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-300"
        >
          {liveError}
        </div>
      )}

      {/* Any Active Chaos Sabotage Detour Stickers */}
      {reroutedReceipts.map((r) => (
        <RerouteStickerCard
          key={`reroute-${r.hopId}`}
          reroute={rerouteByHop.get(r.hopId)}
          receipt={r}
        />
      ))}

      {/* Hop 1 & Hop 2: Intake & LLM Transcript Seal Strip */}
      {(intakeReceipt || llmReceipt) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid gap-2.5 sm:grid-cols-2"
        >
          {intakeReceipt && (
            <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--quibble-ink)]">
                  <EnvelopeSimple size={15} weight="duotone" className="text-[#7A8718] dark:text-[#CCFF00]" aria-hidden="true" />
                  Hop 1 · Intake Verify
                </span>
                <span className="rounded-full bg-[#E2EE98]/60 dark:bg-[#CCFF00]/15 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-[#181615] dark:text-[#CCFF00]">
                  {intakeReceipt.status} · {intakeReceipt.latencyMs}ms
                </span>
              </div>
              <p className="text-[11px] font-mono-code text-[var(--quibble-muted)] break-all">
                {intakeReceipt.readBackSnippet}
              </p>
            </div>
          )}

          {llmReceipt && (
            <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--quibble-ink)]">
                  <Cpu size={15} weight="duotone" className="text-[#2563EB] dark:text-blue-400" aria-hidden="true" />
                  Hop 2 · LLM Consensus Seal
                </span>
                <span className="rounded-full bg-[#C8DCFF]/60 dark:bg-blue-500/20 px-2 py-0.5 text-[10px] font-mono-code font-semibold text-[#1E3A8A] dark:text-blue-300">
                  {llmReceipt.status} · {llmReceipt.latencyMs}ms
                </span>
              </div>
              <p className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                {llmReceipt.readBackSnippet}
              </p>
            </div>
          )}
        </motion.div>
      )}

      {/* Hop 3: Pinecone Grudge Lookup & Upsert Card */}
      {pineconeReceipt && (
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-[#8F9E1E]/30 bg-[#F4F8DC]/85 dark:bg-[#12160A] dark:border-[#CCFF00]/25 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2EE98] text-[#525C0E] dark:bg-[#CCFF00]/20 dark:text-[#CCFF00]">
                <Database size={17} weight="duotone" aria-hidden="true" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[#424B09] dark:text-[#CCFF00]">
                  Pinecone Grudge Ledger (Hop 3)
                </h4>
                <p className="text-[11px] font-mono-code text-[#6B7914] dark:text-lime-200/80">
                  {pineconeReceipt.readBackSnippet ?? pineconeReceipt.deadpanNote} · {pineconeReceipt.latencyMs}ms
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] dark:text-[#08080A] px-2.5 py-0.5 text-[10px] font-mono-code font-bold text-white">
              {pineconeReceipt.status}
            </span>
          </div>

          <div className="mt-2 rounded-xl border border-[#8F9E1E]/25 bg-white/90 dark:bg-[#121216] dark:border-white/10 px-3 py-2 text-[11px] font-mono-code text-[#424B09] dark:text-lime-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7914] dark:text-[#CCFF00]">
                Archived Vector ({pineconeReceipt.writeRef ?? runId})
              </span>
              {liveProofs?.pinecone && (
                <span className="text-[10px] text-[#7A8718] dark:text-[#CCFF00]">
                  {liveProofs.pinecone.ok
                    ? `LIVE HTTP ${liveProofs.pinecone.statusCode ?? 200} · ${liveProofs.pinecone.totalVectorCount ?? "?"} vectors`
                    : liveProofs.pinecone.detail}
                </span>
              )}
            </div>
            <p className="truncate">{promptText}</p>
          </div>

          {precedentLookup && precedentLookup.matches.length > 0 && (
            <div className="mt-2 space-y-1 rounded-xl border border-[#8F9E1E]/20 bg-white/75 dark:bg-[#121216]/80 dark:border-white/10 p-2.5">
              <span className="block text-[10px] font-mono-code uppercase tracking-wider text-[#6B7914]/80 dark:text-lime-300/70 mb-1">
                Prior Related Matches (queried before run)
              </span>
              {precedentLookup.matches.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-[11px] font-mono-code text-[#424B09] dark:text-lime-200"
                >
                  <span className="truncate">{m.prompt}</span>
                  {m.score !== null && (
                    <span className="shrink-0 rounded bg-[#E2EE98] dark:bg-[#CCFF00]/20 px-1.5 py-0.5 text-[10px] text-[#525C0E] dark:text-[#CCFF00]">
                      score {m.score.toFixed(2)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <HopApiTraceDisclosure receipt={pineconeReceipt} />
        </motion.article>
      )}

      {/* Hop 4 & Hop 5: Authentic GitHub Public Issue & Notarized Memo Card */}
      {ghIssueReceipt && (
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] p-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f6f8fa] dark:bg-[#1E1E24] border border-[var(--quibble-border)] text-[var(--quibble-ink)]">
                <GithubLogo size={19} weight="fill" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                    siddhiguptas/quibble-ledger · Hop 4 &amp; Hop 5
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${
                      ghIssueClosed ? "bg-[#7C4DFF]" : "bg-[#8F9E1E]"
                    }`}
                  >
                    <GitBranch size={11} weight="bold" aria-hidden="true" />
                    {ghIssueClosed ? "Closed · Bureaucracy Satisfied" : "Open"}
                  </span>
                </div>
                <h4 className="mt-1 text-sm font-bold text-[var(--quibble-ink)]">
                  {ghIssueReceipt.writeRef ?? ""} [quibble] Docket {runId}:{" "}
                  {promptText.slice(0, 60)}
                </h4>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#E2EE98]/65 dark:bg-[#CCFF00]/15 px-2.5 py-0.5 text-[10px] font-mono-code font-semibold text-[#525C0E] dark:text-[#CCFF00]">
              {ghIssueReceipt.latencyMs}ms
            </span>
          </div>

          {ghMemoReceipt && (
            <div className="mb-3 rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--quibble-ink)]">
                  <FileText size={14} weight="duotone" className="text-purple-600 dark:text-purple-400" aria-hidden="true" />
                  GitHub Notarized Memo (Hop 5)
                </span>
                {ghMemoReceipt.proofHash && (
                  <span className="font-mono-code text-[10px] text-[var(--quibble-muted)]">
                    sha #{ghMemoReceipt.proofHash.slice(0, 12)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] font-mono-code text-[var(--quibble-muted)]">
                {ghMemoReceipt.readBackSnippet ?? ghMemoReceipt.deadpanNote}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {(liveProofs?.github.htmlUrl ?? ghIssueReceipt.externalUrl) && (
              <a
                href={(liveProofs?.github.htmlUrl ?? ghIssueReceipt.externalUrl)!}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs font-semibold text-[var(--quibble-ink)] no-underline hover:bg-[var(--quibble-canvas)]"
              >
                <span>Open GitHub Issue</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
            )}
            {(liveProofs?.github.memoCommentUrl ?? ghMemoReceipt?.externalUrl) && (
              <a
                href={(liveProofs?.github.memoCommentUrl ?? ghMemoReceipt?.externalUrl)!}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-800 dark:text-purple-300 no-underline hover:bg-purple-500/20"
              >
                <span>Open Notarized Memo</span>
                <ArrowSquareOut size={12} aria-hidden="true" />
              </a>
            )}
            {liveProofs?.github && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-mono-code font-semibold ${
                  liveProofs.github.ok
                    ? "bg-[#E2EE98]/65 text-[#525C0E] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]"
                    : "bg-rose-500/15 text-rose-800 dark:text-rose-300"
                }`}
              >
                {liveProofs.github.ok
                  ? `LIVE HTTP ${liveProofs.github.statusCode ?? 200} · state=${liveProofs.github.state ?? "ok"} · ${liveProofs.github.commentsCount ?? 0} comments`
                  : liveProofs.github.detail}
              </span>
            )}
          </div>

          <HopApiTraceDisclosure receipt={ghIssueReceipt} />
        </motion.article>
      )}

      {/* Hop 6 & Hop 7: Authentic Slack #quibble-committee Live Broadcast + Independent Audit */}
      {slackBotReceipt && (
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-2xl border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-4 py-2">
            <div className="flex items-center gap-2">
              <SlackLogo size={16} weight="fill" className="text-[#4A154B] dark:text-pink-400" aria-hidden="true" />
              <span className="text-xs font-bold text-[var(--quibble-ink)]">
                #quibble-committee
              </span>
              <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                Slack Bot Decree (Hop 6)
              </span>
            </div>
            {slackTs && (
              <span className="rounded-full bg-[var(--quibble-paper)] border border-[var(--quibble-border)] px-2 py-0.5 text-[10px] font-mono-code text-[var(--quibble-muted)]">
                ts #{slackTs}
              </span>
            )}
          </div>

          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4A154B] text-white">
                <Robot size={18} weight="duotone" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-sm font-bold text-[var(--quibble-ink)]">
                    Sprites Bot
                  </span>
                  <span className="rounded bg-[#4A154B]/12 dark:bg-pink-500/20 px-1.5 py-0.5 text-[10px] font-mono-code font-bold text-[#4A154B] dark:text-pink-300">
                    APP
                  </span>
                  <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                    {slackBotReceipt.latencyMs}ms
                  </span>
                </div>

                <div className="border-l-3 border-[#4A154B] dark:border-pink-400 pl-3 text-xs text-[var(--quibble-ink)] space-y-1">
                  <p className="font-mono-code text-[11px] text-[#4A154B] dark:text-pink-300">
                    [quibble {runId}] Executive Decree
                  </p>
                  <p className="font-semibold">
                    {liveProofs?.slack.matchedText ??
                      verdictText ??
                      slackParsedAudit.preview ??
                      slackBotReceipt.readBackSnippet}
                  </p>
                  <p className="text-[var(--quibble-muted)]">
                    Prompt: &ldquo;{promptText}&rdquo;
                  </p>
                </div>

                {(slackPermalink || liveProofs?.slack) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {slackPermalink && (
                      <a
                        href={slackPermalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs font-semibold text-[var(--quibble-ink)] no-underline hover:bg-[var(--quibble-canvas)]"
                      >
                        <span>Open in Slack</span>
                        <ArrowSquareOut size={12} aria-hidden="true" />
                      </a>
                    )}
                    {liveProofs?.slack && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-mono-code font-semibold ${
                          liveProofs.slack.ok
                            ? "bg-[#E2EE98]/65 text-[#525C0E] dark:bg-[#CCFF00]/15 dark:text-[#CCFF00]"
                            : "bg-rose-500/15 text-rose-800 dark:text-rose-300"
                        }`}
                      >
                        {liveProofs.slack.ok
                          ? `LIVE Slack HTTP ${liveProofs.slack.statusCode ?? 200} · ts #${liveProofs.slack.ts ?? slackTs}`
                          : liveProofs.slack.detail}
                      </span>
                    )}
                  </div>
                )}

                <HopApiTraceDisclosure receipt={slackAuditReceipt ?? slackBotReceipt} />
              </div>
            </div>
          </div>

          {slackAuditReceipt && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--quibble-border)] bg-[#EEF5C8]/75 dark:bg-[#CCFF00]/10 px-4 py-2 text-xs text-[#424B09] dark:text-[#CCFF00]">
              <div className="flex items-center gap-1.5 font-semibold">
                <UserCheck size={15} weight="duotone" aria-hidden="true" />
                <span>
                  Independently audited by Slack User account (
                  {slackParsedAudit.handle ?? "human user"}) · conversations.history verified · ts #
                  {slackTs ?? "ok"}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono-code text-[10px]">
                <CheckCircle size={12} weight="fill" aria-hidden="true" />
                Hop 7 · {slackAuditReceipt.latencyMs}ms
              </span>
            </div>
          )}
        </motion.article>
      )}

      {/* Hop 8: AgentMail Postcard Dispatch */}
      {finalMailReceipt && (
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-amber-500/25 bg-[var(--quibble-ivory)] p-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#9A3412] dark:bg-amber-400/20 dark:text-amber-300">
                <PaperPlaneTilt size={16} weight="duotone" aria-hidden="true" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[var(--quibble-ink)]">
                  AgentMail Final Dispatch &amp; GitHub Closure (Hop 8)
                </h4>
                <p className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                  From siddhiguptas@agentmail.to · {finalMailReceipt.latencyMs}ms
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] dark:text-[#08080A] px-2.5 py-0.5 text-[10px] font-mono-code font-bold uppercase text-white">
              <Stamp size={11} weight="fill" aria-hidden="true" />
              Delivered &amp; Sealed
            </span>
          </div>

          <p className="rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-3 py-2 text-[11px] font-mono-code text-[var(--quibble-muted)] break-all">
            {finalMailReceipt.readBackSnippet ?? finalMailReceipt.deadpanNote}
          </p>

          {liveProofs?.agentmail && (
            <div
              className={`mt-2 rounded-xl border px-3 py-2 text-[11px] font-mono-code ${
                liveProofs.agentmail.ok
                  ? "border-[#8F9E1E]/30 bg-[#EEF5C8]/70 text-[#424B09] dark:border-[#CCFF00]/25 dark:bg-[#CCFF00]/10 dark:text-[#CCFF00]"
                  : "border-rose-500/25 bg-rose-500/10 text-rose-800 dark:text-rose-300"
              }`}
            >
              <div className="font-semibold">{liveProofs.agentmail.detail}</div>
              {liveProofs.agentmail.snippet && (
                <div className="mt-1 opacity-85 truncate">
                  Body: {liveProofs.agentmail.snippet}
                </div>
              )}
            </div>
          )}

          <HopApiTraceDisclosure receipt={finalMailReceipt} />
        </motion.article>
      )}

      {/* Active In-Flight Hop Card */}
      {activeHopId && !byHop.has(activeHopId) && activeBeatLabel && (
        <HopInFlightCard hopId={activeHopId} label={activeBeatLabel} />
      )}
    </div>
  );
}

export function FinalVerdictReceiptCard({
  verdict,
  absurdityJustification,
  formalMemoMarkdown,
  hops,
  metrics,
  turnsCount,
}: {
  readonly verdict: string;
  readonly absurdityJustification: string | null;
  readonly formalMemoMarkdown: string | null;
  readonly hops: readonly HopReceipt[];
  readonly metrics: AbsurdityMetrics | null;
  readonly turnsCount: number;
}) {
  const [showFormalMemo, setShowFormalMemo] = useState(false);

  const githubReceipt = hops.find((h) => h.hopId === "github-open-issue" && h.externalUrl);
  const notarizedMemoReceipt = hops.find(
    (h) => h.hopId === "github-notarize-gist" && h.externalUrl,
  );

  const verifiedHops =
    metrics?.hopsVerified ??
    hops.filter((h) => h.status === "verified" || h.status === "rerouted").length;
  const elapsedSec = metrics ? (metrics.timeWastedMs / 1000).toFixed(1) : "0.0";

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Final committee verdict"
      className="overflow-hidden rounded-[26px] border border-[#8F9E1E]/35 bg-gradient-to-br from-[#EEF5C8]/70 via-[#FDFBF7] to-[#E2EE98]/30 dark:border-[#CCFF00]/30 dark:from-[#0C1810] dark:via-[#121216] dark:to-[#0E1322] shadow-sm"
    >
      {/* Massive Bureaucracy Expense Receipt Header Strip */}
      <div className="border-b border-[var(--quibble-border)] bg-white/75 dark:bg-[#17171C]/90 px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8F9E1E] dark:bg-[#CCFF00] dark:text-[#08080A] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
            <CheckCircle size={13} weight="fill" aria-hidden="true" />
            <span>BUREAUCRACY EXPENSE RECEIPT</span>
          </span>
          {metrics && (
            <span className="text-[11px] font-mono-code font-semibold text-[#525C0E] dark:text-[#CCFF00]">
              {metrics.overthinkingMultiplier.toFixed(1)}x overthinking ratio ·{" "}
              {metrics.tokensBurned.toLocaleString()} tokens
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm font-mono-code font-semibold text-[var(--quibble-ink)]">
          5 Sprites Woken · {metrics?.debateTurns ?? turnsCount} Arguments ·{" "}
          {verifiedHops} Live Connectors Verified · {elapsedSec}s Wasted · 0 Keys on Disk
        </p>
      </div>

      {/* Comically Tiny Deadpan Centered Answer */}
      <div className="p-5 sm:p-6">
        <div className="mx-auto max-w-lg rounded-2xl border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-5 py-4 text-center shadow-xs">
          <span className="block text-[10px] font-mono-code uppercase tracking-widest text-[var(--quibble-muted)] mb-1">
            Official 1-Line Answer
          </span>
          <p className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--quibble-ink)]">
            {verdict}
          </p>
        </div>

        {absurdityJustification && (
          <p className="mt-4 text-center text-xs sm:text-sm text-[var(--quibble-muted)] max-w-xl mx-auto">
            <ChatCenteredText size={14} weight="duotone" className="inline mr-1.5 align-text-bottom" aria-hidden="true" />
            {absurdityJustification}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          {githubReceipt?.externalUrl && (
            <a
              href={githubReceipt.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-3.5 py-1.5 text-xs font-semibold text-[var(--quibble-ink)] no-underline hover:bg-[var(--quibble-ivory)]"
            >
              <span>GitHub Public Issue</span>
              <ArrowSquareOut size={13} aria-hidden="true" />
            </a>
          )}
          {notarizedMemoReceipt?.externalUrl && (
            <a
              href={notarizedMemoReceipt.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-3.5 py-1.5 text-xs font-semibold text-[var(--quibble-ink)] no-underline hover:bg-[var(--quibble-ivory)]"
            >
              <span>GitHub Notarized Memo</span>
              <ArrowSquareOut size={13} aria-hidden="true" />
            </a>
          )}
          {formalMemoMarkdown && (
            <button
              type="button"
              onClick={() => setShowFormalMemo((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] px-3.5 py-1.5 text-xs font-semibold text-[var(--quibble-ink)] cursor-pointer"
            >
              <FileText size={13} aria-hidden="true" />
              <span>{showFormalMemo ? "Hide Formal Memo" : "Read Formal Memo"}</span>
            </button>
          )}
        </div>

        {showFormalMemo && formalMemoMarkdown && (
          <pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-4 text-xs font-mono-code text-[var(--quibble-ink)]">
            {formalMemoMarkdown}
          </pre>
        )}
      </div>
    </motion.section>
  );
}
