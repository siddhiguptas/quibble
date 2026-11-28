import { useState, type FormEvent } from "react";
import {
  ArrowCounterClockwise,
  CheckCircle,
  EnvelopeSimple,
  LockOpen,
  LockSimple,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { HostageState } from "@quibble/shared";
import { motion } from "framer-motion";
import { Mascot } from "../Mascot.js";

export interface HostageCardProps {
  readonly hostage: HostageState;
  readonly onSubmitApology: (apologyText: string) => Promise<void>;
  readonly onRefuse: () => Promise<void>;
  readonly submitting: boolean;
  readonly refusing: boolean;
}

export function HostageCard({
  hostage,
  onSubmitApology,
  onRefuse,
  submitting,
  refusing,
}: HostageCardProps) {
  const [apologyText, setApologyText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  if (hostage.status === "none") {
    return null;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setLocalError(null);
    const trimmed = apologyText.trim();
    if (trimmed.length < 3) {
      setLocalError("Please write at least 3 characters of remorse.");
      return;
    }
    try {
      await onSubmitApology(trimmed);
      setApologyText("");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to submit apology");
    }
  };

  if (hostage.status === "checkpoint_restored") {
    return (
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        aria-label="Checkpoint restored"
        className="rounded-[24px] border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] p-5"
      >
        <div className="flex items-start gap-3">
          <ArrowCounterClockwise
            size={24}
            weight="duotone"
            className="text-[var(--quibble-cobalt)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-base font-bold">
              Refusal Logged · Sprite Checkpoint Restored
            </h3>
            <p className="text-sm text-[var(--quibble-muted)] mt-1">
              {hostage.apologyCritique ??
                "You refused to apologize. The Fly Sprite filesystem was rolled back to the pre-run baseline and this grudge was written permanently to Pinecone."}
            </p>
            {hostage.preRunCheckpointId && (
              <p className="mt-2 text-xs font-mono-code text-[var(--quibble-muted)]">
                Restored Snapshot: {hostage.preRunCheckpointId}
              </p>
            )}
          </div>
        </div>
      </motion.section>
    );
  }

  if (hostage.status === "decrypted") {
    return (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        aria-label="Vault decrypted"
        className="rounded-[24px] border border-[#15803d]/25 bg-[var(--quibble-mint)]/35 p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <LockOpen size={20} weight="duotone" className="text-[#14532d]" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-[#14532d]">
              AES-256-GCM Vault Unlocked ({hostage.sincerityScore ?? 100}/100 Sincerity)
            </p>
            {hostage.apologyCritique && (
              <p className="text-xs text-[#14532d]/85">{hostage.apologyCritique}</p>
            )}
          </div>
        </div>
        <CheckCircle size={18} weight="fill" className="text-[#15803d] shrink-0" aria-hidden="true" />
      </motion.section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Committee hostage lock tribunal"
      className="rounded-[24px] border border-[#be123c]/25 bg-gradient-to-br from-[var(--quibble-blush)]/65 to-[var(--quibble-ivory)] p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <Mascot persona="dread" size={50} mood="offended" />
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#be123c] px-2.5 py-0.5 text-[11px] font-semibold text-white mb-1">
              <LockSimple size={12} weight="bold" aria-hidden="true" />
              <span>HOSTAGE MODE ACTIVE</span>
            </div>
            <h3 className="text-lg font-bold text-[var(--quibble-ink)]">
              Verdict Encrypted · Committee Feelings Injured
            </h3>
          </div>
        </div>
        <span className="text-xs font-mono-code text-[var(--quibble-muted)]">
          Attempts: {hostage.attempts} · Threshold: 70/100
        </span>
      </div>

      {hostage.offenseReason && (
        <p className="text-sm text-[var(--quibble-ink)] mb-4">
          {hostage.offenseReason}
        </p>
      )}

      {/* Cryptographic + Checkpoint Proof Grid */}
      <div className="grid gap-2 sm:grid-cols-2 mb-4 text-xs font-mono-code">
        <div className="rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3">
          <span className="block text-[10px] uppercase text-[var(--quibble-muted)]">
            AES-256-GCM Disk Lock
          </span>
          <span className="mt-1 block truncate text-[var(--quibble-ink)]">
            {hostage.lockedFilePath ?? "/var/quibble/vault/run.locked"}
          </span>
        </div>
        <div className="rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)] p-3">
          <span className="block text-[10px] uppercase text-[var(--quibble-muted)]">
            Fly Sprite Checkpoint
          </span>
          <span className="mt-1 block truncate text-[var(--quibble-ink)]">
            {hostage.checkpointId ?? "pending-snapshot"}
          </span>
        </div>
      </div>

      {hostage.emailStatus && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/80 px-3 py-2 text-xs text-[var(--quibble-muted)]">
          <EnvelopeSimple size={15} weight="duotone" className="shrink-0" aria-hidden="true" />
          <span>{hostage.emailStatus}</span>
          {hostage.ransomNoticeId && (
            <span className="ml-auto font-mono-code text-[10px]">
              {hostage.ransomNoticeId}
            </span>
          )}
        </div>
      )}

      {hostage.sincerityScore !== null && hostage.apologyCritique && (
        <div className="mb-4 rounded-2xl border border-[#be123c]/25 bg-[var(--quibble-paper)] p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9f1239]">
              <WarningOctagon size={14} weight="bold" aria-hidden="true" />
              Apology Rejected ({hostage.sincerityScore}/100)
            </span>
            <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
              Needed: 70+
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--quibble-canvas)] mb-2">
            <div
              className="h-full rounded-full bg-[#e11d48] transition-all"
              style={{ width: `${Math.max(4, hostage.sincerityScore)}%` }}
            />
          </div>
          <p className="text-xs text-[var(--quibble-muted)]">{hostage.apologyCritique}</p>
        </div>
      )}

      {/* Sincerity Apology Composer */}
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div>
          <label
            htmlFor="apology-input"
            className="block text-xs font-semibold text-[var(--quibble-ink)] mb-1.5"
          >
            Submit Sincere Apology to Tribunal (Dread + Clause)
          </label>
          <textarea
            id="apology-input"
            rows={3}
            value={apologyText}
            onChange={(e) => setApologyText(e.target.value)}
            placeholder="Acknowledge the emotional labor of five isolated Linux VMs..."
            className="w-full rounded-2xl border border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] p-3 text-sm text-[var(--quibble-ink)] placeholder:text-[var(--quibble-muted)]/75"
          />
        </div>

        {localError && (
          <p role="alert" className="text-xs font-medium text-[#9f1239]">
            {localError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={submitting || refusing}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--quibble-ink)] px-5 py-2.5 text-sm font-medium text-[var(--quibble-ivory)] disabled:opacity-60 cursor-pointer"
          >
            <LockOpen size={16} weight="duotone" aria-hidden="true" />
            <span>{submitting ? "Grading Sincerity..." : "Submit Apology & Unlock"}</span>
          </button>

          <button
            type="button"
            disabled={submitting || refusing}
            onClick={() => void onRefuse()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#be123c]/35 bg-[var(--quibble-paper)] px-4 py-2 text-xs font-semibold text-[#9f1239] hover:bg-[var(--quibble-blush)]/45 disabled:opacity-60 cursor-pointer"
          >
            <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
            <span>
              {refusing
                ? "Restoring Checkpoint..."
                : "Refuse to apologize (Restore Checkpoint)"}
            </span>
          </button>
        </div>
      </form>
    </motion.section>
  );
}
