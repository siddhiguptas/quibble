import { useEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring } from 'framer-motion';

interface UseMascotEyesOptions {
  trackMouse?: boolean;
  disableAutoBlink?: boolean;
  maxDistance?: number;
  blinkIntervalMin?: number;
  blinkIntervalMax?: number;
}

export function useMascotEyes({
  trackMouse = true,
  disableAutoBlink = false,
  maxDistance = 6,
  blinkIntervalMin = 3200,
  blinkIntervalMax = 5800,
}: UseMascotEyesOptions = {}) {
  const containerRef = useRef<SVGSVGElement | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);

  // Motion values for smooth spring physics
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = { damping: 22, stiffness: 180, mass: 0.6 };
  const pupilX = useSpring(rawX, springConfig);
  const pupilY = useSpring(rawY, springConfig);

  // Global mouse tracking
  useEffect(() => {
    if (!trackMouse) {
      rawX.set(0);
      rawY.set(0);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const mascotCenterX = rect.left + rect.width / 2;
      const mascotCenterY = rect.top + rect.height / 2;

      const dx = e.clientX - mascotCenterX;
      const dy = e.clientY - mascotCenterY;
      const distance = Math.hypot(dx, dy);

      if (distance < 1) {
        rawX.set(0);
        rawY.set(0);
        return;
      }

      // Clamped offset with non-linear ease so eyes stay playfully inside sclera
      const angle = Math.atan2(dy, dx);
      const intensity = Math.min(distance / 250, 1);
      const clampedDist = intensity * maxDistance;

      rawX.set(Math.cos(angle) * clampedDist);
      rawY.set(Math.sin(angle) * clampedDist);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [trackMouse, maxDistance, rawX, rawY]);

  // Staggered blink timer
  useEffect(() => {
    if (disableAutoBlink) {
      setIsBlinking(false);
      return;
    }

    let timeoutId: number;

    const scheduleNextBlink = () => {
      const delay = Math.random() * (blinkIntervalMax - blinkIntervalMin) + blinkIntervalMin;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => {
          setIsBlinking(false);
          scheduleNextBlink();
        }, 150);
      }, delay);
    };

    scheduleNextBlink();
    return () => clearTimeout(timeoutId);
  }, [disableAutoBlink, blinkIntervalMin, blinkIntervalMax]);

  return {
    containerRef,
    pupilX,
    pupilY,
    isBlinking,
  };
}
