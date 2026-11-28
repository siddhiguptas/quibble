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

export const RelayMascot: React.FC<MascotVariantProps> = ({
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
    maxDistance: 6,
    blinkIntervalMin: 3000,
    blinkIntervalMax: 5000,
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
      {/* Cute Flying Wing Flairs */}
      <ellipse cx="20" cy="56" rx="14" ry="16" fill="#FDE047" stroke="#181615" strokeWidth="3" transform="rotate(-20 20 56)" />
      <ellipse cx="100" cy="56" rx="14" ry="16" fill="#FDE047" stroke="#181615" strokeWidth="3" transform="rotate(20 100 56)" />

      {/* Warm Golden Yellow Chubby Body (#FFC82C) */}
      <path
        d="M 60 22
           C 88 22 106 38 108 66
           C 110 94 92 110 60 110
           C 28 110 10 94 12 66
           C 14 38 32 22 60 22 Z"
        fill="#FFC82C"
        stroke="#181615"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* Aviator Goggles on Forehead (Direct Reference Detail) */}
      <g>
        {/* Goggles Strap */}
        <path d="M 18 36 C 36 28 84 28 102 36" stroke="#181615" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        {/* Left Goggle Lens */}
        <circle cx="44" cy="28" r="12" fill="#60A5FA" stroke="#181615" strokeWidth="3.5" />
        <path d="M 38 23 C 41 20 48 20 50 23" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        {/* Right Goggle Lens */}
        <circle cx="76" cy="28" r="12" fill="#60A5FA" stroke="#181615" strokeWidth="3.5" />
        <path d="M 70 23 C 73 20 80 20 82 23" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        {/* Goggle Bridge */}
        <line x1="56" y1="28" x2="64" y2="28" stroke="#181615" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      {/* Rosy Pink Cheeks */}
      <ellipse cx="28" cy="74" rx="7" ry="4" fill="#F472B6" opacity="0.85" />
      <ellipse cx="92" cy="74" rx="7" ry="4" fill="#F472B6" opacity="0.85" />

      {/* Left Sparkling Eye Sclera */}
      <ellipse
        cx="43"
        cy="58"
        rx="16"
        ry="19"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.2"
      />

      {/* Right Sparkling Eye Sclera */}
      <ellipse
        cx="77"
        cy="58"
        rx="16"
        ry="19"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.2"
      />

      {/* Left Interactive Pupil with Sparkling Highlights */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '43px 58px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="43" cy="58" rx="10" ry="13" fill="#181615" />
            <circle cx="40" cy="53" r="4" fill="#FFFFFF" />
            <circle cx="47" cy="63" r="2.2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="43" cy="58" rx="10" ry="13" fill="#181615" />
            <circle cx="40" cy="53" r="4" fill="#FFFFFF" />
            <circle cx="47" cy="63" r="2.2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Right Interactive Pupil with Sparkling Highlights */}
      <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '77px 58px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="77" cy="58" rx="10" ry="13" fill="#181615" />
            <circle cx="74" cy="53" r="4" fill="#FFFFFF" />
            <circle cx="81" cy="63" r="2.2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            <ellipse cx="77" cy="58" rx="10" ry="13" fill="#181615" />
            <circle cx="74" cy="53" r="4" fill="#FFFFFF" />
            <circle cx="81" cy="63" r="2.2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Excited Open Smiling Beak/Mouth */}
      <path
        d="M 54 74 Q 60 83 66 74"
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="#181615"
      />
      <path d="M 56 76 Q 60 81 64 76" fill="#F472B6" />

      {/* Cute Crossbody Courier Messenger Satchel */}
      <g>
        {/* Strap across chest */}
        <line x1="32" y1="84" x2="88" y2="100" stroke="#B45309" strokeWidth="3" strokeLinecap="round" />
        {/* Courier Bag */}
        <rect x="74" y="86" width="18" height="15" rx="3.5" transform="rotate(-12 74 86)" fill="#3B82F6" stroke="#181615" strokeWidth="2.5" />
        {/* White envelope flap latch */}
        <polygon points="78,88 84,93 90,88" fill="#FFFFFF" stroke="#181615" strokeWidth="1.5" />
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
      whileHover={{ scale: 1.1, rotate: 4 }}
      whileTap={{ scale: 0.94 }}
      animate={{
        rotate: [0, 3, -3, 0],
      }}
      transition={{
        rotate: { repeat: Infinity, duration: 6, ease: 'easeInOut' },
        scale: { type: 'spring', stiffness: 400, damping: 18 },
      }}
      onClick={onClick}
    >
      {svgContent}
    </motion.div>
  );
};
