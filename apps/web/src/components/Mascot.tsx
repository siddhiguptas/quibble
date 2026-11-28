import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import type { PersonaId } from "@quibble/shared";

interface CursorStore {
  x: number;
  y: number;
  listeners: Set<() => void>;
  installed: boolean;
}

const cursorStore: CursorStore = {
  x: typeof window !== "undefined" ? window.innerWidth / 2 : 500,
  y: typeof window !== "undefined" ? window.innerHeight / 2 : 400,
  listeners: new Set(),
  installed: false,
};

function ensureCursorListener(): void {
  if (cursorStore.installed || typeof window === "undefined") {
    return;
  }
  cursorStore.installed = true;
  window.addEventListener(
    "pointermove",
    (event: PointerEvent) => {
      cursorStore.x = event.clientX;
      cursorStore.y = event.clientY;
      for (const listener of cursorStore.listeners) {
        listener();
      }
    },
    { passive: true },
  );
}

export interface MascotProps {
  readonly persona: PersonaId;
  readonly size?: number;
  readonly className?: string;
  readonly mood?: "idle" | "speaking" | "offended";
}

interface PersonaVisualSpec {
  readonly fill: string;
  readonly secondary: string;
  readonly stroke: string;
  readonly cheek: string;
  readonly eyeY: number;
}

const VISUAL_SPECS: Readonly<Record<PersonaId, PersonaVisualSpec>> = {
  quibble: {
    fill: "#FFD84D",
    secondary: "#FFF3C4",
    stroke: "#181615",
    cheek: "#FF9F7A",
    eyeY: 36,
  },
  clause: {
    fill: "#C8DCFF",
    secondary: "#2563EB",
    stroke: "#181615",
    cheek: "#A3C2FF",
    eyeY: 35,
  },
  slouch: {
    fill: "#C2F2D6",
    secondary: "#2D9D78",
    stroke: "#181615",
    cheek: "#9BE5BC",
    eyeY: 38,
  },
  dread: {
    fill: "#E5DAFF",
    secondary: "#7C4DFF",
    stroke: "#181615",
    cheek: "#FDE2EB",
    eyeY: 36,
  },
  relay: {
    fill: "#FFD3B8",
    secondary: "#FF7A2F",
    stroke: "#181615",
    cheek: "#FFC09F",
    eyeY: 35,
  },
};

export function Mascot({
  persona,
  size = 56,
  className = "",
  mood = "idle",
}: MascotProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [blinking, setBlinking] = useState(false);

  const rawOffsetX = useMotionValue(0);
  const rawOffsetY = useMotionValue(0);
  const pupilX = useSpring(rawOffsetX, { stiffness: 260, damping: 24, mass: 0.4 });
  const pupilY = useSpring(rawOffsetY, { stiffness: 260, damping: 24, mass: 0.4 });

  useEffect(() => {
    if (prefersReducedMotion) {
      rawOffsetX.set(0);
      rawOffsetY.set(0);
      return;
    }

    ensureCursorListener();
    const updatePupils = (): void => {
      const el = svgRef.current;
      if (!el) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = cursorStore.x - centerX;
      const dy = cursorStore.y - centerY;
      const distance = Math.hypot(dx, dy);
      if (distance < 1) {
        rawOffsetX.set(0);
        rawOffsetY.set(0);
        return;
      }
      const maxOffset = 2.6;
      const scale = Math.min(1, distance / 180) * maxOffset;
      rawOffsetX.set((dx / distance) * scale);
      rawOffsetY.set((dy / distance) * scale);
    };

    cursorStore.listeners.add(updatePupils);
    updatePupils();
    return () => {
      cursorStore.listeners.delete(updatePupils);
    };
  }, [prefersReducedMotion, rawOffsetX, rawOffsetY]);

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }
    let active = true;
    let blinkTimeout: ReturnType<typeof setTimeout> | undefined;
    let closeTimeout: ReturnType<typeof setTimeout> | undefined;

    const scheduleBlink = (): void => {
      const delay = 2800 + Math.floor(Math.random() * 3400);
      blinkTimeout = setTimeout(() => {
        if (!active) {
          return;
        }
        setBlinking(true);
        closeTimeout = setTimeout(() => {
          if (active) {
            setBlinking(false);
            scheduleBlink();
          }
        }, 125);
      }, delay);
    };

    scheduleBlink();
    return () => {
      active = false;
      if (blinkTimeout) {
        clearTimeout(blinkTimeout);
      }
      if (closeTimeout) {
        clearTimeout(closeTimeout);
      }
    };
  }, [prefersReducedMotion]);

  const spec = VISUAL_SPECS[persona];
  const eyeLeftX = 24;
  const eyeRightX = 40;
  const eyeY = spec.eyeY;
  const mouthPath =
    mood === "offended"
      ? "M 26 48 Q 32 43 38 48"
      : mood === "speaking"
        ? "M 26 46 Q 32 51 38 46"
        : persona === "slouch"
          ? "M 27 47 L 37 46"
          : "M 26 45 Q 32 49 38 45";

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      {/* Persona Silhouette */}
      {persona === "quibble" && (
        <>
          <rect
            x="27"
            y="6"
            width="10"
            height="6"
            rx="2.5"
            fill={spec.secondary}
            stroke={spec.stroke}
            strokeWidth="2"
          />
          <line x1="32" y1="12" x2="32" y2="17" stroke={spec.stroke} strokeWidth="2" />
          <rect
            x="11"
            y="16"
            width="42"
            height="40"
            rx="20"
            fill={spec.fill}
            stroke={spec.stroke}
            strokeWidth="2.2"
          />
          {/* Tiny spectacles */}
          <circle cx={eyeLeftX} cy={eyeY} r="7.5" stroke={spec.stroke} strokeWidth="1.6" />
          <circle cx={eyeRightX} cy={eyeY} r="7.5" stroke={spec.stroke} strokeWidth="1.6" />
          <line x1="31.5" y1={eyeY} x2="32.5" y2={eyeY} stroke={spec.stroke} strokeWidth="1.6" />
        </>
      )}

      {persona === "clause" && (
        <>
          <path
            d="M25 14 L25 10 C25 8.5 26 7.5 27.5 7.5 L36.5 7.5 C38 7.5 39 8.5 39 10 L39 14"
            stroke={spec.stroke}
            strokeWidth="2"
            fill="none"
          />
          <rect
            x="12"
            y="14"
            width="40"
            height="42"
            rx="12"
            fill={spec.fill}
            stroke={spec.stroke}
            strokeWidth="2.2"
          />
          <path d="M32 49 L29 56 L35 56 Z" fill={spec.secondary} stroke={spec.stroke} strokeWidth="1.4" />
        </>
      )}

      {persona === "slouch" && (
        <>
          <path
            d="M14 23 C14 14 22 10 32 10 C42 10 50 14 50 23 L52 50 C52 54 48 56 44 56 L20 56 C16 56 12 54 12 50 Z"
            fill={spec.fill}
            stroke={spec.stroke}
            strokeWidth="2.2"
          />
          <path
            d="M16 20 Q32 14 48 20"
            stroke={spec.secondary}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}

      {persona === "dread" && (
        <>
          <path
            d="M32 10 C45 10 52 21 51 35 C50 48 44 56 32 56 C20 56 14 48 13 35 C12 21 19 10 32 10 Z"
            fill={spec.fill}
            stroke={spec.stroke}
            strokeWidth="2.2"
          />
          <path
            d="M20 26 Q25 23 28 26 M36 26 Q39 23 44 26"
            stroke={spec.secondary}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      )}

      {persona === "relay" && (
        <>
          <line x1="32" y1="8" x2="32" y2="15" stroke={spec.stroke} strokeWidth="2" />
          <circle cx="32" cy="7" r="3" fill={spec.secondary} stroke={spec.stroke} strokeWidth="1.8" />
          <rect
            x="10"
            y="15"
            width="44"
            height="40"
            rx="15"
            fill={spec.fill}
            stroke={spec.stroke}
            strokeWidth="2.2"
          />
          <path
            d="M10 23 L32 34 L54 23"
            stroke={spec.secondary}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.55"
          />
        </>
      )}

      {/* Rosy Cheeks */}
      <circle cx="17" cy={eyeY + 7} r="2.8" fill={spec.cheek} opacity="0.65" />
      <circle cx="47" cy={eyeY + 7} r="2.8" fill={spec.cheek} opacity="0.65" />

      {/* Eyes + Cursor Tracking Pupils */}
      <motion.g
        animate={{ scaleY: blinking ? 0.1 : 1 }}
        transition={{ duration: 0.08 }}
        style={{ transformOrigin: `32px ${eyeY}px` }}
      >
        <circle cx={eyeLeftX} cy={eyeY} r="4.6" fill="#FFFFFF" stroke={spec.stroke} strokeWidth="1.6" />
        <circle cx={eyeRightX} cy={eyeY} r="4.6" fill="#FFFFFF" stroke={spec.stroke} strokeWidth="1.6" />
        <motion.g style={{ x: pupilX, y: pupilY }}>
          <circle cx={eyeLeftX} cy={eyeY} r="2.2" fill={spec.stroke} />
          <circle cx={eyeRightX} cy={eyeY} r="2.2" fill={spec.stroke} />
          <circle cx={eyeLeftX - 0.7} cy={eyeY - 0.8} r="0.7" fill="#FFFFFF" />
          <circle cx={eyeRightX - 0.7} cy={eyeY - 0.8} r="0.7" fill="#FFFFFF" />
        </motion.g>
        {persona === "slouch" && !blinking && (
          <>
            <path d="M19 35.5 L29 35.5" stroke={spec.stroke} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M35 35.5 L45 35.5" stroke={spec.stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}
      </motion.g>

      {/* Expression Mouth */}
      <path d={mouthPath} stroke={spec.stroke} strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
