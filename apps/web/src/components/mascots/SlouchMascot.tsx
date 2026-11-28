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

export const SlouchMascot: React.FC<MascotVariantProps> = ({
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
    maxDistance: 4.5,
    blinkIntervalMin: 4000,
    blinkIntervalMax: 7000,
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
      {/* Soft Lavender Ear Wings */}
      <ellipse cx="22" cy="56" rx="13" ry="16" fill="#C4B5FD" stroke="#181615" strokeWidth="3" transform="rotate(-15 22 56)" />
      <ellipse cx="98" cy="56" rx="13" ry="16" fill="#C4B5FD" stroke="#181615" strokeWidth="3" transform="rotate(15 98 56)" />

      {/* Emerald Mint Chubby Body (#18B87A) */}
      <path
        d="M 60 22
           C 88 22 106 38 108 66
           C 110 94 92 110 60 110
           C 28 110 10 94 12 66
           C 14 38 32 22 60 22 Z"
        fill="#18B87A"
        stroke="#181615"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* Slouching Sleepy Nightcap / Beanie Drooping to the Right */}
      <path
        d="M 38 28
           C 42 16 78 14 84 26
           C 96 24 108 34 104 46
           C 100 56 88 48 82 32 Z"
        fill="#A7F3D0"
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Beanie Fluffy Pom-Pom */}
      <circle cx="106" cy="48" r="7" fill="#FFFFFF" stroke="#181615" strokeWidth="2.5" />

      {/* Rosy Cheeks */}
      <ellipse cx="30" cy="74" rx="7" ry="4" fill="#F472B6" opacity="0.85" />
      <ellipse cx="90" cy="74" rx="7" ry="4" fill="#F472B6" opacity="0.85" />

      {/* Left Sleepy Eye (Drooping Eyelid with Sparkling Pupil) */}
      <g transform="translate(43, 58)">
        <ellipse cx="0" cy="0" rx="16" ry="17" fill="#FFFFFF" stroke="#181615" strokeWidth="3.2" />
        <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '0px 3px', transition: eyeTransition }}>
          {pupilOffset ? (
            <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
              <ellipse cx="0" cy="3" rx="10" ry="10" fill="#181615" />
              <circle cx="-3" cy="0" r="3.5" fill="#FFFFFF" />
              <circle cx="4" cy="6" r="1.8" fill="#FFFFFF" />
            </g>
          ) : (
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <ellipse cx="0" cy="3" rx="10" ry="10" fill="#181615" />
              <circle cx="-3" cy="0" r="3.5" fill="#FFFFFF" />
              <circle cx="4" cy="6" r="1.8" fill="#FFFFFF" />
            </motion.g>
          )}
        </g>
        {/* Heavy Drooping Half-Closed Sleepy Eyelid */}
        <path
          d="M -17 -1 Q 0 -6 17 -1 L 17 -18 L -17 -18 Z"
          fill="#18B87A"
          stroke="#181615"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      </g>

      {/* Right Sleepy Eye */}
      <g transform="translate(77, 58)">
        <ellipse cx="0" cy="0" rx="16" ry="17" fill="#FFFFFF" stroke="#181615" strokeWidth="3.2" />
        <g style={{ transform: `scaleY(${eyeScaleY})`, transformOrigin: '0px 3px', transition: eyeTransition }}>
          {pupilOffset ? (
            <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
              <ellipse cx="0" cy="3" rx="10" ry="10" fill="#181615" />
              <circle cx="-3" cy="0" r="3.5" fill="#FFFFFF" />
              <circle cx="4" cy="6" r="1.8" fill="#FFFFFF" />
            </g>
          ) : (
            <motion.g style={{ x: pupilX, y: pupilY }}>
              <ellipse cx="0" cy="3" rx="10" ry="10" fill="#181615" />
              <circle cx="-3" cy="0" r="3.5" fill="#FFFFFF" />
              <circle cx="4" cy="6" r="1.8" fill="#FFFFFF" />
            </motion.g>
          )}
        </g>
        {/* Heavy Drooping Half-Closed Sleepy Eyelid */}
        <path
          d="M -17 -1 Q 0 -6 17 -1 L 17 -18 L -17 -18 Z"
          fill="#18B87A"
          stroke="#181615"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      </g>

      {/* Crooked Lazy Smirk */}
      <path
        d="M 52 78 Q 62 84 72 76"
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Chubby Hands Holding Warm Coffee Cup */}
      <g>
        {/* Mug body */}
        <rect x="52" y="86" width="16" height="18" rx="4" fill="#FFFFFF" stroke="#181615" strokeWidth="2.5" />
        {/* Mug handle */}
        <path d="M 68 89 C 74 89 74 97 68 97" fill="none" stroke="#181615" strokeWidth="2.5" strokeLinecap="round" />
        {/* Coffee liquid */}
        <ellipse cx="60" cy="87" rx="6" ry="2" fill="#78350F" />
        {/* Steam curls */}
        <path d="M 58 83 Q 56 80 58 77" stroke="#181615" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <path d="M 62 83 Q 64 80 62 77" stroke="#181615" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        {/* Little green paws holding cup */}
        <circle cx="50" cy="95" r="4.5" fill="#18B87A" stroke="#181615" strokeWidth="2.2" />
        <circle cx="70" cy="95" r="4.5" fill="#18B87A" stroke="#181615" strokeWidth="2.2" />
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
      whileHover={{ scale: 1.1, rotate: -4 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      onClick={onClick}
    >
      {svgContent}
    </motion.div>
  );
};
