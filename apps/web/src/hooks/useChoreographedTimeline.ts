import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PERSONA_DEFINITIONS,
  type AbsurdityMetrics,
  type CommitteeMessageEvent,
  type CommitteePhase,
  type EnvProofAudit,
  type HopId,
  type HopReceipt,
  type HostageState,
  type OsProofArtifactEvent,
  type PersonaId,
  type PrecedentEntry,
  type QuibbleSSEEvent,
  type RunSummary,
  type SpriteLifecycleStatus,
} from "@quibble/shared";

export type PlaybackSpeed = "1x" | "2x" | "instant";

export interface ChoreographedActiveBeat {
  readonly kind: "drafting" | "env_audit" | "os_proof" | "hop_transmitting" | "precedent";
  readonly persona?: PersonaId;
  readonly spriteName?: string;
  readonly stance?: CommitteeMessageEvent["stance"] | "derail";
  readonly label: string;
  readonly hopId?: HopId;
  readonly hopOrder?: number;
  readonly provider?: string;
}

export interface TimelineRerouteNotice {
  readonly hopId: HopId;
  readonly failedProvider: string;
  readonly fallbackRoute: string;
  readonly panicMessage: string;
  readonly reason: string;
  readonly timestamp: string;
}

export interface DerivedTimelineState {
  readonly phase: CommitteePhase;
  readonly prompt: string;
  readonly turns: readonly CommitteeMessageEvent[];
  readonly envProof: EnvProofAudit | null;
  readonly visibleEnvLinesCount: number;
  readonly verification: OsProofArtifactEvent | null;
  readonly hops: readonly HopReceipt[];
  readonly activeHopId: HopId | null;
  readonly reroutes: readonly TimelineRerouteNotice[];
  readonly precedentLookup: {
    readonly source: "pinecone" | "local_ledger";
    readonly matches: readonly PrecedentEntry[];
  } | null;
  readonly spriteStates: Readonly<
    Partial<Record<PersonaId, { status: SpriteLifecycleStatus; latencyMs: number }>>
  >;
  readonly activeSpeaker: PersonaId | null;
  readonly activeTargetSpeaker: PersonaId | null;
  readonly hostage: HostageState | null;
  readonly verdict: string | null;
  readonly formalMemoMarkdown: string | null;
  readonly absurdityJustification: string | null;
  readonly metrics: AbsurdityMetrics | null;
  readonly errorBanner: string | null;
}

const TERMINAL_PHASES = new Set<CommitteePhase>([
  "completed",
  "hostage_locked",
  "restored",
  "failed",
]);

function eventDedupeKey(evt: QuibbleSSEEvent): string {
  switch (evt.type) {
    case "run:state":
      return `run:state:${evt.phase}:${evt.timestamp}`;
    case "precedent:lookup":
      return `precedent:lookup:${evt.source}`;
    case "sprite:wake":
      return `sprite:wake:${evt.persona}:${evt.status}:${evt.timestamp}`;
    case "committee:message":
      return `committee:message:${evt.turnIndex}`;
    case "security:env_proof":
      return "security:env_proof";
    case "os:proof_artifact":
      return "os:proof_artifact";
    case "chain:hop_start":
      return `chain:hop_start:${evt.hopId}`;
    case "chain:hop_receipt":
      return `chain:hop_receipt:${evt.receipt.hopId}`;
    case "chain:reroute":
      return `chain:reroute:${evt.hopId}`;
    case "hostage:locked":
      return `hostage:locked:${evt.timestamp}`;
    case "hostage:apology_graded":
      return `hostage:apology_graded:${evt.hostage.attempts}:${evt.sincerityScore}`;
    case "hostage:unlocked":
      return "hostage:unlocked";
    case "hostage:restored":
      return "hostage:restored";
    case "telemetry:update":
      return `telemetry:update:${evt.metrics.debateTurns}:${evt.metrics.hopsVerified}:${evt.timestamp}`;
    case "run:complete":
      return "run:complete";
    case "run:error":
      return `run:error:${evt.timestamp}`;
    default:
      return `${evt.type}:${"timestamp" in evt ? evt.timestamp : ""}`;
  }
}

export function synthesizeEventsFromSummary(summary: RunSummary): QuibbleSSEEvent[] {
  const synthesized: QuibbleSSEEvent[] = [];
  synthesized.push({
    type: "run:state",
    runId: summary.runId,
    prompt: summary.prompt,
    phase: summary.turns.length > 0 ? "debating" : summary.phase,
    executionMode: summary.executionMode,
    detail: "Replaying committee docket.",
    timestamp: summary.createdAt,
  });

  let injectedEnvProof = false;
  for (const turn of summary.turns) {
    if (turn.round >= 2 && summary.envProof && !injectedEnvProof) {
      injectedEnvProof = true;
      synthesized.push({
        type: "run:state",
        runId: summary.runId,
        prompt: summary.prompt,
        phase: "secret_audit",
        executionMode: summary.executionMode,
        detail: "Intern Slouch probing container environment.",
        timestamp: summary.envProof.checkedAt,
      });
      synthesized.push({
        type: "security:env_proof",
        runId: summary.runId,
        persona: "slouch",
        proof: summary.envProof,
        timestamp: summary.envProof.checkedAt,
      });
      synthesized.push({
        type: "run:state",
        runId: summary.runId,
        prompt: summary.prompt,
        phase: "debating",
        executionMode: summary.executionMode,
        detail: "Zero secrets confirmed on disk.",
        timestamp: turn.timestamp,
      });
    }
    synthesized.push(turn);
  }

  if (summary.envProof && !injectedEnvProof) {
    synthesized.push({
      type: "security:env_proof",
      runId: summary.runId,
      persona: "slouch",
      proof: summary.envProof,
      timestamp: summary.envProof.checkedAt,
    });
  }

  if (summary.verification) {
    synthesized.push({
      type: "run:state",
      runId: summary.runId,
      prompt: summary.prompt,
      phase: "linux_verification",
      executionMode: summary.executionMode,
      detail: "Executing empirical Python script.",
      timestamp: summary.verification.timestamp,
    });
    synthesized.push(summary.verification);
  }

  if (summary.hops.length > 0) {
    synthesized.push({
      type: "run:state",
      runId: summary.runId,
      prompt: summary.prompt,
      phase: "dispatching_chain",
      executionMode: summary.executionMode,
      detail: "Routing verdict through 8 Fly Connectors.",
      timestamp: summary.hops[0]!.timestamp,
    });
    for (const receipt of summary.hops) {
      synthesized.push({
        type: "chain:hop_start",
        runId: summary.runId,
        hopId: receipt.hopId,
        order: receipt.order,
        provider: receipt.provider,
        title: receipt.title,
        justification: receipt.justification,
        timestamp: receipt.timestamp,
      });
      synthesized.push({
        type: "chain:hop_receipt",
        runId: summary.runId,
        receipt,
        timestamp: receipt.timestamp,
      });
    }
  }

  if (summary.hostage.status === "locked" || summary.hostage.status === "apology_rejected") {
    synthesized.push({
      type: "hostage:locked",
      runId: summary.runId,
      hostage: summary.hostage,
      timestamp: summary.updatedAt,
    });
  } else if (summary.oneLineVerdict && summary.metrics) {
    synthesized.push({
      type: "run:complete",
      runId: summary.runId,
      oneLineVerdict: summary.oneLineVerdict,
      formalMemoMarkdown: summary.formalMemoMarkdown ?? "",
      absurdityJustification: summary.absurdityJustification ?? "",
      metrics: summary.metrics,
      decrypted: summary.hostage.status === "decrypted",
      timestamp: summary.updatedAt,
    });
  }

  return synthesized;
}

function getBeatTimings(
  evt: QuibbleSSEEvent,
  speed: PlaybackSpeed,
): { readonly leadInMs: number; readonly dwellMs: number } {
  if (speed === "instant") {
    return { leadInMs: 0, dwellMs: 0 };
  }
  const scale = speed === "2x" ? 0.5 : 1;

  switch (evt.type) {
    case "committee:message":
      return {
        leadInMs: Math.round(360 * scale),
        dwellMs: Math.round(740 * scale),
      };
    case "security:env_proof":
      return {
        leadInMs: Math.round(450 * scale),
        dwellMs: Math.round(950 * scale),
      };
    case "os:proof_artifact":
      return {
        leadInMs: Math.round(420 * scale),
        dwellMs: Math.round(730 * scale),
      };
    case "chain:hop_start":
      return {
        leadInMs: 0,
        dwellMs: Math.round(620 * scale),
      };
    case "chain:hop_receipt":
    case "chain:reroute":
      return {
        leadInMs: 0,
        dwellMs: Math.round(380 * scale),
      };
    case "precedent:lookup":
      return {
        leadInMs: Math.round(280 * scale),
        dwellMs: Math.round(420 * scale),
      };
    case "sprite:wake":
      return {
        leadInMs: 0,
        dwellMs: evt.status === "waking" ? Math.round(140 * scale) : Math.round(90 * scale),
      };
    case "run:state":
      return {
        leadInMs: 0,
        dwellMs: Math.round(140 * scale),
      };
    case "run:complete":
      return {
        leadInMs: 0,
        dwellMs: Math.round(450 * scale),
      };
    case "telemetry:update":
    case "heartbeat":
      return { leadInMs: 0, dwellMs: 16 };
    default:
      return { leadInMs: 0, dwellMs: Math.round(220 * scale) };
  }
}

function describeUpcomingBeat(evt: QuibbleSSEEvent): ChoreographedActiveBeat | null {
  switch (evt.type) {
    case "committee:message": {
      const def = PERSONA_DEFINITIONS[evt.persona];
      const actionNoun =
        evt.isDerail
          ? "an off-topic derailment"
          : evt.stance === "objection"
            ? "a bylaw objection"
            : evt.stance === "dissent"
              ? "existential dissent"
              : "a procedural motion";
      return {
        kind: "drafting",
        persona: evt.persona,
        spriteName: evt.spriteName,
        stance: evt.isDerail ? "derail" : evt.stance,
        label: `${def.displayName} (${evt.spriteName}) is drafting ${actionNoun}...`,
      };
    }
    case "security:env_proof":
      return {
        kind: "env_audit",
        persona: "slouch",
        spriteName: evt.proof.spriteName,
        label: `${evt.proof.spriteName} probing environment & SSH dotfiles...`,
      };
    case "os:proof_artifact":
      return {
        kind: "os_proof",
        persona: evt.persona,
        spriteName: evt.spriteName,
        label: `${evt.spriteName} executing Python verification script...`,
      };
    case "chain:hop_start":
      return {
        kind: "hop_transmitting",
        persona: "relay",
        hopId: evt.hopId,
        hopOrder: evt.order,
        provider: evt.provider,
        label: `Hop ${evt.order}/8 (${evt.title}): Transmitting payload -> Waiting for read-back receipt...`,
      };
    case "precedent:lookup":
      return {
        kind: "precedent",
        persona: "clause",
        label: "Querying Pinecone Grudge Index for prior offenses...",
      };
    default:
      return null;
  }
}

export interface UseChoreographedTimelineOptions {
  readonly runId: string | null;
  readonly rawEvents: readonly QuibbleSSEEvent[];
  readonly fallbackSummary: RunSummary | null;
  readonly initialInstant?: boolean;
}

export function useChoreographedTimeline({
  runId,
  rawEvents,
  fallbackSummary,
  initialInstant = false,
}: UseChoreographedTimelineOptions) {
  const [speed, setSpeed] = useState<PlaybackSpeed>(initialInstant ? "instant" : "1x");
  const [visibleCount, setVisibleCount] = useState(0);
  const [activeBeat, setActiveBeat] = useState<ChoreographedActiveBeat | null>(null);
  const [visibleEnvLines, setVisibleEnvLines] = useState(0);
  const [replayingExplicit, setReplayingExplicit] = useState(false);
  const previousRunIdRef = useRef<string | null>(null);
  const postRevealDwellRef = useRef(0);

  const normalizedQueue = useMemo<QuibbleSSEEvent[]>(() => {
    const source =
      rawEvents.length > 0
        ? rawEvents
        : fallbackSummary
          ? synthesizeEventsFromSummary(fallbackSummary)
          : [];
    const seen = new Set<string>();
    const deduped: QuibbleSSEEvent[] = [];
    for (const evt of source) {
      if (evt.type === "heartbeat") {
        continue;
      }
      const key = eventDedupeKey(evt);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(evt);
      }
    }
    return deduped;
  }, [fallbackSummary, rawEvents]);

  // Reset playback state when active run changes
  useEffect(() => {
    if (previousRunIdRef.current !== runId) {
      previousRunIdRef.current = runId;
      postRevealDwellRef.current = 0;
      setReplayingExplicit(false);
      setSpeed(initialInstant ? "instant" : "1x");
      setVisibleCount(initialInstant ? normalizedQueue.length : 0);
      setActiveBeat(null);
      setVisibleEnvLines(0);
    }
  }, [initialInstant, normalizedQueue.length, runId]);

  // Snap to instant when opening a completed historical run (unless user triggered Replay Drama)
  useEffect(() => {
    if (initialInstant && !replayingExplicit) {
      setSpeed("instant");
    }
  }, [initialInstant, replayingExplicit]);

  // Sync instant mode when historical snapshot completes initial load
  useEffect(() => {
    if (speed === "instant") {
      postRevealDwellRef.current = 0;
      setVisibleCount(normalizedQueue.length);
      setActiveBeat(null);
    }
  }, [normalizedQueue.length, speed]);

  // Progressive terminal line reveal for Slouch env proof
  const revealedState = useMemo<DerivedTimelineState>(() => {
    const slice = normalizedQueue.slice(0, visibleCount);
    let phase: CommitteePhase = "convening";
    let prompt = fallbackSummary?.prompt ?? "";
    const turns: CommitteeMessageEvent[] = [];
    let envProof: EnvProofAudit | null = null;
    let verification: OsProofArtifactEvent | null = null;
    const hopsMap = new Map<HopId, HopReceipt>();
    let activeHopId: HopId | null = null;
    const reroutes: TimelineRerouteNotice[] = [];
    let precedentLookup: DerivedTimelineState["precedentLookup"] = null;
    const spriteStates: Partial<
      Record<PersonaId, { status: SpriteLifecycleStatus; latencyMs: number }>
    > = {};
    let activeSpeaker: PersonaId | null = activeBeat?.persona ?? null;
    let activeTargetSpeaker: PersonaId | null = null;
    let hostage: HostageState | null = null;
    let verdict: string | null = null;
    let formalMemoMarkdown: string | null = null;
    let absurdityJustification: string | null = null;
    let metrics: AbsurdityMetrics | null = null;
    let errorBanner: string | null = null;

    for (const evt of slice) {
      switch (evt.type) {
        case "run:state":
          phase = evt.phase;
          prompt = evt.prompt;
          if (evt.phase !== "dispatching_chain") {
            activeHopId = null;
          }
          break;
        case "precedent:lookup":
          precedentLookup = { source: evt.source, matches: evt.matches };
          break;
        case "sprite:wake":
          spriteStates[evt.persona] = {
            status: evt.status,
            latencyMs: evt.latencyMs,
          };
          if (evt.status === "waking" || evt.status === "executing") {
            activeSpeaker = evt.persona;
          }
          break;
        case "committee:message":
          if (!turns.some((t) => t.turnIndex === evt.turnIndex)) {
            const prior = turns[turns.length - 1];
            activeTargetSpeaker = prior && prior.persona !== evt.persona ? prior.persona : null;
            turns.push(evt);
            activeSpeaker = evt.persona;
            spriteStates[evt.persona] = {
              status: "ready",
              latencyMs: evt.osMetadata.wakeMs,
            };
          }
          break;
        case "security:env_proof":
          envProof = evt.proof;
          activeSpeaker = "slouch";
          break;
        case "os:proof_artifact":
          verification = evt;
          activeSpeaker = evt.persona;
          break;
        case "chain:hop_start":
          activeHopId = evt.hopId;
          activeSpeaker = "relay";
          break;
        case "chain:hop_receipt":
          hopsMap.set(evt.receipt.hopId, evt.receipt);
          if (activeHopId === evt.receipt.hopId) {
            activeHopId = null;
          }
          break;
        case "chain:reroute":
          hopsMap.set(evt.receipt.hopId, evt.receipt);
          reroutes.push({
            hopId: evt.hopId,
            failedProvider: evt.failedProvider,
            fallbackRoute: evt.fallbackRoute,
            panicMessage: evt.panicMessage,
            reason: evt.reason,
            timestamp: evt.timestamp,
          });
          if (activeHopId === evt.hopId) {
            activeHopId = null;
          }
          break;
        case "hostage:locked":
        case "hostage:apology_graded":
        case "hostage:restored":
          hostage = evt.hostage;
          if (evt.type === "hostage:locked") {
            phase = "hostage_locked";
            verdict = null;
            formalMemoMarkdown = null;
            absurdityJustification = null;
          } else if (evt.type === "hostage:restored") {
            phase = "restored";
            verdict = null;
            formalMemoMarkdown = null;
            absurdityJustification = null;
          } else if (!evt.accepted) {
            verdict = null;
            formalMemoMarkdown = null;
            absurdityJustification = null;
          }
          break;
        case "hostage:unlocked":
          hostage = evt.hostage;
          verdict = evt.oneLineVerdict;
          phase = "completed";
          break;
        case "telemetry:update":
          metrics = evt.metrics;
          break;
        case "run:complete":
          verdict = evt.oneLineVerdict;
          formalMemoMarkdown = evt.formalMemoMarkdown;
          absurdityJustification = evt.absurdityJustification;
          metrics = evt.metrics;
          phase = "completed";
          activeHopId = null;
          activeSpeaker = null;
          break;
        case "run:error":
          errorBanner = evt.message;
          phase = "failed";
          break;
      }
    }

    if (activeBeat?.hopId) {
      activeHopId = activeBeat.hopId;
    }

    // Preserve updated hostage / verdict after terminal playback completes
    if (
      fallbackSummary &&
      visibleCount >= normalizedQueue.length &&
      TERMINAL_PHASES.has(fallbackSummary.phase)
    ) {
      if (!hostage && fallbackSummary.hostage.status !== "none") {
        hostage = fallbackSummary.hostage;
      } else if (
        hostage &&
        fallbackSummary.hostage.status !== hostage.status
      ) {
        hostage = fallbackSummary.hostage;
      }

      const allowFinalVerdict =
        fallbackSummary.phase === "completed" &&
        (fallbackSummary.hostage.status === "none" ||
          fallbackSummary.hostage.status === "decrypted");

      if (!allowFinalVerdict) {
        verdict = null;
        formalMemoMarkdown = null;
        absurdityJustification = null;
      } else {
        if (fallbackSummary.oneLineVerdict && !verdict) {
          verdict = fallbackSummary.oneLineVerdict;
        }
        if (!formalMemoMarkdown && fallbackSummary.formalMemoMarkdown) {
          formalMemoMarkdown = fallbackSummary.formalMemoMarkdown;
        }
        if (!absurdityJustification && fallbackSummary.absurdityJustification) {
          absurdityJustification = fallbackSummary.absurdityJustification;
        }
      }
      if (!metrics && fallbackSummary.metrics) {
        metrics = fallbackSummary.metrics;
      }
      if (hopsMap.size === 0 && fallbackSummary.hops.length > 0) {
        for (const h of fallbackSummary.hops) {
          hopsMap.set(h.hopId, h);
        }
      }
    }

    const totalEnvLines = envProof ? envProof.commandOutput.split(/\r?\n/).length : 0;

    return {
      phase,
      prompt,
      turns,
      envProof,
      visibleEnvLinesCount:
        speed === "instant" ? totalEnvLines : Math.min(totalEnvLines, visibleEnvLines || totalEnvLines),
      verification,
      hops: Array.from(hopsMap.values()).sort((a, b) => a.order - b.order),
      activeHopId,
      reroutes,
      precedentLookup,
      spriteStates,
      activeSpeaker,
      activeTargetSpeaker,
      hostage,
      verdict,
      formalMemoMarkdown,
      absurdityJustification,
      metrics,
      errorBanner,
    };
  }, [activeBeat, fallbackSummary, normalizedQueue, speed, visibleCount, visibleEnvLines]);

  // Choreographed playback scheduler: waits dwellMs for just-revealed item, then runs leadInMs for next item
  useEffect(() => {
    if (!runId || speed === "instant") {
      return;
    }
    if (visibleCount >= normalizedQueue.length) {
      if (postRevealDwellRef.current > 0) {
        const doneTimer = window.setTimeout(() => {
          postRevealDwellRef.current = 0;
          setActiveBeat(null);
        }, postRevealDwellRef.current);
        return () => window.clearTimeout(doneTimer);
      }
      setActiveBeat(null);
      return;
    }

    const nextEvt = normalizedQueue[visibleCount];
    if (!nextEvt) {
      return;
    }

    const { leadInMs, dwellMs } = getBeatTimings(nextEvt, speed);
    const waitBeforeNextLeadIn = postRevealDwellRef.current;

    let cancelled = false;
    let dwellTimer: number | undefined;
    let leadTimer: number | undefined;

    const startNextEvent = (): void => {
      if (cancelled) {
        return;
      }
      const beatPreview = describeUpcomingBeat(nextEvt);
      setActiveBeat(beatPreview);

      if (leadInMs > 0) {
        leadTimer = window.setTimeout(() => {
          if (cancelled) {
            return;
          }
          postRevealDwellRef.current = dwellMs;
          setVisibleCount((prev) => prev + 1);
          setActiveBeat((current) =>
            nextEvt.type === "committee:message" || nextEvt.type === "security:env_proof"
              ? null
              : current,
          );
        }, leadInMs);
      } else {
        postRevealDwellRef.current = dwellMs;
        setVisibleCount((prev) => prev + 1);
      }
    };

    if (waitBeforeNextLeadIn > 0) {
      dwellTimer = window.setTimeout(startNextEvent, waitBeforeNextLeadIn);
    } else {
      startNextEvent();
    }

    return () => {
      cancelled = true;
      if (dwellTimer !== undefined) {
        window.clearTimeout(dwellTimer);
      }
      if (leadTimer !== undefined) {
        window.clearTimeout(leadTimer);
      }
    };
  }, [normalizedQueue, runId, speed, visibleCount]);

  // Progressive terminal line animation whenever envProof becomes visible
  useEffect(() => {
    const proof = revealedState.envProof;
    if (!proof) {
      setVisibleEnvLines(0);
      return;
    }
    const lines = proof.commandOutput.split(/\r?\n/);
    if (speed === "instant") {
      setVisibleEnvLines(lines.length);
      return;
    }

    setVisibleEnvLines((prev) => Math.max(1, prev));
    const stepMs = speed === "2x" ? 45 : 85;
    const timer = window.setInterval(() => {
      setVisibleEnvLines((prev) => {
        if (prev >= lines.length) {
          window.clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, stepMs);

    return () => {
      window.clearInterval(timer);
    };
  }, [revealedState.envProof, speed]);

  const skipToEnd = useCallback(() => {
    postRevealDwellRef.current = 0;
    setSpeed("instant");
    setActiveBeat(null);
    setVisibleCount(normalizedQueue.length);
  }, [normalizedQueue.length]);

  const replayDrama = useCallback((nextSpeed: "1x" | "2x" = "1x") => {
    postRevealDwellRef.current = 0;
    setReplayingExplicit(true);
    setVisibleEnvLines(0);
    setActiveBeat(null);
    setVisibleCount(0);
    setSpeed(nextSpeed);
  }, []);

  const isPlaying = speed !== "instant" && visibleCount < normalizedQueue.length;

  return {
    speed,
    setSpeed,
    skipToEnd,
    replayDrama,
    isPlaying,
    activeBeat,
    visibleCount,
    totalEventsCount: normalizedQueue.length,
    state: revealedState,
  };
}
