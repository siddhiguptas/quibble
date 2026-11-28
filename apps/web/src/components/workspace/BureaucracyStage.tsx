import { useEffect, useState } from "react";
import {
  ChatCenteredText,
  CheckCircle,
  Checks,
  Cpu,
  Database,
  EnvelopeSimple,
  FileText,
  GithubLogo,
  PaperPlaneTilt,
  Warning,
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
import { useTheme } from "../../context/ThemeContext.js";
import type {
  ChoreographedActiveBeat,
  TimelineRerouteNotice,
} from "../../hooks/useChoreographedTimeline.js";
import { Mascot } from "../mascots/Mascot.js";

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
      readonly lightAccent: string;
      readonly darkAccent: string;
      readonly lightTint: string;
      readonly darkTint: string;
    }
  >
> = {
  quibble: {
    xPct: 50,
    yPct: 19,
    svgX: 340,
    svgY: 36,
    lightAccent: "#8F9E1E",
    darkAccent: "#3B6CF6",
    lightTint: "#EEF5C8",
    darkTint: "rgba(59, 108, 246, 0.22)",
  },
  clause: {
    xPct: 18,
    yPct: 35,
    svgX: 122,
    svgY: 66,
    lightAccent: "#D97706",
    darkAccent: "#F5B82E",
    lightTint: "#FEF3C7",
    darkTint: "rgba(245, 184, 46, 0.20)",
  },
  slouch: {
    xPct: 21,
    yPct: 80,
    svgX: 143,
    svgY: 152,
    lightAccent: "#059669",
    darkAccent: "#2AD17E",
    lightTint: "#D1FAE5",
    darkTint: "rgba(42, 209, 126, 0.20)",
  },
  dread: {
    xPct: 82,
    yPct: 35,
    svgX: 558,
    svgY: 66,
    lightAccent: "#7C4DFF",
    darkAccent: "#A855F7",
    lightTint: "#EFE6FF",
    darkTint: "rgba(168, 85, 247, 0.22)",
  },
  relay: {
    xPct: 79,
    yPct: 80,
    svgX: 537,
    svgY: 152,
    lightAccent: "#EC4899",
    darkAccent: "#F472B6",
    lightTint: "#FCE7F3",
    darkTint: "rgba(244, 114, 182, 0.20)",
  },
};

interface ConduitHopVisual {
  readonly hopId: HopId;
  readonly order: number;
  readonly shortLabel: string;
  readonly icon: typeof EnvelopeSimple;
  readonly lightAccent: string;
  readonly darkAccent: string;
  readonly lightWash: string;
  readonly darkWash: string;
}

const CONDUIT_HOPS: ReadonlyArray<ConduitHopVisual> = [
  {
    hopId: "intake-verify",
    order: 1,
    shortLabel: "Intake",
    icon: EnvelopeSimple,
    lightAccent: "#7A8718",
    darkAccent: "#CCFF00",
    lightWash: "rgba(226, 238, 152, 0.48)",
    darkWash: "rgba(204, 255, 0, 0.14)",
  },
  {
    hopId: "llm-consensus",
    order: 2,
    shortLabel: "LLM",
    icon: Cpu,
    lightAccent: "#2563EB",
    darkAccent: "#60A5FA",
    lightWash: "rgba(200, 220, 255, 0.52)",
    darkWash: "rgba(96, 165, 250, 0.16)",
  },
  {
    hopId: "pinecone-precedent",
    order: 3,
    shortLabel: "Pinecone",
    icon: Database,
    lightAccent: "#059669",
    darkAccent: "#2AD17E",
    lightWash: "rgba(194, 242, 214, 0.52)",
    darkWash: "rgba(42, 209, 126, 0.16)",
  },
  {
    hopId: "github-open-issue",
    order: 4,
    shortLabel: "GitHub",
    icon: GithubLogo,
    lightAccent: "#181615",
    darkAccent: "#E4E4E7",
    lightWash: "rgba(24, 22, 21, 0.08)",
    darkWash: "rgba(255, 255, 255, 0.10)",
  },
  {
    hopId: "github-notarize-gist",
    order: 5,
    shortLabel: "Gist",
    icon: FileText,
    lightAccent: "#7C4DFF",
    darkAccent: "#A855F7",
    lightWash: "rgba(230, 216, 255, 0.55)",
    darkWash: "rgba(168, 85, 247, 0.17)",
  },
  {
    hopId: "slack-bot-decree",
    order: 6,
    shortLabel: "Slack Bot",
    icon: ChatCenteredText,
    lightAccent: "#DB2777",
    darkAccent: "#F472B6",
    lightWash: "rgba(253, 226, 235, 0.68)",
    darkWash: "rgba(244, 114, 182, 0.16)",
  },
  {
    hopId: "slack-user-audit",
    order: 7,
    shortLabel: "Slack Audit",
    icon: Checks,
    lightAccent: "#EA580C",
    darkAccent: "#FB923C",
    lightWash: "rgba(255, 237, 213, 0.68)",
    darkWash: "rgba(251, 146, 60, 0.16)",
  },
  {
    hopId: "agentmail-deliver-and-close",
    order: 8,
    shortLabel: "AgentMail",
    icon: PaperPlaneTilt,
    lightAccent: "#B45309",
    darkAccent: "#FFD84D",
    lightWash: "rgba(255, 216, 77, 0.42)",
    darkWash: "rgba(255, 216, 77, 0.15)",
  },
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
      pillClass:
        "border-rose-500/30 bg-rose-500/12 text-rose-800 dark:text-rose-300",
      dotClass: "bg-rose-500",
    };
  }
  if (phase === "restored") {
    return {
      text: "CHECKPOINT RESTORED · Apology refused · Fly Sprite rolled back cleanly",
      pillClass:
        "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
      dotClass: "bg-amber-500",
    };
  }
  if (phase === "failed") {
    return {
      text: "SESSION HALTED · Committee adjourned due to upstream connector error",
      pillClass:
        "border-rose-500/30 bg-rose-500/12 text-rose-800 dark:text-rose-300",
      dotClass: "bg-rose-500",
    };
  }
  if (phase === "completed" && !activeHopId && !activeBeat) {
    const hopVerifiedCount = hops.filter(
      (h) => h.status === "verified" || h.status === "rerouted",
    ).length;
    const rerouteSuffix =
      reroutes.length > 0 ? ` · ${reroutes.length} Article 9 reroute` : "";
    return {
      text: `CASE CLOSED · 1 simple call refused -> 5 Sprites & ${hopVerifiedCount} live ${hopVerifiedCount === 1 ? "app" : "apps"} verified${rerouteSuffix}`,
      pillClass:
        "border-emerald-600/25 bg-[#C2F2D6]/60 text-emerald-900 dark:border-[#CCFF00]/30 dark:bg-[#CCFF00]/12 dark:text-[#CCFF00]",
      dotClass: "bg-emerald-600 dark:bg-[#CCFF00]",
    };
  }

  const currentHop = activeBeat?.hopId ?? activeHopId;
  if (currentHop) {
    return {
      text: HOP_STAGE_ACTIONS[currentHop],
      pillClass:
        "border-blue-500/25 bg-[#C8DCFF]/60 text-blue-900 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-200",
      dotClass: "bg-blue-600 dark:bg-blue-400",
    };
  }

  if (phase === "linux_verification" || activeBeat?.kind === "os_proof") {
    return {
      text: "ACT III · Running empirical Python verification script on Sprite disk",
      pillClass:
        "border-blue-500/25 bg-[#C8DCFF]/60 text-blue-900 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-200",
      dotClass: "bg-blue-600 dark:bg-blue-400",
    };
  }

  if (phase === "secret_audit" || activeBeat?.kind === "env_audit") {
    return {
      text: "ACT II · quibble-slouch attempting credential scan inside microVM",
      pillClass:
        "border-emerald-600/25 bg-[#C2F2D6]/60 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
      dotClass: "bg-emerald-600 dark:bg-emerald-400",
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
      pillClass:
        "border-amber-500/30 bg-[#FFD84D]/40 text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
      dotClass: "bg-amber-600 dark:bg-amber-400",
    };
  }

  if (activeSpeaker) {
    const spec = PERSONA_DEFINITIONS[activeSpeaker];
    return {
      text: `ACT I · ${spec.displayName} arguing from isolated ${spec.defaultSpriteName} Sprite`,
      pillClass:
        "border-blue-500/20 bg-[#C8DCFF]/50 text-blue-900 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-200",
      dotClass: "bg-blue-600 dark:bg-blue-400",
    };
  }

  if (phase === "voting") {
    return {
      text: "ACT III · Chair Quibble invoking cloture for structured binding vote",
      pillClass:
        "border-amber-500/30 bg-[#FFD84D]/40 text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
      dotClass: "bg-amber-600 dark:bg-amber-400",
    };
  }

  if (phase === "dispatching_chain") {
    return {
      text: "ACT IV · Courier Relay routing verdict across 8 Fly Connectors",
      pillClass:
        "border-blue-500/25 bg-[#C8DCFF]/55 text-blue-900 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-200",
      dotClass: "bg-blue-600 dark:bg-blue-400",
    };
  }

  return {
    text: "ACT I · Querying Pinecone Grudge Index & waking quorum Sprites",
    pillClass:
      "border-[var(--quibble-border-strong)] bg-[var(--quibble-paper)] text-[var(--quibble-ink)]",
    dotClass: "bg-[#8F9E1E] dark:bg-[#CCFF00]",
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

  const { theme } = useTheme();
  const isLight = theme === "light";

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
  const activePersonaAccent = activePersonaPos
    ? isLight
      ? activePersonaPos.lightAccent
      : activePersonaPos.darkAccent
    : null;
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

  const mutedGraphStroke = isLight
    ? "rgba(24, 22, 21, 0.08)"
    : "rgba(255, 255, 255, 0.09)";

  return (
    <section
      aria-label="Live bureaucracy and data-flow stage"
      className="mx-3 mt-3 shrink-0 rounded-[26px] border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-4 py-3.5 sm:px-5 sm:py-4 shadow-sm"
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

        <div className="inline-flex items-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-canvas)] p-0.5 text-[11px] font-mono-code">
          <button
            type="button"
            onClick={() => setManualTrack("ring")}
            className={`rounded-full px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTrack === "ring"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            Committee Ring
          </button>
          <button
            type="button"
            onClick={() => setManualTrack("conduit")}
            className={`rounded-full px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTrack === "conduit"
                ? "bg-[var(--quibble-paper)] text-[var(--quibble-ink)] shadow-xs border border-[var(--quibble-border)]"
                : "text-[var(--quibble-muted)] hover:text-[var(--quibble-ink)]"
            }`}
          >
            8-Hop Conduit ({hops.filter((h) => h.status === "verified" || h.status === "rerouted").length}/8)
          </button>
        </div>
      </div>

      {/* Animated Process Canvas */}
      {activeTrack === "ring" ? (
        <div className="relative h-[188px] w-full overflow-hidden rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/85">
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
              stroke={mutedGraphStroke}
              strokeWidth="1.5"
              strokeDasharray="4 5"
            />

            {PERSONA_IDS.map((pid) => {
              const pt = RING_NODES[pid];
              const isCurr = activePersona === pid;
              const accent = isLight ? pt.lightAccent : pt.darkAccent;
              return (
                <path
                  key={pid}
                  d={`M ${pt.svgX} ${pt.svgY} Q ${(pt.svgX + 340) / 2} ${(pt.svgY + 95) / 2} 340 95`}
                  fill="none"
                  stroke={isCurr ? accent : mutedGraphStroke}
                  strokeOpacity={isCurr ? 0.55 : 1}
                  strokeWidth={isCurr ? 2 : 1}
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* Active Speaker Sonar Ripples & Traveling Energy Packet */}
            {activePersonaPos && speakerCenterPath && activePersonaAccent && (
              <>
                <motion.circle
                  cx={activePersonaPos.svgX}
                  cy={activePersonaPos.svgY}
                  fill="none"
                  stroke={activePersonaAccent}
                  strokeWidth="2"
                  initial={{ r: 22, opacity: 0.6 }}
                  animate={{ r: [22, 42], opacity: [0.6, 0] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: "easeOut" }}
                />
                <motion.circle
                  cx={activePersonaPos.svgX}
                  cy={activePersonaPos.svgY}
                  fill="none"
                  stroke={activePersonaAccent}
                  strokeWidth="1.5"
                  initial={{ r: 22, opacity: 0.45 }}
                  animate={{ r: [22, 38], opacity: [0.45, 0] }}
                  transition={{ duration: 1.3, delay: 0.45, repeat: Infinity, ease: "easeOut" }}
                />

                <path
                  d={speakerCenterPath}
                  fill="none"
                  stroke={activePersonaAccent}
                  strokeWidth="2.4"
                  strokeDasharray="7 6"
                  className="svg-dash-flow"
                />
                <circle r="5" fill={activePersonaAccent}>
                  <animateMotion dur="0.9s" repeatCount="indefinite" path={speakerCenterPath} />
                </circle>
              </>
            )}

            {/* Rebuttal Arc Between Arguing Personas */}
            {rebuttalArcPath && activePersonaAccent && (
              <path
                d={rebuttalArcPath}
                fill="none"
                stroke={activePersonaAccent}
                strokeOpacity="0.32"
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

          {/* 5 Expressive Landing Mascot Nodes */}
          {PERSONA_IDS.map((pid) => {
            const pos = RING_NODES[pid];
            const spec = PERSONA_DEFINITIONS[pid];
            const spriteTelemetry = spriteStates[pid];
            const isSpeaking = activePersona === pid;
            const isDone = phase === "completed";
            const accent = isLight ? pos.lightAccent : pos.darkAccent;
            const tint = isLight ? pos.lightTint : pos.darkTint;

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
                    backgroundColor: isSpeaking
                      ? tint
                      : isLight
                        ? "#FFFFFF"
                        : "#17171C",
                    borderColor: isSpeaking
                      ? accent
                      : isLight
                        ? "rgba(24,22,21,0.12)"
                        : "rgba(255,255,255,0.14)",
                  }}
                  className="rounded-full border-2 p-1 shadow-xs transition-colors"
                >
                  <Mascot
                    variant={pid}
                    size={36}
                    trackMouse={false}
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
        /* Track 2: Minimal Multi-Color 8-Hop Rube Goldberg Conduit */
        <div className="overflow-x-auto rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-paper)]/85 px-3 py-3">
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
                const nextAccent = isLight ? nextNode.lightAccent : nextNode.darkAccent;

                return (
                  <g key={node.hopId}>
                    <path
                      d={basePath}
                      fill="none"
                      stroke={
                        isNextActive || isCompleted
                          ? nextAccent
                          : mutedGraphStroke
                      }
                      strokeOpacity={isCompleted && !isNextActive ? 0.35 : 1}
                      strokeWidth={isNextActive ? 2.2 : 1.5}
                      strokeDasharray={isNextActive ? "6 5" : undefined}
                      className={isNextActive ? "svg-dash-flow" : undefined}
                    />

                    {(isRerouted || nextSabotaged) && (
                      <>
                        <path
                          d={detourPath}
                          fill="none"
                          stroke="#FF7A2F"
                          strokeWidth="2.2"
                          strokeDasharray="5 4"
                          className="svg-dash-flow"
                        />
                        {isNextActive && (
                          <circle r="4" fill="#FF7A2F">
                            <animateMotion dur="0.7s" repeatCount="indefinite" path={detourPath} />
                          </circle>
                        )}
                      </>
                    )}

                    {isNextActive && !isRerouted && !nextSabotaged && (
                      <circle r="4.5" fill={nextAccent}>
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
                    stroke={isLight ? CONDUIT_HOPS[0]!.lightAccent : CONDUIT_HOPS[0]!.darkAccent}
                    strokeWidth="2.2"
                    strokeDasharray="4 4"
                    className="svg-dash-flow"
                  />
                  <circle
                    r="4"
                    fill={isLight ? CONDUIT_HOPS[0]!.lightAccent : CONDUIT_HOPS[0]!.darkAccent}
                  >
                    <animateMotion dur="0.6s" repeatCount="indefinite" path="M 8 52 L 50 52" />
                  </circle>
                </>
              )}
            </svg>

            {/* 8 Distinct Minimal Accent Conduit Nodes */}
            <div className="relative z-10 grid grid-cols-8 h-full">
              {CONDUIT_HOPS.map((node) => {
                const Icon = node.icon;
                const receipt = receiptsByHop.get(node.hopId);
                const isActive =
                  activeHopId === node.hopId || activeBeat?.hopId === node.hopId;
                const isVerified = receipt?.status === "verified";
                const isRerouted = receipt?.status === "rerouted";
                const isSabotaged = sabotageByHop.get(node.hopId)?.enabled ?? false;
                const accent = isLight ? node.lightAccent : node.darkAccent;
                const wash = isLight ? node.lightWash : node.darkWash;

                const ringBorderColor = isRerouted
                  ? "#FF7A2F"
                  : isSabotaged && !isVerified
                    ? "#E11D48"
                    : isVerified || isActive
                      ? accent
                      : isLight
                        ? "rgba(24, 22, 21, 0.14)"
                        : "rgba(255, 255, 255, 0.14)";

                const ringBackground = isRerouted
                  ? isLight
                    ? "rgba(255, 216, 77, 0.35)"
                    : "rgba(251, 146, 60, 0.15)"
                  : isSabotaged && !isVerified
                    ? isLight
                      ? "rgba(253, 226, 235, 0.7)"
                      : "rgba(225, 29, 72, 0.16)"
                    : isVerified || isActive
                      ? wash
                      : isLight
                        ? "#FFFFFF"
                        : "#121216";

                const iconColor = isRerouted
                  ? "#EA580C"
                  : isSabotaged && !isVerified
                    ? "#E11D48"
                    : isVerified || isActive
                      ? accent
                      : isLight
                        ? "#8E8A82"
                        : "#71717A";

                return (
                  <div
                    key={node.hopId}
                    className="flex flex-col items-center justify-start pt-4"
                  >
                    <div className="relative">
                      {isActive && (
                        <motion.span
                          initial={{ scale: 0.9, opacity: 0.65 }}
                          animate={{ scale: [1, 1.32], opacity: [0.55, 0] }}
                          transition={{ duration: 1, repeat: Infinity }}
                          style={{ backgroundColor: accent }}
                          className="absolute inset-0 rounded-full opacity-35"
                        />
                      )}
                      <div
                        style={{
                          borderColor: ringBorderColor,
                          backgroundColor: ringBackground,
                          color: iconColor,
                        }}
                        className={`relative flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] transition-all ${
                          isActive ? "scale-108 shadow-xs" : ""
                        }`}
                      >
                        <Icon
                          size={17}
                          weight={isVerified || isActive ? "duotone" : "regular"}
                          aria-hidden="true"
                        />
                      </div>

                      {isVerified && (
                        <span
                          style={{ color: accent }}
                          className="absolute -right-1 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--quibble-paper)]"
                        >
                          <CheckCircle size={13} weight="fill" aria-hidden="true" />
                        </span>
                      )}
                      {(isRerouted || isSabotaged) && !isVerified && (
                        <Warning
                          size={14}
                          weight="fill"
                          className="absolute -right-1 -bottom-0.5 rounded-full bg-[var(--quibble-paper)] text-[#FF7A2F]"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <span className="mt-2 text-[11px] font-bold tracking-tight text-[var(--quibble-ink)]">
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
