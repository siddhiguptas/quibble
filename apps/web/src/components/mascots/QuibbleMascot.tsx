import React from 'react';
import { motion } from 'framer-motion';
import { useMascotEyes } from './useMascotEyes';
import { useTheme } from '../../context/ThemeContext';

interface MascotVariantProps {
  size?: number | string;
  trackMouse?: boolean;
  className?: string;
  onClick?: () => void;
  pupilOffset?: { readonly x: number; readonly y: number };
  blinkScaleY?: number;
  disableAnimation?: boolean;
  colorTheme?: 'light' | 'dark';
}

export const QuibbleMascot: React.FC<MascotVariantProps> = ({
  size = 120,
  trackMouse = true,
  className = '',
  onClick,
  pupilOffset,
  blinkScaleY,
  disableAnimation = false,
  colorTheme,
}) => {
  const { theme } = useTheme();
  const effectiveTheme = colorTheme ?? theme;
  const isLight = effectiveTheme === 'light';
  const bodyColor = isLight ? '#8F9E1E' : '#3B6CF6';
  const hairColor = isLight ? '#A8B826' : '#60A5FA';

  const controlledEyes = pupilOffset !== undefined || blinkScaleY !== undefined || disableAnimation;
  const { containerRef, pupilX, pupilY, isBlinking } = useMascotEyes({
    trackMouse: controlledEyes ? false : trackMouse,
    disableAutoBlink: controlledEyes,
    maxDistance: 6.5,
    blinkIntervalMin: 3000,
    blinkIntervalMax: 5500,
  });

  const leftEyeScaleY = blinkScaleY ?? (isBlinking ? 0.08 : 1);
  const rightEyeScaleY = blinkScaleY ?? (isBlinking ? 0.08 : 1);
  const eyeTransition = blinkScaleY !== undefined ? undefined : 'transform 0.12s ease';

  const svgContent = (
    <svg
      ref={containerRef}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full overflow-visible filter drop-shadow-[0_6px_0_#181615]"
    >
      {/* Soft Pink Inner Ears / Side Wings */}
      <ellipse cx="22" cy="52" rx="14" ry="18" fill="#F472B6" stroke="#181615" strokeWidth="3" transform="rotate(-15 22 52)" />
      <ellipse cx="98" cy="52" rx="14" ry="18" fill="#F472B6" stroke="#181615" strokeWidth="3" transform="rotate(15 98 52)" />

      {/* Chubby Plump Body / Head */}
      <path
        d="M 60 18
           C 88 18 106 36 108 64
           C 110 92 92 110 60 110
           C 28 110 10 92 12 64
           C 14 36 32 18 60 18 Z"
        fill={bodyColor}
        stroke="#181615"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* 3-Lobed Cute Hair Tuft on Head */}
      <path
        d="M 52 20 C 48 8 58 6 60 14 C 62 4 72 6 68 18"
        fill={hairColor}
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Rosy Glowing Cheeks */}
      <ellipse cx="30" cy="74" rx="7" ry="4.5" fill="#F472B6" opacity="0.85" />
      <ellipse cx="90" cy="74" rx="7" ry="4.5" fill="#F472B6" opacity="0.85" />

      {/* Left Sparkling Anime Eye Sclera */}
      <ellipse
        cx="44"
        cy="58"
        rx="17"
        ry="20"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.5"
      />

      {/* Right Sparkling Anime Eye Sclera */}
      <ellipse
        cx="76"
        cy="58"
        rx="17"
        ry="20"
        fill="#FFFFFF"
        stroke="#181615"
        strokeWidth="3.5"
      />

      {/* Left Interactive Pupil with Sparkling Dual Catchlights */}
      <g style={{ transform: `scaleY(${leftEyeScaleY})`, transformOrigin: '44px 58px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="44" cy="58" rx="11" ry="14" fill="#181615" />
            <path d="M 37 62 C 37 54 44 52 51 54 C 51 63 46 68 37 62 Z" fill="#2563EB" opacity="0.4" />
            <circle cx="41" cy="53" r="4.2" fill="#FFFFFF" />
            <circle cx="48" cy="63" r="2.2" fill="#FFFFFF" />
            <circle cx="39" cy="62" r="1.2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            {/* Deep Pupil Base */}
            <ellipse cx="44" cy="58" rx="11" ry="14" fill="#181615" />
            <path d="M 37 62 C 37 54 44 52 51 54 C 51 63 46 68 37 62 Z" fill="#2563EB" opacity="0.4" />
            {/* Big Main Sparkling Reflection */}
            <circle cx="41" cy="53" r="4.2" fill="#FFFFFF" />
            {/* Secondary Lower Catchlight */}
            <circle cx="48" cy="63" r="2.2" fill="#FFFFFF" />
            {/* Tiny Star Specular */}
            <circle cx="39" cy="62" r="1.2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Right Interactive Pupil with Sparkling Dual Catchlights */}
      <g style={{ transform: `scaleY(${rightEyeScaleY})`, transformOrigin: '76px 58px', transition: eyeTransition }}>
        {pupilOffset ? (
          <g transform={`translate(${pupilOffset.x}, ${pupilOffset.y})`}>
            <ellipse cx="76" cy="58" rx="11" ry="14" fill="#181615" />
            <path d="M 69 62 C 69 54 76 52 83 54 C 83 63 78 68 69 62 Z" fill="#2563EB" opacity="0.4" />
            <circle cx="73" cy="53" r="4.2" fill="#FFFFFF" />
            <circle cx="80" cy="63" r="2.2" fill="#FFFFFF" />
            <circle cx="71" cy="62" r="1.2" fill="#FFFFFF" />
          </g>
        ) : (
          <motion.g style={{ x: pupilX, y: pupilY }}>
            {/* Deep Pupil Base */}
            <ellipse cx="76" cy="58" rx="11" ry="14" fill="#181615" />
            <path d="M 69 62 C 69 54 76 52 83 54 C 83 63 78 68 69 62 Z" fill="#2563EB" opacity="0.4" />
            {/* Big Main Sparkling Reflection */}
            <circle cx="73" cy="53" r="4.2" fill="#FFFFFF" />
            {/* Secondary Lower Catchlight */}
            <circle cx="80" cy="63" r="2.2" fill="#FFFFFF" />
            {/* Tiny Star Specular */}
            <circle cx="71" cy="62" r="1.2" fill="#FFFFFF" />
          </motion.g>
        )}
      </g>

      {/* Cute Confident Committee Smiling Mouth */}
      <path
        d="M 54 78 Q 60 85 66 78"
        stroke="#181615"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="#181615"
      />
      <path
        d="M 56 80 Q 60 84 64 80"
        fill="#F472B6"
      />

      {/* Chubby Little Paws Holding Golden Chairman Gavel */}
      <g>
        {/* Gavel handle & head */}
        <line x1="52" y1="96" x2="68" y2="88" stroke="#D97706" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="63" y="82" width="10" height="6" rx="2" transform="rotate(-26 63 82)" fill="#FFD84D" stroke="#181615" strokeWidth="2" />

        {/* Left Little White Paw */}
        <circle cx="48" cy="94" r="5" fill="#FFFFFF" stroke="#181615" strokeWidth="2.5" />
        {/* Right Little White Paw */}
        <circle cx="72" cy="94" r="5" fill="#FFFFFF" stroke="#181615" strokeWidth="2.5" />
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
      whileHover={{ scale: 1.1, rotate: -3 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      onClick={onClick}
    >
      {svgContent}
    </motion.div>
  );
};
