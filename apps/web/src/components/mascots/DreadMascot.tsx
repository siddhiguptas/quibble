import React from 'react';
import { motion } from 'framer-motion';
import { useMascotEyes } from './useMascotEyes';

interface MascotVariantProps {
  size?: number | string;
  trackMouse?: boolean;
  className?: string;
  onClick?: () => void;
  pupilOffset?: { readonly x: number; readonly y: number };
  blinkScaleY?: number;
  disableAnimation?: boolean;
}

export const DreadMascot: React.FC<MascotVariantProps> = ({
  size = 120,
  trackMouse = true,
  className = '',
  onClick,
  pupilOffset,
  blinkScaleY,
  disableAnimation = false,
}) => {
  const controlledEyes = pupilOffset !== undefined || blinkScaleY !== undefined || disableAnimation;
  const { containerRef, pupilX, pupilY, isBlinking } = useMascotEyes({
    trackMouse: controlledEyes ? false : trackMouse,
    disableAutoBlink: controlledEyes,
    maxDistance: 7,
    blinkIntervalMin: 2800,
    blinkIntervalMax: 4800,
  });

  const eyeScaleY = blinkScaleY ?? (isBlinking ? 0.08 : 1);
  const eyeTransition = blinkScaleY !== undefined ? undefined : 'transform 0.12s ease';

  const svgContent = (
    <svg
      ref={containerRef}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full overflow-visible filter drop-shadow-[0_6px_0_#181615]"
    >
      {/* Fluffy Lavender Bear/Cat Ears */}
      <circle cx="28" cy="30" r="15" fill="#7C4DFF" stroke="#181615" strokeWidth="3.5" />
      <circle cx="28" cy="30" r="8" fill="#F472B6" />
      <circle cx="92" cy="30" r="15" fill="#7C4DFF" stroke="#181615" strokeWidth="3.5" />
      <circle cx="92" cy="30" r="8" fill="#F472B6" />

      {/* Electric Violet Chubby Body (#7C4DFF) */}
      <path
        d="M 60 22
           C 88 22 106 38 108 66
           C 110 94 92 110 60 110
           C 28 110 10 94 12 66
           C 14 38 32 22 60 22 Z"
        fill="#7C4DFF"
        stroke="#181615"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* Forehead cute hair swirl */}
      <path
        d="M 54 22 C 54 14 66 14 66 22"
        fill="#C4B5FD"
        stroke="#181615"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Rosy Flushed Cheeks */}
      <ellipse cx="28" cy="74" rx="7" ry="4.5" fill="#F472B6" opacity="0.85" />
      <ellipse cx="92" cy="74" rx="7" ry="4.5" fill="#F472B6" opacity="0.85" />

      {/* GIGANTIC Sparkling Existential Anime Eyes */}
      <ellipse
        cx="43"
        cy="56"
        rx="18"
        ry="22"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.5"
      />
      <ellipse
        cx="77"
        cy="56"
        rx="18"
        ry="22"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.5"
      />

      {/* Left Interactive Starry Pupil */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '43px 56px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="43" cy="56" rx="12" ry="15" fill="#181615" />
            <path d="M 36 60 C 36 50 44 48 50 50 C 50 60 44 67 36 60 Z" fill="#6D28D9" opacity="0.4" />
            <circle cx="40" cy="50" r="4.5" fill="#FFFFFF" />
            <circle cx="48" cy="62" r="2.5" fill="#FFFFFF" />
            <circle cx="37" cy="61" r="1.5" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="43" cy="56" rx="12" ry="15" fill="#181615" />
            <path d="M 36 60 C 36 50 44 48 50 50 C 50 60 44 67 36 60 Z" fill="#6D28D9" opacity="0.4" />
            {/* Big Main Starry Reflection */}
            <circle cx="40" cy="50" r="4.5" fill="#FFFFFF" />
            <circle cx="48" cy="62" r="2.5" fill="#FFFFFF" />
            <circle cx="37" cy="61" r="1.5" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Right Interactive Starry Pupil */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '77px 56px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="77" cy="56" rx="12" ry="15" fill="#181615" />
            <path d="M 70 60 C 70 50 78 48 84 50 C 84 60 78 67 70 60 Z" fill="#6D28D9" opacity="0.4" />
            <circle cx="74" cy="50" r="4.5" fill="#FFFFFF" />
            <circle cx="82" cy="62" r="2.5" fill="#FFFFFF" />
            <circle cx="71" cy="61" r="1.5" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="77" cy="56" rx="12" ry="15" fill="#181615" />
            <path d="M 70 60 C 70 50 78 48 84 50 C 84 60 78 67 70 60 Z" fill="#6D28D9" opacity="0.4" />
            {/* Big Main Starry Reflection */}
            <circle cx="74" cy="50" r="4.5" fill="#FFFFFF" />
            <circle cx="82" cy="62" r="2.5" fill="#FFFFFF" />
            <circle cx="71" cy="61" r="1.5" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Tiny Wavy Dramatic "Oh No" Mouth */}
      <path
        d="M 53 78 Q 57 74 60 78 Q 63 82 67 78"
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Cute Paws Pressed to Cheeks in Kawaii Dramatic Shock */}
      <ellipse cx="26" cy="80" rx="6" ry="8" transform="rotate(25 26 80)" fill="#C4B5FD" stroke="#181615" strokeWidth="2.8" />
      <ellipse cx="94" cy="80" rx="6" ry="8" transform="rotate(-25 94 80)" fill="#C4B5FD" stroke="#181615" strokeWidth="2.8" />

      {/* Little Comic Panic Sweat Mark */}
      <path
        d="M 102 38 C 102 38 106 43 106 46 C 106 48 104 50 102 50 C 100 50 98 48 98 46 C 98 43 102 38 102 38 Z"
        fill="#93C5FD"
        stroke="#181615"
        strokeWidth="1.8"
      />
    </svg>
  );

  if (disableAnimation) {
    return (
      <div
        className={`inline-block relative select-none ${className}`}
        style={{ width: size, height: size }}
        onClick={onClick}
      >
        {svgContent}
      </div>
    );
  }

  return (
    <motion.div
      className={`inline-block relative select-none cursor-pointer ${className}`}
      style={{ width: size, height: size }}
      whileHover={{ scale: 1.1, rotate: -3 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      onClick={onClick}
    >
      {svgContent}
    </motion.div>
  );
};
