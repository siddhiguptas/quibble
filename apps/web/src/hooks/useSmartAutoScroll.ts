import { useCallback, useEffect, useRef, useState } from "react";

export interface UseSmartAutoScrollOptions {
  /** Monotonically changing token whenever new choreographed feed content appears */
  readonly activityKey: string;
  readonly enabled: boolean;
}

export function useSmartAutoScroll({ activityKey, enabled }: UseSmartAutoScrollOptions) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const [isPinnedToBottom, setIsPinnedToBottom] = useState(true);
  const [hasUnseenBelow, setHasUnseenBelow] = useState(false);
  const lastActivityRef = useRef(activityKey);
  const programmaticScrollRef = useRef(false);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const sentinel = bottomSentinelRef.current;
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    programmaticScrollRef.current = true;
    setIsPinnedToBottom(true);
    setHasUnseenBelow(false);

    if (sentinel) {
      sentinel.scrollIntoView({ behavior, block: "end" });
    } else {
      container.scrollTo({ top: container.scrollHeight, behavior });
    }

    window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 320);
  }, []);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container || programmaticScrollRef.current) {
      return;
    }
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom < 84;
    setIsPinnedToBottom(nearBottom);
    if (nearBottom) {
      setHasUnseenBelow(false);
    }
  }, []);

  useEffect(() => {
    if (lastActivityRef.current === activityKey) {
      return undefined;
    }
    lastActivityRef.current = activityKey;

    if (!enabled) {
      return undefined;
    }

    if (isPinnedToBottom) {
      const raf = window.requestAnimationFrame(() => {
        scrollToBottom("smooth");
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setHasUnseenBelow(true);
    return undefined;
  }, [activityKey, enabled, isPinnedToBottom, scrollToBottom]);

  return {
    scrollContainerRef,
    bottomSentinelRef,
    isPinnedToBottom,
    hasUnseenBelow,
    handleScroll,
    jumpToLive: () => scrollToBottom("smooth"),
  };
}
