import { useState, type FormEvent } from "react";
import {
  ArrowSquareOut,
  ArrowUp,
  Calculator,
  CaretDown,
  CaretRight,
  CheckCircle,
  Code,
  EnvelopeSimple,
  FileText,
  Fire,
  ShieldCheck,
  ShoppingBag,
  TerminalWindow,
} from "@phosphor-icons/react";
import {
  PERSONA_DEFINITIONS,
  type AbsurdityMetrics,
  type CommitteeMessageEvent,
  type CommitteePhase,
  type EnvProofAudit,
  type HopReceipt,
  type HostageState,
  type OsProofArtifactEvent,
} from "@quibble/shared";
import { motion } from "framer-motion";
import { Mascot } from "../Mascot.js";
import { HostageCard } from "./HostageCard.js";

const STARTER_CARDS = [
  {
    prompt: "Center a div",
    subtitle: "Triggers CSS symmetry verification",
    icon: Code,
    tileBg: "bg-[var(--quibble-butter)]/70",
  },
  {
    prompt: "Remind me to buy milk",
    subtitle: "Triggers existential dairy debate",
    icon: ShoppingBag,
    tileBg: "bg-[var(--quibble-mint)]/75",
  },
  {
    prompt: "What is 2 + 2?",
    subtitle: "Runs Peano proof on Python worker",
    icon: Calculator,
    tileBg: "bg-[var(--quibble-periwinkle)]/80",
  },
  {
    prompt: "Hurry up and pick lunch",
    subtitle: "Triggers instant Hostage Mode",
    icon: Fire,
    tileBg: "bg-[var(--quibble-blush)]",
  },
] as const;

export interface RunFeedProps {
  readonly runId: string | null;
  readonly promptText: string;
  readonly phase: CommitteePhase;
  readonly turns: readonly CommitteeMessageEvent[];
  readonly envProof: EnvProofAudit | null;
  readonly verification: OsProofArtifactEvent | null;
  readonly hostage: HostageState;
  readonly verdict: string | null;
  readonly formalMemoMarkdown: string | null;
  readonly absurdityJustification: string | null;
  readonly hops: readonly HopReceipt[];
  readonly metrics: AbsurdityMetrics | null;
  readonly errorBanner: string | null;
  readonly submittingRun: boolean;
  readonly onStartRun: (prompt: string, email?: string) => Promise<void>;
  readonly onSubmitApology: (text: string) => Promise<void>;
  readonly onRefuseApology: () => Promise<void>;
  readonly apologySubmitting: boolean;
  readonly apologyRefusing: boolean;
  readonly showEnvProofFocus: boolean;
}

export function RunFeed({
  runId,
  promptText,
  phase,
  turns,
  envProof,
  verification,
  hostage,
  verdict,
  formalMemoMarkdown,
  absurdityJustification,
  hops,
  errorBanner,
  submittingRun,
  onStartRun,
  onSubmitApology,
  onRefuseApology,
  apologySubmitting,
  apologyRefusing,
  showEnvProofFocus,
}: RunFeedProps) {
  const [composerPrompt, setComposerPrompt] = useState("");
  const [composerEmail, setComposerEmail] = useState("");
  const [expandedTurns, setExpandedTurns] = useState<Record<number, boolean>>({});
  const [showArtifactCode, setShowArtifactCode] = useState(false);
  const [showFormalMemo, setShowFormalMemo] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmed = composerPrompt.trim();
    if (!trimmed || submittingRun) {
      return;
    }
    await onStartRun(trimmed, composerEmail.trim() || undefined);
    setComposerPrompt("");
  };

  if (!runId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:py-14">
        {/* Ambient Animated Pastel Orb cradling Mascot */}
        <div className="relative mb-6 flex h-32 w-32 items-center justify-center">
          <div
            className="ambient-orb absolute inset-0 rounded-full blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/85 shadow-sm backdrop-blur-sm">
            <Mascot persona="quibble" size={70} />
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs text-[var(--quibble-muted)] mb-4">
          <ShieldCheck size={14} weight="duotone" className="text-[var(--quibble-cobalt)]" aria-hidden="true" />
          <span>Fly.io Sprites · Zero API Keys on Disk</span>
        </div>

        <h1 className="text-center text-3xl sm:text-4xl font-extrabold tracking-tight mb-7 max-w-xl">
          What <span className="font-serif-italic font-normal">tiny</span> task shall we
          overthink?
        </h1>

        {/* Sleek Floating Prompt Composer */}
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
                className="w-full resize-none bg-transparent text-base text-[var(--quibble-ink)] placeholder:text-[var(--quibble-muted)]/75 focus:outline-none"
              />

              <div className="mt-3 pt-3 border-t border-[var(--quibble-border)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3 py-1 text-xs">
                    <EnvelopeSimple size={14} weight="duotone" className="text-[var(--quibble-muted)]" aria-hidden="true" />
                    <label htmlFor="optional-email" className="sr-only">
                      Optional email for AgentMail delivery
                    </label>
                    <input
                      id="optional-email"
                      type="email"
                      value={composerEmail}
                      onChange={(e) => setComposerEmail(e.target.value)}
                      placeholder="Optional email for AgentMail"
                      className="w-44 bg-transparent text-xs text-[var(--quibble-ink)] placeholder:text-[var(--quibble-muted)]/70 focus:outline-none"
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--quibble-ink)] text-[var(--quibble-paper)] transition-transform hover:scale-105 disabled:opacity-40 cursor-pointer"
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
                className="flex items-center gap-3.5 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-3.5 text-left transition-all hover:bg-[var(--quibble-paper)] hover:shadow-xs cursor-pointer"
              >
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tileBg}`}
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

  const githubReceipt = hops.find((h) => h.hopId === "github-open-issue" && h.externalUrl);
  const notarizedMemoReceipt = hops.find(
    (h) => h.hopId === "github-notarize-gist" && h.externalUrl,
  );

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
      {/* Submitted User Prompt Bubble */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-4 py-3">
        <div>
          <span className="text-[10px] font-mono-code uppercase tracking-wider text-[var(--quibble-muted)]">
            Docket Prompt · {runId}
          </span>
          <p className="text-base font-bold text-[var(--quibble-ink)]">{promptText}</p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-3 py-1 text-xs font-mono-code">
          {phase}
        </span>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-2xl border border-[#be123c]/30 bg-[var(--quibble-blush)]/60 px-4 py-3 text-sm text-[#9f1239]"
        >
          {errorBanner}
        </div>
      )}

      {/* Zero-Secret Terminal Card (shown prominently when emitted or focused) */}
      {(envProof || showEnvProofFocus) && (
        <section
          aria-label="Zero-secret security proof"
          className="rounded-[20px] border border-[var(--quibble-border-strong)] bg-[#181615] p-4 text-[#f7f3eb]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <TerminalWindow
                size={17}
                weight="duotone"
                className="text-[var(--quibble-mint)]"
                aria-hidden="true"
              />
              <span className="text-xs font-bold">
                Slouch Credential Exfiltration Attempt
              </span>
            </div>
            {envProof && (
              <span className="rounded-full bg-[var(--quibble-mint)]/20 px-2.5 py-0.5 text-[11px] font-mono-code text-[var(--quibble-mint)]">
                {envProof.secretsFound} secrets found · {envProof.gatewayAuthHeaderCount} auth headers
              </span>
            )}
          </div>
          <pre className="max-h-44 overflow-auto text-[11px] leading-relaxed font-mono-code text-[#d6d3cd]">
            {envProof
              ? envProof.commandOutput
              : "Awaiting Intern Slouch Round 2 shell probe..."}
          </pre>
        </section>
      )}

      {/* Live Committee Debate Messages */}
      <section aria-label="Committee debate transcript" className="space-y-3">
        {turns.map((turn) => {
          const personaDef = PERSONA_DEFINITIONS[turn.persona];
          const isExpanded = expandedTurns[turn.turnIndex] ?? false;

          return (
            <motion.article
              key={`${turn.turnIndex}-${turn.timestamp}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className={`rounded-2xl border p-4 ${
                turn.isDerail
                  ? "border-[#7c4dff]/30 bg-[#f5f2ff]"
                  : "border-[var(--quibble-border)] bg-[var(--quibble-ivory)]"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <Mascot
                  persona={turn.persona}
                  size={42}
                  mood={turn.persona === "dread" ? "offended" : "speaking"}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{personaDef.displayName}</span>
                      <span className="rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-2 py-0.5 text-[10px] font-mono-code uppercase">
                        {turn.isDerail ? "derail" : turn.stance}
                      </span>
                      <span className="text-[11px] text-[var(--quibble-muted)]">
                        Round {turn.round}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedTurns((prev) => ({
                          ...prev,
                          [turn.turnIndex]: !isExpanded,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-2.5 py-0.5 text-[11px] font-mono-code text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)] cursor-pointer"
                    >
                      {isExpanded ? (
                        <CaretDown size={11} aria-hidden="true" />
                      ) : (
                        <CaretRight size={11} aria-hidden="true" />
                      )}
                      <span>
                        {turn.spriteName} · {turn.osMetadata.wakeMs}ms wake · pid{" "}
                        {turn.osMetadata.pid}
                      </span>
                    </button>
                  </div>

                  <p className="text-sm text-[var(--quibble-ink)] leading-relaxed">
                    {turn.message}
                  </p>

                  {isExpanded && (
                    <div className="mt-2.5 grid gap-1.5 rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3 text-[11px] font-mono-code text-[var(--quibble-muted)] sm:grid-cols-2">
                      <span>host: {turn.osMetadata.hostname}</span>
                      <span>mode: {turn.executionMode}</span>
                      <span>
                        llm: {turn.llm.provider} ({turn.llm.model})
                      </span>
                      <span>tokens: {turn.llm.usage.totalTokens}</span>
                      {turn.memoPath && (
                        <span className="sm:col-span-2 truncate">
                          memo: {turn.memoPath}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Absurd OS Artifact Preview */}
      {verification && (
        <section
          aria-label="Linux verification proof artifact"
          className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText size={18} weight="duotone" className="text-[var(--quibble-cobalt)]" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">
                  Empirical Linux Proof ({verification.spriteName})
                </h3>
                <p className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                  exit {verification.exitCode} · {verification.durationMs}ms ·{" "}
                  {verification.artifactPath}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowArtifactCode((prev) => !prev)}
              className="rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-3 py-1 text-xs font-medium cursor-pointer"
            >
              {showArtifactCode ? "Hide Python Script" : "Inspect Script & Stdout"}
            </button>
          </div>

          <pre className="mt-3 rounded-xl bg-[var(--quibble-paper)] border border-[var(--quibble-border)] p-3 text-[11px] font-mono-code text-[var(--quibble-ink)] overflow-x-auto">
            {verification.stdout.trim()}
          </pre>

          {showArtifactCode && (
            <pre className="mt-2 max-h-52 overflow-auto rounded-xl bg-[#181615] p-3 text-[11px] font-mono-code text-[#e7e5e4]">
              {verification.scriptSource}
            </pre>
          )}
        </section>
      )}

      {/* Hostage Vault Lock / Tribunal Card */}
      <HostageCard
        hostage={hostage}
        onSubmitApology={onSubmitApology}
        onRefuse={onRefuseApology}
        submitting={apologySubmitting}
        refusing={apologyRefusing}
      />

      {/* Final 1-Line Verdict Receipt Card */}
      {verdict && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          aria-label="Final committee verdict"
          className="rounded-[24px] border border-[#15803d]/25 bg-gradient-to-br from-[var(--quibble-mint)]/45 via-[var(--quibble-ivory)] to-[var(--quibble-periwinkle)]/35 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#15803d] px-3 py-1 text-xs font-semibold text-white">
              <CheckCircle size={14} weight="fill" aria-hidden="true" />
              <span>FINAL 1-LINE VERDICT</span>
            </span>
            <span className="text-xs font-mono-code text-[var(--quibble-muted)]">
              Notarized &amp; Released
            </span>
          </div>

          <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--quibble-ink)] mb-3">
            {verdict}
          </p>

          {absurdityJustification && (
            <p className="text-sm text-[var(--quibble-muted)] mb-4">
              {absurdityJustification}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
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
        </motion.section>
      )}
    </div>
  );
}
