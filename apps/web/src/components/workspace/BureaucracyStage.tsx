import { useEffect, useState } from "react";
import {
  ChatCenteredText,
  Checks,
  Cpu,
  Database,
  EnvelopeSimple,
  FileText,
  GithubLogo,
  PaperPlaneTilt,
  Warning,
  CheckCircle,
} from "@phosphor-icons/react";
import {
  PERSONA_DEFINITIONS,
  PERSONA_IDS,
  type CommitteePhase,
  type EnvProofAudit,
  type HopId,
  type HopReceipt,
  type HopSabotageState,
  type OsProofArtifactEvent,
  type PersonaId,
  type SpriteLifecycleStatus,
} from "@quibble/shared";
import { motion } from "framer-motion";
import type {
  ChoreographedActiveBeat,
  TimelineRerouteNotice,
} from "../../hooks/useChoreographedTimeline.js";
import { Mascot } from "../Mascot.js";

export interface BureaucracyStageProps {
  readonly runId: string;
  readonly promptText: string;
  readonly phase: CommitteePhase;
  readonly activeBeat: ChoreographedActiveBeat | null;
  readonly activeSpeaker: PersonaId | null;
  readonly activeTargetSpeaker: PersonaId | null;
  readonly spriteStates: Readonly<
    Partial<Record<PersonaId, { status: SpriteLifecycleStatus; latencyMs: number }>>
  >;
  readonly envProof: EnvProofAudit | null;
  readonly verification: OsProofArtifactEvent | null;
  readonly hops: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly reroutes: readonly TimelineRerouteNotice[];
  readonly sabotageStates: readonly HopSabotageState[];
  readonly turnsCount: number;
}

type StageTrack = "ring" | "conduit";

const RING_NODES: Readonly<
  Record<
    PersonaId,
    {
      readonly xPct: number;
      readonly yPct: number;
      readonly svgX: number;
      readonly svgY: number;
      readonly accentHex: string;
      readonly tintBg: string;
    }
  >
> = {
  quibble: { xPct: 50, yPct: 19, svgX: 340, svgY: 36, accentHex: "#D97706", tintBg: "#FFF8DB" },
  clause: { xPct: 18, yPct: 35, svgX: 122, svgY: 66, accentHex: "#2563EB", tintBg: "#DCEAFF" },
  slouch: { xPct: 21, yPct: 80, svgX: 143, svgY: 152, accentHex: "#059669", tintBg: "#D7F7E5" },
  dread: { xPct: 82, yPct: 35, svgX: 558, svgY: 66, accentHex: "#7C4DFF", tintBg: "#EFE6FF" },
  relay: { xPct: 79, yPct: 80, svgX: 537, svgY: 152, accentHex: "#EA580C", tintBg: "#FFE6D5" },
};

const CONDUIT_HOPS: ReadonlyArray<{
  readonly hopId: HopId;
  readonly order: number;
  readonly shortLabel: string;
  readonly icon: typeof EnvelopeSimple;
}> = [
  { hopId: "intake-verify", order: 1, shortLabel: "Intake", icon: EnvelopeSimple },
  { hopId: "llm-consensus", order: 2, shortLabel: "LLM", icon: Cpu },
  { hopId: "pinecone-precedent", order: 3, shortLabel: "Pinecone", icon: Database },
  { hopId: "github-open-issue", order: 4, shortLabel: "GitHub", icon: GithubLogo },
  { hopId: "github-notarize-gist", order: 5, shortLabel: "Gist", icon: FileText },
  { hopId: "slack-bot-decree", order: 6, shortLabel: "Slack Bot", icon: ChatCenteredText },
  { hopId: "slack-user-audit", order: 7, shortLabel: "Slack Audit", icon: Checks },
  { hopId: "agentmail-deliver-and-close", order: 8, shortLabel: "AgentMail", icon: PaperPlaneTilt },
];

const HOP_STAGE_ACTIONS: Readonly<Record<HopId, string>> = {
  "intake-verify": "ACT IV · Certifying AgentMail & docket intake via Fly Gateway (Hop 1 of 8)",
  "llm-consensus": "ACT IV · Sealing Groq / Ollama / OpenRouter transcript consensus (Hop 2 of 8)",
  "pinecone-precedent": "ACT IV · Upserting precedent vector to Pinecone index (Hop 3 of 8)",
  "github-open-issue": "ACT IV · Filing public GitHub Issue record via Fly Gateway (Hop 4 of 8)",
  "github-notarize-gist": "ACT IV · Notarizing 1-page committee memo via GitHub Gist (Hop 5 of 8)",
  "slack-bot-decree": "ACT IV · Sending decree to Slack #quibble-committee via Fly Gateway (Hop 6 of 8)",
  "slack-user-audit": "ACT IV · Auditing Slack decree with connected human Slack account (Hop 7 of 8)",
  "agentmail-deliver-and-close": "ACT IV · Delivering final verdict via AgentMail & sealing GitHub Issue (Hop 8 of 8)",
};

function buildLiveBanner(props: BureaucracyStageProps): {
  readonly text: string;
  readonly pillClass: string;
  readonly dotClass: string;
} {
  const { phase, activeBeat, activeSpeaker, activeHopId, hops, reroutes } = props;

  if (phase === "hostage_locked") {
    return {
      text: "HOSTAGE MODE · Verdict encrypted on disk · Waiting for sincere apology",
      pillClass: "border-[#be123c]/25 bg-[var(--quibble-blush)]/75 text-[#881337]",
      dotClass: "bg-[#e11d48]",
    };
  }
  if (phase === "restored") {
    return {
      text: "CHECKPOINT RESTORED · Apology refused · Fly Sprite rolled back cleanly",
      pillClass: "border-[#d97706]/30 bg-[var(--quibble-butter)]/45 text-[#78350f]",
      dotClass: "bg-[#d97706]",
    };
  }
  if (phase === "failed") {
    return {
      text: "SESSION HALTED · Committee adjourned due to upstream connector error",
      pillClass: "border-[#be123c]/25 bg-[var(--quibble-blush)]/70 text-[#881337]",
      dotClass: "bg-[#be123c]",
    };
  }
  if (phase === "completed" && !activeHopId && !activeBeat) {
    const hopVerifiedCount = hops.filter(
      (h) => h.status === "verified" || h.status === "rerouted",
    ).length;
    const rerouteSuffix =
      reroutes.length > 0 ? ` · ${reroutes.length} Article 9 reroute` : "";
    return {
      text: `CASE CLOSED · 1 simple call refused -> 5 Sprites & ${hopVerifiedCount || 8} live apps verified${rerouteSuffix}`,
      pillClass: "border-[#15803d]/25 bg-[var(--quibble-mint)]/65 text-[#14532d]",
      dotClass: "bg-[#15803d]",
    };
  }

  const currentHop = activeBeat?.hopId ?? activeHopId;
  if (currentHop) {
    return {
      text: HOP_STAGE_ACTIONS[currentHop],
      pillClass: "border-[#2563eb]/25 bg-[var(--quibble-periwinkle)]/60 text-[#1e3a8a]",
      dotClass: "bg-[#2563eb]",
    };
  }

  if (phase === "linux_verification" || activeBeat?.kind === "os_proof") {
    return {
      text: "ACT III · Running empirical Python verification script on Sprite disk",
      pillClass: "border-[#2563eb]/25 bg-[var(--quibble-periwinkle)]/60 text-[#1e3a8a]",
      dotClass: "bg-[#2563eb]",
    };
  }

  if (phase === "secret_audit" || activeBeat?.kind === "env_audit") {
    return {
      text: "ACT II · quibble-slouch attempting credential scan inside microVM",
      pillClass: "border-[#059669]/25 bg-[var(--quibble-mint)]/65 text-[#065f46]",
      dotClass: "bg-[#059669]",
    };
  }

  if (activeBeat?.kind === "drafting" && activeBeat.persona) {
    const spec = PERSONA_DEFINITIONS[activeBeat.persona];
    const stancePhrase =
      activeBeat.stance === "derail"
        ? "Off-Topic Tangent"
        : activeBeat.stance === "objection"
          ? "Bylaw Objection"
          : activeBeat.stance === "dissent"
            ? "Existential Dissent"
            : "Procedural Motion";
    return {
      text: `ACT I · Waking ${spec.defaultSpriteName} Sprite -> Drafting ${stancePhrase}`,
      pillClass: "border-[#d97706]/25 bg-[var(--quibble-butter)]/45 text-[#713f12]",
      dotClass: "bg-[#d97706]",
    };
  }

  if (activeSpeaker) {
    const spec = PERSONA_DEFINITIONS[activeSpeaker];
    return {
      text: `ACT I · ${spec.displayName} arguing from isolated ${spec.defaultSpriteName} Sprite`,
      pillClass: "border-[#2563eb]/20 bg-[var(--quibble-periwinkle)]/50 text-[#1e3a8a]",
      dotClass: "bg-[#2563eb]",
    };
  }

  if (phase === "voting") {
    return {
      text: "ACT III · Chair Quibble invoking cloture for structured binding vote",
      pillClass: "border-[#d97706]/25 bg-[var(--quibble-butter)]/45 text-[#713f12]",
      dotClass: "bg-[#d97706]",
    };
  }

  if (phase === "dispatching_chain") {
    return {
      text: "ACT IV · Courier Relay routing verdict across 8 Fly Connectors",
      pillClass: "border-[#2563eb]/25 bg-[var(--quibble-periwinkle)]/55 text-[#1e3a8a]",
      dotClass: "bg-[#2563eb]",
    };
  }

  return {
    text: "ACT I · Querying Pinecone Grudge Index & waking quorum Sprites",
    pillClass: "border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] text-[var(--quibble-ink)]",
    dotClass: "bg-[#2563eb]",
  };
}

export function BureaucracyStage(props: BureaucracyStageProps) {
  const {
    runId,
    promptText,
    phase,
    activeBeat,
    activeSpeaker,
    activeTargetSpeaker,
    spriteStates,
    envProof,
    verification,
    hops,
    activeHopId,
    reroutes,
    sabotageStates,
    turnsCount,
  } = props;

  const isConduitPhase =
    phase === "dispatching_chain" ||
    phase === "completed" ||
    activeHopId !== null ||
    hops.length > 0;

  const [manualTrack, setManualTrack] = useState<StageTrack | null>(null);

  useEffect(() => {
    setManualTrack(null);
  }, [runId]);

  const activeTrack: StageTrack = manualTrack ?? (isConduitPhase ? "conduit" : "ring");
  const banner = buildLiveBanner(props);

  const receiptsByHop = new Map<HopId, HopReceipt>();
  for (const r of hops) {
    receiptsByHop.set(r.hopId, r);
  }
  const sabotageByHop = new Map<HopId, HopSabotageState>();
  for (const s of sabotageStates) {
    sabotageByHop.set(s.hopId, s);
  }

  const activePersona = activeBeat?.persona ?? activeSpeaker;
  const activePersonaPos = activePersona ? RING_NODES[activePersona] : null;
  const targetPos =
    activeTargetSpeaker && activeTargetSpeaker !== activePersona
      ? RING_NODES[activeTargetSpeaker]
      : null;

  const shortPrompt =
    promptText.length > 26 ? `${promptText.slice(0, 24).trimEnd()}...` : promptText || "...";

  const speakerCenterPath = activePersonaPos
    ? `M ${activePersonaPos.svgX} ${activePersonaPos.svgY} Q ${(activePersonaPos.svgX + 340) / 2} ${Math.min(activePersonaPos.svgY, 95) - 14} 340 95`
    : null;

  const rebuttalArcPath =
    activePersonaPos && targetPos
      ? `M ${activePersonaPos.svgX} ${activePersonaPos.svgY} Q 340 24 ${targetPos.svgX} ${targetPos.svgY}`
      : null;

  return (
    <section
      aria-label="Live bureaucracy and data-flow stage"
      className="mx-3 mt-3 shrink-0 rounded-[26px] border border-black/5 bg-[#FDFBF7] px-4 py-3.5 sm:px-5 sm:py-4 shadow-sm"
    >
      {/* Top Strip — Live Narration & Track Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div
          className={`inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${banner.pillClass}`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${banner.dotClass} pulse-mint`}
            aria-hidden="true"
          />
          <span className="truncate">{banner.text}</span>
        </div>

        <div className="inline-flex items-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-canvas)] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setManualTrack("ring")}
            className={`rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              activeTrack === "ring"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            Committee Ring
          </button>
          <button
            type="button"
            onClick={() => setManualTrack("conduit")}
            className={`rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer ${
              activeTrack === "conduit"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            8-Hop Conduit ({hops.filter((h) => h.status === "verified" || h.status === "rerouted").length}/8)
          </button>
        </div>
      </div>

      {/* Animated Process Canvas */}
      {activeTrack === "ring" ? (
        <div className="relative h-[188px] w-full overflow-hidden rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/75">
          {/* SVG Graph Layer */}
          <svg
            viewBox="0 0 680 190"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <ellipse
              cx="340"
              cy="95"
              rx="235"
              ry="70"
              fill="none"
              stroke="rgba(24,22,21,0.06)"
              strokeWidth="1.5"
              strokeDasharray="4 5"
            />

            {PERSONA_IDS.map((pid) => {
              const pt = RING_NODES[pid];
              const isCurr = activePersona === pid;
              return (
                <path
                  key={pid}
                  d={`M ${pt.svgX} ${pt.svgY} Q ${(pt.svgX + 340) / 2} ${(pt.svgY + 95) / 2} 340 95`}
                  fill="none"
                  stroke={isCurr ? pt.accentHex : "rgba(24,22,21,0.10)"}
                  strokeOpacity={isCurr ? 0.5 : 1}
                  strokeWidth={isCurr ? 2 : 1}
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* Active Speaker Sonar Ripples & Traveling Energy Packet */}
            {activePersonaPos && speakerCenterPath && (
              <>
                <motion.circle
                  cx={activePersonaPos.svgX}
                  cy={activePersonaPos.svgY}
                  fill="none"
                  stroke={activePersonaPos.accentHex}
                  strokeWidth="2"
                  initial={{ r: 22, opacity: 0.6 }}
                  animate={{ r: [22, 42], opacity: [0.6, 0] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: "easeOut" }}
                />
                <motion.circle
                  cx={activePersonaPos.svgX}
                  cy={activePersonaPos.svgY}
                  fill="none"
                  stroke={activePersonaPos.accentHex}
                  strokeWidth="1.5"
                  initial={{ r: 22, opacity: 0.45 }}
                  animate={{ r: [22, 38], opacity: [0.45, 0] }}
                  transition={{ duration: 1.3, delay: 0.45, repeat: Infinity, ease: "easeOut" }}
                />

                <path
                  d={speakerCenterPath}
                  fill="none"
                  stroke={activePersonaPos.accentHex}
                  strokeWidth="2.4"
                  strokeDasharray="7 6"
                  className="svg-dash-flow"
                />
                <circle r="5" fill={activePersonaPos.accentHex}>
                  <animateMotion dur="0.9s" repeatCount="indefinite" path={speakerCenterPath} />
                </circle>
              </>
            )}

            {/* Rebuttal Arc Between Arguing Personas */}
            {rebuttalArcPath && activePersonaPos && (
              <path
                d={rebuttalArcPath}
                fill="none"
                stroke={activePersonaPos.accentHex}
                strokeOpacity="0.28"
                strokeWidth="1.75"
                strokeDasharray="5 5"
                className="svg-dash-flow"
              />
            )}
          </svg>

          {/* Center Docket Pill */}
          <div
            style={{ left: "50%", top: "51%" }}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          >
            <div className="rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-3.5 py-1.5 text-center shadow-xs">
              <p className="text-xs font-extrabold tracking-tight text-[var(--quibble-ink)] whitespace-nowrap">
                &ldquo;{shortPrompt}&rdquo;
              </p>
              <p className="text-[10px] font-mono-code text-[var(--quibble-muted)]">
                {phase === "completed"
                  ? "Verdict notarized"
                  : `${turnsCount} turns filed`}
              </p>
            </div>
          </div>

          {/* 5 Pastel Mascot Nodes */}
          {PERSONA_IDS.map((pid) => {
            const pos = RING_NODES[pid];
            const spec = PERSONA_DEFINITIONS[pid];
            const spriteTelemetry = spriteStates[pid];
            const isSpeaking = activePersona === pid;
            const isDone = phase === "completed";

            let microLabel = "sleeping";
            if (isSpeaking && activeBeat?.kind === "drafting") {
              microLabel = "drafting...";
            } else if (isSpeaking && pid === "slouch" && (envProof || activeBeat?.kind === "env_audit")) {
              microLabel = envProof ? `${envProof.secretsFound} secrets` : "scanning...";
            } else if (pid === "relay" && verification) {
              microLabel = "py verified";
            } else if (isSpeaking) {
              microLabel = "arguing";
            } else if (spriteTelemetry) {
              microLabel =
                spriteTelemetry.status === "waking"
                  ? "waking"
                  : spriteTelemetry.latencyMs > 0
                    ? `wake ${spriteTelemetry.latencyMs}ms`
                    : "ready";
            } else if (isDone) {
              microLabel = "done";
            }

            return (
              <motion.div
                key={pid}
                style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                animate={
                  isSpeaking
                    ? { scale: 1.09, y: -3 }
                    : { scale: 1, y: 0 }
                }
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              >
                <div
                  style={{
                    backgroundColor: isSpeaking ? pos.tintBg : "#FFFFFF",
                    borderColor: isSpeaking ? pos.accentHex : "rgba(24,22,21,0.10)",
                  }}
                  className="rounded-full border-2 p-1 shadow-xs transition-colors"
                >
                  <Mascot
                    persona={pid}
                    size={36}
                    mood={
                      pid === "dread" && phase === "hostage_locked"
                        ? "offended"
                        : isSpeaking
                          ? "speaking"
                          : "idle"
                    }
                  />
                </div>
                <div className="mt-0.5 flex items-center gap-1 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)]/95 px-2 py-0.5 text-[10px] leading-none shadow-2xs whitespace-nowrap">
                  <span className="font-bold text-[var(--quibble-ink)]">
                    {spec.displayName.split(" ").pop()}
                  </span>
                  <span className="font-mono-code text-[var(--quibble-muted)]">
                    {microLabel}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        /* Track 2: Live 8-Hop Rube Goldberg Conduit */
        <div className="overflow-x-auto rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/80 px-3 py-3">
          <div className="relative min-w-[650px] h-[134px]">
            <svg
              viewBox="0 0 800 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 top-0 h-[92px] w-full"
              aria-hidden="true"
            >
              {CONDUIT_HOPS.slice(0, -1).map((node, idx) => {
                const nextNode = CONDUIT_HOPS[idx + 1]!;
                const x1 = (idx + 0.5) * 100;
                const x2 = (idx + 1.5) * 100;
                const nextReceipt = receiptsByHop.get(nextNode.hopId);
                const isNextActive =
                  activeHopId === nextNode.hopId || activeBeat?.hopId === nextNode.hopId;
                const isRerouted =
                  nextReceipt?.status === "rerouted" ||
                  reroutes.some((r) => r.hopId === nextNode.hopId);
                const nextSabotaged = sabotageByHop.get(nextNode.hopId)?.enabled ?? false;
                const basePath = `M ${x1} 52 C ${x1 + 35} 34, ${x2 - 35} 70, ${x2} 52`;
                const detourPath = `M ${x1} 52 Q ${(x1 + x2) / 2} 8 ${x2} 52`;
                const isCompleted =
                  nextReceipt?.status === "verified" || nextReceipt?.status === "rerouted";

                return (
                  <g key={node.hopId}>
                    <path
                      d={basePath}
                      fill="none"
                      stroke={
                        isNextActive
                          ? "#2563EB"
                          : isCompleted
                            ? "#15803D"
                            : "rgba(24,22,21,0.12)"
                      }
                      strokeOpacity={isCompleted && !isNextActive ? 0.45 : 1}
                      strokeWidth={isNextActive ? 2.6 : 2}
                      strokeDasharray={isNextActive ? "6 5" : undefined}
                      className={isNextActive ? "svg-dash-flow" : undefined}
                    />

                    {(isRerouted || nextSabotaged) && (
                      <>
                        <path
                          d={detourPath}
                          fill="none"
                          stroke="#FF7A2F"
                          strokeWidth="2.4"
                          strokeDasharray="5 4"
                          className="svg-dash-flow"
                        />
                        {isNextActive && (
                          <circle r="4.5" fill="#FF7A2F">
                            <animateMotion dur="0.7s" repeatCount="indefinite" path={detourPath} />
                          </circle>
                        )}
                      </>
                    )}

                    {isNextActive && !isRerouted && !nextSabotaged && (
                      <circle r="5" fill="#2563EB">
                        <animateMotion dur="0.65s" repeatCount="indefinite" path={basePath} />
                      </circle>
                    )}
                  </g>
                );
              })}

              {/* First hop entry packet animation */}
              {(activeHopId === "intake-verify" || activeBeat?.hopId === "intake-verify") && (
                <>
                  <path
                    d="M 8 52 L 50 52"
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                    strokeDasharray="4 4"
                    className="svg-dash-flow"
                  />
                  <circle r="4.5" fill="#2563EB">
                    <animateMotion dur="0.6s" repeatCount="indefinite" path="M 8 52 L 50 52" />
                  </circle>
                </>
              )}
            </svg>

            {/* 8 Horizontal Conduit Nodes */}
            <div className="relative z-10 grid grid-cols-8 h-full">
              {CONDUIT_HOPS.map((node) => {
                const Icon = node.icon;
                const receipt = receiptsByHop.get(node.hopId);
                const isActive =
                  activeHopId === node.hopId || activeBeat?.hopId === node.hopId;
                const isVerified = receipt?.status === "verified";
                const isRerouted = receipt?.status === "rerouted";
                const isSabotaged = sabotageByHop.get(node.hopId)?.enabled ?? false;

                return (
                  <div
                    key={node.hopId}
                    className="flex flex-col items-center justify-start pt-4"
                  >
                    <div className="relative">
                      {isActive && (
                        <motion.span
                          initial={{ scale: 0.9, opacity: 0.7 }}
                          animate={{ scale: [1, 1.32], opacity: [0.65, 0] }}
                          transition={{ duration: 1, repeat: Infinity }}
                          className="absolute inset-0 rounded-full bg-[var(--quibble-cobalt)]/35"
                        />
                      )}
                      <div
                        className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 transition-all ${
                          isRerouted
                            ? "border-[var(--quibble-tangerine)] bg-[var(--quibble-butter)]/45 text-[#9a3412]"
                            : isVerified
                              ? "border-[#15803d] bg-[var(--quibble-mint)]/75 text-[#14532d]"
                              : isActive
                                ? "border-[var(--quibble-cobalt)] bg-[var(--quibble-periwinkle)] text-[#1e3a8a] shadow-sm scale-105"
                                : isSabotaged
                                  ? "border-[#e11d48]/50 bg-[var(--quibble-blush)]/65 text-[#9f1239]"
                                  : "border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] text-[var(--quibble-muted)]"
                        }`}
                      >
                        <Icon size={18} weight={isVerified || isActive ? "duotone" : "regular"} aria-hidden="true" />
                      </div>

                      {isVerified && (
                        <CheckCircle
                          size={15}
                          weight="fill"
                          className="absolute -right-1 -bottom-0.5 rounded-full bg-white text-[#15803d]"
                          aria-hidden="true"
                        />
                      )}
                      {(isRerouted || isSabotaged) && !isVerified && (
                        <Warning
                          size={15}
                          weight="fill"
                          className="absolute -right-1 -bottom-0.5 rounded-full bg-white text-[var(--quibble-tangerine)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <span className="mt-2 text-[11px] font-bold text-[var(--quibble-ink)]">
                      {node.shortLabel}
                    </span>

                    <span className="mt-0.5 text-[10px] font-mono-code text-[var(--quibble-muted)]">
                      {isActive
                        ? "verifying..."
                        : isRerouted
                          ? "Article 9"
                          : receipt
                            ? `${receipt.latencyMs}ms`
                            : isSabotaged
                              ? "503 armed"
                              : `hop 0${node.order}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
