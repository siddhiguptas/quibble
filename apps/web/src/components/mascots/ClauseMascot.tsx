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

export const ClauseMascot: React.FC<MascotVariantProps> = ({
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
    maxDistance: 5.5,
    blinkIntervalMin: 3400,
    blinkIntervalMax: 6000,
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
      {/* Soft Pink Wing Flairs in Background */}
      <ellipse cx="20" cy="54" rx="14" ry="18" fill="#F472B6" stroke="#181615" strokeWidth="3" transform="rotate(-18 20 54)" />
      <ellipse cx="100" cy="54" rx="14" ry="18" fill="#F472B6" stroke="#181615" strokeWidth="3" transform="rotate(18 100 54)" />

      {/* Sunny Yellow Chubby Body (Clause The Lawyer) */}
      <path
        d="M 60 18
           C 88 18 106 36 108 66
           C 110 94 92 110 60 110
           C 28 110 10 94 12 66
           C 14 36 32 18 60 18 Z"
        fill="#FFD84D"
        stroke="#181615"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* 3-Lobed Head Feather Tuft (Matching Reference) */}
      <path
        d="M 50 18 C 45 6 56 4 58 12 C 61 2 71 4 67 16 C 73 8 78 12 72 20"
        fill="#F59E0B"
        stroke="#181615"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Rosy Pink Cheeks */}
      <ellipse cx="28" cy="74" rx="6.5" ry="4" fill="#F472B6" opacity="0.85" />
      <ellipse cx="92" cy="74" rx="6.5" ry="4" fill="#F472B6" opacity="0.85" />

      {/* Left Sparkling Eye Sclera */}
      <ellipse
        cx="43"
        cy="56"
        rx="16"
        ry="18"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.2"
      />

      {/* Right Sparkling Eye Sclera */}
      <ellipse
        cx="77"
        cy="56"
        rx="16"
        ry="18"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.2"
      />

      {/* Left Interactive Pupil with Sparkling Highlights */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '43px 56px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="43" cy="56" rx="10" ry="12" fill="#181615" />
            <circle cx="40" cy="52" r="3.8" fill="#FFFFFF" />
            <circle cx="47" cy="61" r="2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="43" cy="56" rx="10" ry="12" fill="#181615" />
            <circle cx="40" cy="52" r="3.8" fill="#FFFFFF" />
            <circle cx="47" cy="61" r="2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Right Interactive Pupil with Sparkling Highlights */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '77px 56px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="77" cy="56" rx="10" ry="12" fill="#181615" />
            <circle cx="74" cy="52" r="3.8" fill="#FFFFFF" />
            <circle cx="81" cy="61" r="2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="77" cy="56" rx="10" ry="12" fill="#181615" />
            <circle cx="74" cy="52" r="3.8" fill="#FFFFFF" />
            <circle cx="81" cy="61" r="2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* OVERSIZED ROUND SPECTACLES WITH GLASS REFLECTIONS (DIRECT REFERENCE DETAIL) */}
      {/* Left Lens Frame */}
      <circle cx="43" cy="56" r="18" fill="none" stroke="#181615" strokeWidth="4.2" />
      <path d="M 32 46 C 36 42 44 42 50 45" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />

      {/* Right Lens Frame */}
      <circle cx="77" cy="56" r="18" fill="none" stroke="#181615" strokeWidth="4.2" />
      <path d="M 66 46 C 70 42 78 42 84 45" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />

      {/* Glasses Curved Bridge */}
      <path d="M 61 56 Q 60 51 59 56" stroke="#181615" strokeWidth="4" strokeLinecap="round" fill="none" />

      {/* Glasses Temples extending to the sides */}
      <line x1="25" y1="55" x2="14" y2="52" stroke="#181615" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="95" y1="55" x2="106" y2="52" stroke="#181615" strokeWidth="3.5" strokeLinecap="round" />

      {/* Cute Pink/Orange Beak */}
      <path
        d="M 54 70 C 54 66 66 66 66 70 C 66 76 54 76 54 70 Z"
        fill="#FF9F1C"
        stroke="#181615"
        strokeWidth="2.5"
      />

      {/* OPEN PINK LEGAL BOOK / DOCKET (MATCHING THE REFERENCE BOOK!) */}
      <g>
        {/* Open Book Pages (White) */}
        <path
          d="M 32 86 C 44 82 58 84 60 88 C 62 84 76 82 88 86 L 86 106 C 74 102 62 104 60 107 C 58 104 46 102 34 106 Z"
          fill="#FFFFFF"
          stroke="#181615"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Pink Book Cover Spine */}
        <path
          d="M 30 88 C 44 84 58 86 60 90 C 62 86 76 84 90 88 L 88 108 C 76 104 62 106 60 109 C 58 106 44 104 32 108 Z"
          fill="#F472B6"
          stroke="#181615"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        {/* Book Bookmark Ribbon */}
        <path d="M 60 90 L 60 104 L 63 100 L 66 104 L 66 90" fill="#FF7A2F" stroke="#181615" strokeWidth="1.2" />
      </g>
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
      whileHover={{ scale: 1.1, rotate: 3 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      onClick={onClick}
    >
      {svgContent}
    </motion.div>
  );
};
