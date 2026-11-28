import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useMascotEyes } from '../mascots/useMascotEyes';
import { useTheme } from '../../context/ThemeContext';
import {
  Check,
  Copy,
  ArrowUpRight,
  Sparkle,
} from '@phosphor-icons/react';

interface FooterReferenceProps {
  onScrollToDemo?: () => void;
  onOpenWorkspace?: () => void;
}

export const FooterReference: React.FC<FooterReferenceProps> = ({
  onScrollToDemo,
  onOpenWorkspace,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [copied, setCopied] = useState(false);
  const { containerRef, pupilX, pupilY } = useMascotEyes({
    trackMouse: true,
    maxDistance: 6,
  });

  const handleCopyEmail = () => {
    navigator.clipboard.writeText('committee@quibble.fly.dev');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <footer
      className={`w-full relative select-none transition-colors duration-300 ${
        isLight ? 'bg-[#F7F4EB] text-[#181615]' : 'bg-[#08080A] text-white'
      }`}
    >
      {/* 1. TOP BAND */}
      <div
        className={`w-full pt-10 sm:pt-14 pb-4 px-4 text-center transition-colors ${
          isLight ? 'bg-[#F7F4EB]' : 'bg-[#08080A]'
        }`}
      >
        <span
          className={`text-[11px] font-mono font-bold tracking-widest uppercase ${
            isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
          }`}
        >
          FLY.IO HACKSGIVING 2026 · THE OVERTHINKING COMMITTEE
        </span>
      </div>

      {/* 2. TWO-TONE SAWTOOTH SHARP CUTOUT TRANSITION */}
      <div
        className={`w-full grid grid-cols-1 lg:grid-cols-2 leading-none relative z-10 transition-colors ${
          isLight ? 'bg-[#F7F4EB]' : 'bg-[#08080A]'
        }`}
      >
        {/* Left Sawtooth Teeth */}
        <div className="w-full overflow-hidden leading-none">
          <svg
            viewBox="0 0 600 35"
            preserveAspectRatio="none"
            className={`w-full h-6 sm:h-9 block ${isLight ? 'fill-white' : 'fill-[#121216]'}`}
          >
            <polygon points="0,35 0,20 20,0 40,20 60,0 80,20 100,0 120,20 140,0 160,20 180,0 200,20 220,0 240,20 260,0 280,20 300,0 320,20 340,0 360,20 380,0 400,20 420,0 440,20 460,0 480,20 500,0 520,20 540,0 560,20 580,0 600,20 600,35" />
          </svg>
        </div>
        {/* Right Sawtooth Teeth */}
        <div className="w-full overflow-hidden leading-none hidden lg:block">
          <svg
            viewBox="0 0 600 35"
            preserveAspectRatio="none"
            className={`w-full h-6 sm:h-9 block ${isLight ? 'fill-[#FFD84D]' : 'fill-[#16161C]'}`}
          >
            <polygon points="0,35 0,20 20,0 40,20 60,0 80,20 100,0 120,20 140,0 160,20 180,0 200,20 220,0 240,20 260,0 280,20 300,0 320,20 340,0 360,20 380,0 400,20 420,0 440,20 460,0 480,20 500,0 520,20 540,0 560,20 580,0 600,20 600,35" />
          </svg>
        </div>
      </div>

      {/* 2. SPLIT HERO-FOOTER SECTION */}
      <div
        className={`w-full grid grid-cols-1 lg:grid-cols-2 relative ${
          isLight ? 'bg-white' : 'bg-[#121216]'
        }`}
      >
        {/* LEFT COLUMN: Clean Card with Chunky Typography */}
        <div
          className={`p-8 sm:p-14 lg:p-20 flex flex-col justify-between text-left z-10 ${
            isLight ? 'bg-white' : 'bg-[#121216]'
          }`}
        >
          <div>
            {/* Top Eyebrow Badge */}
            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold mb-6 border ${
                isLight
                  ? 'bg-[#8F9E1E]/15 border-[#8F9E1E]/30 text-[#6B7914]'
                  : 'bg-[#18181D] border-[#CCFF00]/30 text-[#CCFF00]'
              }`}
            >
              <Sparkle weight="bold" className="w-3.5 h-3.5" />
              <span>FLY.IO SPRITES · HACKSGIVING 2026</span>
            </div>

            {/* Chunky Bold Geometric Display Heading */}
            <h2
              className={`text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-[-0.04em] leading-[0.98] mb-10 font-sans uppercase ${
                isLight ? 'text-[#181615]' : 'text-white'
              }`}
            >
              WE'D LOVE TO <br />
              ARGUE WITH YOU!
            </h2>

            {/* Email Intake Section */}
            <div className="mb-8">
              <span
                className={`text-[11px] font-mono tracking-widest uppercase font-bold block mb-2 ${
                  isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
                }`}
              >
                SPRITE INTAKE DISPATCH
              </span>
              <button
                onClick={handleCopyEmail}
                className={`group flex items-center gap-3 text-xl sm:text-3xl font-extrabold font-mono transition-colors cursor-pointer text-left break-all ${
                  isLight
                    ? 'text-[#181615] hover:text-[#7A8718]'
                    : 'text-white hover:text-[#CCFF00]'
                }`}
                title="Click to copy dispatch address"
              >
                <span>COMMITTEE@QUIBBLE.FLY.DEV</span>
                <span
                  className={`p-2 rounded-xl transition-all text-sm flex-shrink-0 ${
                    isLight
                      ? 'bg-black/5 group-hover:bg-[#8F9E1E] group-hover:text-white'
                      : 'bg-white/10 group-hover:bg-[#CCFF00] group-hover:text-black'
                  }`}
                >
                  {copied ? (
                    <Check weight="bold" className="w-4 h-4 text-emerald-500 group-hover:text-inherit" />
                  ) : (
                    <Copy weight="bold" className="w-4 h-4" />
                  )}
                </span>
              </button>
              {copied && (
                <span
                  className={`text-xs font-mono font-bold mt-1 block ${
                    isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'
                  }`}
                >
                  Copied to clipboard! Send your 2-second chores here.
                </span>
              )}
            </div>

            {/* Channels & Follow Links */}
            <div>
              <span
                className={`text-[11px] font-mono tracking-widest uppercase font-bold block mb-3 ${
                  isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
                }`}
              >
                CHANNELS &amp; REPOSITORIES
              </span>
              <div
                className={`flex flex-wrap items-center gap-4 text-sm font-bold font-mono ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                <a
                  href="https://fly.io"
                  target="_blank"
                  rel="noreferrer"
                  className={`hover:underline underline-offset-4 flex items-center gap-1 transition-colors ${
                    isLight ? 'hover:text-[#7A8718]' : 'hover:text-[#CCFF00]'
                  }`}
                >
                  <span>Fly.io</span>
                  <ArrowUpRight weight="bold" className="w-3 h-3 opacity-60" />
                </a>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className={`hover:underline underline-offset-4 flex items-center gap-1 transition-colors ${
                    isLight ? 'hover:text-[#7A8718]' : 'hover:text-[#CCFF00]'
                  }`}
                >
                  <span>GitHub</span>
                  <ArrowUpRight weight="bold" className="w-3 h-3 opacity-60" />
                </a>
                <button
                  onClick={onScrollToDemo}
                  className={`hover:underline underline-offset-4 cursor-pointer ${
                    isLight ? 'hover:text-[#7A8718]' : 'hover:text-[#CCFF00]'
                  }`}
                >
                  AgentMail
                </button>
                <button
                  onClick={onOpenWorkspace ?? onScrollToDemo}
                  className={`hover:underline underline-offset-4 cursor-pointer ${
                    isLight ? 'hover:text-[#7A8718]' : 'hover:text-[#CCFF00]'
                  }`}
                >
                  Live Web Room
                </button>
                <span className="opacity-60 font-normal text-xs">
                  #weird-uncle-award
                </span>
              </div>
            </div>
          </div>

          <div
            className={`mt-12 pt-6 border-t text-xs font-mono ${
              isLight ? 'border-black/10 text-[#8E8A82]' : 'border-white/10 text-[#8E8E98]'
            }`}
          >
            Deliberations are hardware-isolated. Every response requires unanimous multi-Sprite consensus.
          </div>
        </div>

        {/* RIGHT COLUMN: Comic Action Burst Stage with Dynamic Mascot with Light Yellow Eyes */}
        <div
          className={`relative min-h-[460px] lg:min-h-[580px] overflow-hidden flex items-center justify-center p-6 border-t lg:border-t-0 lg:border-l ${
            isLight
              ? 'bg-[#FFD84D] border-black/10'
              : 'bg-[#16161C] border-white/10'
          }`}
        >
          {/* Dynamic Comic Sunburst / Action Speed Lines */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 600 600"
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id="sunburstGrad" cx="50%" cy="50%" r="65%">
                {isLight ? (
                  <>
                    <stop offset="0%" stopColor="#FFEAA0" />
                    <stop offset="60%" stopColor="#FFD84D" />
                    <stop offset="100%" stopColor="#F5B800" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#252532" />
                    <stop offset="55%" stopColor="#16161C" />
                    <stop offset="100%" stopColor="#0B0B0E" />
                  </>
                )}
              </radialGradient>
            </defs>
            <rect width="600" height="600" fill="url(#sunburstGrad)" />

            <g fill={isLight ? '#FFFFFF' : '#CCFF00'} opacity={isLight ? 0.22 : 0.07}>
              <polygon points="300,260 0,0 50,0" />
              <polygon points="300,260 140,0 200,0" />
              <polygon points="300,260 300,0 360,0" />
              <polygon points="300,260 460,0 520,0" />
              <polygon points="300,260 600,40 600,100" />
              <polygon points="300,260 600,180 600,240" />
              <polygon points="300,260 600,340 600,420" />
              <polygon points="300,260 600,520 540,600" />
              <polygon points="300,260 420,600 360,600" />
              <polygon points="300,260 240,600 160,600" />
              <polygon points="300,260 60,600 0,540" />
              <polygon points="300,260 0,420 0,340" />
              <polygon points="300,260 0,220 0,140" />
            </g>
          </svg>

          {/* UNIFIED HERO MASCOT WITH LIGHT YELLOW EYES */}
          <div className="relative w-full max-w-[440px] aspect-square flex items-center justify-center z-10">
            <svg
              ref={containerRef}
              viewBox="0 0 500 500"
              className="w-full h-full overflow-visible select-none drop-shadow-[0_24px_50px_rgba(0,0,0,0.4)]"
            >
              <defs>
                <linearGradient id="helmetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  {isLight ? (
                    <>
                      <stop offset="0%" stopColor="#A8B826" />
                      <stop offset="45%" stopColor="#8F9E1E" />
                      <stop offset="100%" stopColor="#6B7914" />
                    </>
                  ) : (
                    <>
                      <stop offset="0%" stopColor="#60A5FA" />
                      <stop offset="45%" stopColor="#3B82F6" />
                      <stop offset="100%" stopColor="#1D4ED8" />
                    </>
                  )}
                </linearGradient>

                <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="70%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#CBD5E1" />
                </linearGradient>

                <linearGradient id="rocketFlame" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#CCFF00" />
                  <stop offset="50%" stopColor="#FF9E0B" />
                  <stop offset="100%" stopColor="#EF4444" />
                </linearGradient>

                <filter id="yellowEyeGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* 1. SHADOW */}
              <ellipse cx="250" cy="455" rx="90" ry="14" fill="#000000" opacity="0.3" />

              {/* 2. ROCKET PROPULSION FLAME */}
              <g id="thruster-flame">
                <path
                  d="M 215 380 Q 250 455 285 380 Q 265 425 250 445 Q 235 425 215 380 Z"
                  fill="url(#rocketFlame)"
                />
                <path
                  d="M 230 380 Q 250 425 270 380 Q 260 405 250 415 Q 240 405 230 380 Z"
                  fill="#FFFBEB"
                />
              </g>

              {/* 3. WINGS / JETPACK FINS */}
              <g id="wings">
                <path
                  d="M 160 270 C 110 240 90 280 80 320 C 110 320 145 305 165 295 Z"
                  fill={isLight ? '#7A8718' : '#2563EB'}
                  stroke="#181615"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M 340 270 C 390 240 410 280 420 320 C 390 320 355 305 335 295 Z"
                  fill={isLight ? '#7A8718' : '#2563EB'}
                  stroke="#181615"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
              </g>

              {/* 4. CHASSIS / TORSO */}
              <g id="torso">
                <path
                  d="M 175 250 C 175 340 210 385 250 385 C 290 385 325 340 325 250 C 300 262 200 262 175 250 Z"
                  fill="url(#bodyGrad)"
                  stroke="#181615"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path
                  d="M 205 280 C 205 340 225 365 250 365 C 275 365 295 340 295 280 Z"
                  fill={isLight ? '#8F9E1E' : '#3B82F6'}
                  stroke="#181615"
                  strokeWidth="3"
                />
                <circle cx="250" cy="320" r="14" fill="#121216" stroke="#181615" strokeWidth="2.5" />
                <circle cx="250" cy="320" r="8" fill={isLight ? '#FFD84D' : '#CCFF00'} />
                <circle cx="248" cy="318" r="3" fill="#FFFFFF" />
                <path d="M 185 350 Q 250 365 315 350" stroke="#181615" strokeWidth="3" fill="none" />
              </g>

              {/* 5. ARMS & HANDS */}
              <g id="arms">
                <path
                  d="M 178 265 C 130 250 115 200 130 170 C 145 155 165 175 155 195 C 148 210 160 230 185 245 Z"
                  fill="url(#bodyGrad)"
                  stroke="#181615"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <circle cx="135" cy="175" r="18" fill={isLight ? '#8F9E1E' : '#3B82F6'} stroke="#181615" strokeWidth="3.5" />
                <circle cx="146" cy="165" r="7" fill={isLight ? '#8F9E1E' : '#3B82F6'} stroke="#181615" strokeWidth="3" />

                <path
                  d="M 322 265 C 370 260 385 290 380 325 C 370 345 345 340 345 320 C 345 305 335 290 315 280 Z"
                  fill="url(#bodyGrad)"
                  stroke="#181615"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <circle cx="370" cy="325" r="18" fill={isLight ? '#8F9E1E' : '#3B82F6'} stroke="#181615" strokeWidth="3.5" />

                <g transform="translate(370, 310) rotate(-25)">
                  <rect x="-4" y="-20" width="8" height="48" rx="3" fill="#F59E0B" stroke="#181615" strokeWidth="2.5" />
                  <rect x="-18" y="-30" width="36" height="16" rx="4" fill="#FFD84D" stroke="#181615" strokeWidth="3" />
                  <rect x="-6" y="-30" width="12" height="16" fill={isLight ? '#FF7A2F' : '#CCFF00'} stroke="#181615" strokeWidth="2" />
                </g>
              </g>

              {/* 6. HEAD & HELMET */}
              <g id="head">
                <g transform="translate(142, 185)">
                  <rect x="-14" y="-28" width="28" height="56" rx="12" fill={isLight ? '#6B7914' : '#1D4ED8'} stroke="#181615" strokeWidth="3.5" />
                  <circle cx="0" cy="0" r="10" fill={isLight ? '#FFD84D' : '#CCFF00'} stroke="#181615" strokeWidth="2" />
                </g>
                <g transform="translate(358, 185)">
                  <rect x="-14" y="-28" width="28" height="56" rx="12" fill={isLight ? '#6B7914' : '#1D4ED8'} stroke="#181615" strokeWidth="3.5" />
                  <circle cx="0" cy="0" r="10" fill={isLight ? '#FFD84D' : '#CCFF00'} stroke="#181615" strokeWidth="2" />
                </g>

                <path
                  d="M 240 90 L 250 45 L 260 90 Z"
                  fill={isLight ? '#8F9E1E' : '#3B82F6'}
                  stroke="#181615"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <circle cx="250" cy="42" r="10" fill={isLight ? '#FFD84D' : '#CCFF00'} stroke="#181615" strokeWidth="3" />

                <ellipse
                  cx="250"
                  cy="185"
                  rx="106"
                  ry="96"
                  fill="url(#helmetGrad)"
                  stroke="#181615"
                  strokeWidth="4.5"
                />

                <path
                  d="M 185 130 C 205 110 245 102 285 108"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.8"
                  fill="none"
                />

                <rect
                  x="172"
                  y="132"
                  width="156"
                  height="96"
                  rx="38"
                  fill="#0B0F19"
                  stroke="#181615"
                  strokeWidth="4"
                />

                <path
                  d="M 185 145 L 210 145 L 195 215 L 180 215 Z"
                  fill="#FFFFFF"
                  opacity="0.12"
                />

                {/* 7. EYES IN LIGHT YELLOW WITH MOUSE TRACKING */}
                <g transform="translate(212, 178)" filter="url(#yellowEyeGlow)">
                  <ellipse cx="0" cy="0" rx="18" ry="24" fill="#FEF08A" stroke="#FDE047" strokeWidth="2" />
                  <motion.g style={{ x: pupilX, y: pupilY }}>
                    <ellipse cx="0" cy="2" rx="11" ry="16" fill="#181615" />
                    <ellipse cx="0" cy="5" rx="7" ry="9" fill="#FACC15" />
                    <circle cx="4" cy="-5" r="5" fill="#FFFFFF" />
                    <circle cx="-4" cy="7" r="2.5" fill="#FFFBEB" />
                  </motion.g>
                </g>

                <g transform="translate(288, 178)" filter="url(#yellowEyeGlow)">
                  <ellipse cx="0" cy="0" rx="18" ry="24" fill="#FEF08A" stroke="#FDE047" strokeWidth="2" />
                  <motion.g style={{ x: pupilX, y: pupilY }}>
                    <ellipse cx="0" cy="2" rx="11" ry="16" fill="#181615" />
                    <ellipse cx="0" cy="5" rx="7" ry="9" fill="#FACC15" />
                    <circle cx="4" cy="-5" r="5" fill="#FFFFFF" />
                    <circle cx="-4" cy="7" r="2.5" fill="#FFFBEB" />
                  </motion.g>
                </g>

                <path
                  d="M 240 208 Q 250 219 260 208"
                  stroke="#FEF08A"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />

                <ellipse cx="188" cy="195" rx="8" ry="4" fill="#F43F5E" opacity="0.65" />
                <ellipse cx="312" cy="195" rx="8" ry="4" fill="#F43F5E" opacity="0.65" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* 3. METADATA & COPYRIGHT DIVIDER BAR */}
      <div
        className={`w-full py-5 px-6 sm:px-12 flex flex-col sm:flex-row items-center justify-between text-xs font-mono gap-3 border-t ${
          isLight ? 'bg-white border-black/10 text-[#5E5A54]' : 'bg-[#08080A] border-white/10 text-[#8E8E98]'
        }`}
      >
        <div>
          &copy; Quibble Committee 2026 · Built on Fly.io Sprites
        </div>
        <div className="flex items-center gap-4">
          <span className={`font-semibold ${isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'}`}>
            Hacksgiving "Weird Uncle Award" Entry
          </span>
          <span>·</span>
          <span
            className={`cursor-pointer transition-colors ${
              isLight ? 'hover:text-[#181615]' : 'hover:text-white'
            }`}
          >
            Terms &amp; Restitution
          </span>
        </div>
      </div>

      {/* 4. MASSIVE CLEAN DISPLAY WORDMARK */}
      <div
        className={`w-full select-none py-8 sm:py-14 px-4 text-center border-t transition-colors ${
          isLight ? 'bg-white border-black/10' : 'bg-[#08080A] border-white/10'
        }`}
      >
        <h1
          className={`text-[12vw] font-black tracking-[-0.04em] uppercase text-center block leading-none transition-colors duration-500 ${
            isLight
              ? 'text-[#181615] hover:text-[#7A8718]'
              : 'text-white/95 hover:text-[#CCFF00]'
          }`}
        >
          QUIBBLE
        </h1>
      </div>
    </footer>
  );
};
