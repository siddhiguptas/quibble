import React from 'react';
import { motion } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import { ArrowUpRight, ShieldCheck } from '@phosphor-icons/react';

interface TangerineBannerAndFooterProps {
  onScrollToDemo?: () => void;
  onScrollToCommittee?: () => void;
}

export const TangerineBannerAndFooter: React.FC<TangerineBannerAndFooterProps> = ({
  onScrollToDemo,
  onScrollToCommittee,
}) => {
  return (
    <div className="w-full relative mt-16">
      {/* FULL-WIDTH TANGERINE GRAPH-PAPER BANNER */}
      <div
        className="w-full bg-[#FF5630] py-16 sm:py-24 px-4 sm:px-6 relative overflow-hidden"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(24, 22, 21, 0.16) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(24, 22, 21, 0.16) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
      >
        {/* Centered Row with 3 Playful Stickers */}
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-center md:justify-between gap-8 relative z-10">
          {/* Left: Tilted Emerald Green Sticker Badge */}
          <motion.div
            whileHover={{ scale: 1.06, rotate: -8 }}
            className="-rotate-6 bg-[#2AD17E] border-2 border-[#181615] rounded-xl px-4 py-2.5 shadow-[3px_3px_0px_#181615] select-none text-left cursor-default"
          >
            <div className="text-[10px] font-mono font-bold tracking-wider uppercase text-black/70">
              RULE ONE
            </div>
            <div className="text-base sm:text-lg font-extrabold text-[#181615] leading-tight">
              Never be simple.
            </div>
          </motion.div>

          {/* Center: Giant Tactile Butter-Yellow CTA Pill */}
          <motion.button
            onClick={onScrollToDemo}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.98, y: 4 }}
            className="group bg-[#FFD84D] border-[3px] border-[#181615] rounded-full px-8 sm:px-12 py-5 text-xl sm:text-2xl font-extrabold text-[#181615] shadow-[0_6px_0px_#181615] active:translate-y-1 active:shadow-[0_2px_0px_#181615] transition-all cursor-pointer select-none flex items-center gap-3"
          >
            <span>Ask quibble to buy milk</span>
            <ArrowUpRight
              weight="bold"
              className="w-6 h-6 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1"
            />
          </motion.button>

          {/* Right: Cobalt-Blue 16-Point Starburst Sticker */}
          <motion.div
            whileHover={{ scale: 1.08, rotate: 12 }}
            className="rotate-8 relative w-28 h-28 flex items-center justify-center select-none cursor-default"
          >
            <svg
              viewBox="0 0 100 100"
              className="w-full h-full filter drop-shadow-[0_4px_0_#181615]"
            >
              {/* 16-point starburst polygon */}
              <polygon
                points="
                  50,0 62,15 79,8 82,27 98,32 89,49 100,62 85,73
                  83,92 65,88 50,100 35,88 17,92 15,73 0,62 11,49
                  2,32 18,27 21,8 38,15
                "
                fill="#2563EB"
                stroke="#181615"
                strokeWidth="2.5"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2 text-white font-mono text-[11px] font-bold leading-tight">
              <span>7 Sprites</span>
              <span>argue!</span>
            </div>
          </motion.div>
        </div>

        {/* Custom Seamless Scalloped Wavy Border at Bottom */}
        <div className="absolute -bottom-1 left-0 right-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
          <svg
            viewBox="0 0 1200 40"
            preserveAspectRatio="none"
            className="w-full h-8 sm:h-10 text-[#F7F3EB] fill-current"
          >
            <path d="M0,0 C150,35 350,-15 500,20 C650,45 850,-5 1000,22 C1100,35 1150,10 1200,25 L1200,40 L0,40 Z" />
          </svg>
        </div>
      </div>

      {/* CREAM FOOTER CARD */}
      <div className="bg-[#F7F3EB] pt-10 pb-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto text-left">
        <div className="bg-[#FDFBF7] rounded-[36px] p-8 sm:p-12 lg:p-14 border border-black/10 shadow-[0_12px_40px_rgba(24,22,21,0.04)]">
          {/* Top Row: Description + 3 Link Columns */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-12 border-b border-black/10">
            {/* Description (Left 6 cols) */}
            <div className="md:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pastel-mint/60 border border-emerald-600/20 text-xs font-mono font-semibold text-emerald-900">
                <ShieldCheck weight="bold" className="w-3.5 h-3.5 text-emerald-700" />
                <span>Fly.io Hacksgiving Entry · Weird Uncle Award</span>
              </div>
              <p className="text-base sm:text-lg text-ink font-medium leading-relaxed max-w-md">
                An overthinking committee of isolated personal agents that refuses to do anything simply.
                Built on Fly.io Sprites &amp; Connectors for Hacksgiving 2026.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <span className="text-xs font-mono text-ink-muted">Free tier verified</span>
                <span className="text-ink-muted">·</span>
                <span className="text-xs font-mono text-ink-muted">Firecracker microVMs</span>
                <span className="text-ink-muted">·</span>
                <span className="text-xs font-mono text-ink-muted">Zero keys on disk</span>
              </div>
            </div>

            {/* 3 Link Columns (Right 6 cols) */}
            <div className="md:col-span-6 grid grid-cols-3 gap-6 text-xs font-mono">
              <div>
                <div className="font-bold text-ink uppercase tracking-wider text-[11px] mb-3">
                  Committee
                </div>
                <ul className="space-y-2 text-ink-muted">
                  <li><button onClick={onScrollToCommittee} className="hover:text-ink cursor-pointer">quibble (Chair)</button></li>
                  <li><button onClick={onScrollToCommittee} className="hover:text-ink cursor-pointer">clause (Legal)</button></li>
                  <li><button onClick={onScrollToCommittee} className="hover:text-ink cursor-pointer">slouch (Intern)</button></li>
                  <li><button onClick={onScrollToCommittee} className="hover:text-ink cursor-pointer">dread (Thinker)</button></li>
                  <li><button onClick={onScrollToCommittee} className="hover:text-ink cursor-pointer">relay (Courier)</button></li>
                </ul>
              </div>

              <div>
                <div className="font-bold text-ink uppercase tracking-wider text-[11px] mb-3">
                  Fly.io Stack
                </div>
                <ul className="space-y-2 text-ink-muted">
                  <li><a href="https://fly.io" target="_blank" rel="noreferrer" className="hover:text-ink">Fly Sprites</a></li>
                  <li><a href="https://fly.io" target="_blank" rel="noreferrer" className="hover:text-ink">Connectors</a></li>
                  <li><a href="https://fly.io" target="_blank" rel="noreferrer" className="hover:text-ink">Firecracker</a></li>
                  <li><a href="https://fly.io" target="_blank" rel="noreferrer" className="hover:text-ink">Checkpoints</a></li>
                  <li><a href="https://fly.io" target="_blank" rel="noreferrer" className="hover:text-ink">AgentMail</a></li>
                </ul>
              </div>

              <div>
                <div className="font-bold text-ink uppercase tracking-wider text-[11px] mb-3">
                  Hacksgiving
                </div>
                <ul className="space-y-2 text-ink-muted">
                  <li><span className="text-brand-cobalt font-bold">Weird Uncle</span></li>
                  <li><span className="text-ink">$1,000 Prize</span></li>
                  <li><a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-ink flex items-center gap-1">GitHub</a></li>
                  <li><span className="text-ink-muted">2026 Edition</span></li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Row: Signature Wordmark + Interactive Mascot */}
          <div className="pt-10 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4 select-none">
              <span className="text-6xl sm:text-8xl font-extrabold tracking-[-0.05em] text-[#181615]">
                quibble
              </span>
              <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                <Mascot variant="quibble" size={76} trackMouse={true} />
              </div>
            </div>

            <div className="text-right text-xs font-mono text-ink-muted">
              <div>Designed with unrepentant complexity for Fly.io Hacksgiving.</div>
              <div className="text-[11px] text-ink-muted/70 mt-1">
                Zero emojis · Phosphor duotone icons · Bricolage Grotesque · Instrument Serif
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
