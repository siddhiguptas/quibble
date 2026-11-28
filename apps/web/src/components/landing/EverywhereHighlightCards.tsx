import React from 'react';
import { Mascot } from '../mascots/Mascot';
import { useTheme } from '../../context/ThemeContext';
import { Sparkle, Check, TerminalWindow } from '@phosphor-icons/react';

export const EverywhereHighlightCards: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Eyebrow & Headline */}
      <div className="text-left mb-10">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-2 ${
            isLight
              ? 'bg-[#8F9E1E]/15 border border-[#8F9E1E]/30 text-[#6B7914]'
              : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
          }`}
        >
          <Sparkle weight="bold" className="w-3.5 h-3.5" />
          <span>Everywhere you ask</span>
        </div>
        <h2
          className={`text-3xl sm:text-5xl font-extrabold tracking-tight ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          On your Sprite and in your inbox
        </h2>
      </div>

      {/* 2 Side-by-Side Vibrant Cards (Zero Overlapping, Clean Structure) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left items-stretch">
        {/* Left Card: Live on Fly.io Sprites (Cheeky Monkey Olive in Light, Cosmic Blue in Dark) */}
        <div
          className={`rounded-[32px] p-7 sm:p-9 overflow-hidden flex flex-col justify-between shadow-xl transition-all ${
            isLight
              ? 'bg-gradient-to-b from-[#6A7815] to-[#4F5910] text-white border border-[#7A8718]'
              : 'bg-gradient-to-b from-[#0A1832] to-[#060F20] border border-blue-500/30 text-white'
          }`}
        >
          <div>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-3">
              Live on Fly.io Sprites
            </h3>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-6 font-medium">
              Open the hosted committee room in your browser or curl your Sprite endpoint directly.
            </p>

            {/* Pill chips */}
            <div className="flex flex-wrap gap-2 text-[11px] font-mono font-semibold mb-6">
              <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/20 text-white">
                Firecracker VM
              </span>
              <span
                className={`px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/20 font-bold ${
                  isLight ? 'text-[#FEF08A]' : 'text-[#CCFF00]'
                }`}
              >
                Zero Secrets
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/20 text-white">
                Free Tier
              </span>
            </div>
          </div>

          {/* Clean Terminal Window Container */}
          <div className="mt-4 w-full bg-[#0D0D11] rounded-2xl border border-white/15 shadow-2xl p-4 sm:p-5 relative overflow-hidden">
            {/* Terminal Header Bar */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-amber-950/60 border border-amber-500/30 flex items-center justify-center overflow-hidden">
                  <Mascot variant="clause" size={26} trackMouse={false} />
                </div>
                <div>
                  <div className="text-[11px] font-mono font-bold text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#CCFF00] animate-pulse" />
                    <span>clause-sprite</span>
                  </div>
                  <div className="text-[9px] font-mono text-[#8E8E98]">curl -s https://quibble.fly.dev</div>
                </div>
              </div>

              {/* Mac-style Window Controls */}
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
              </div>
            </div>

            {/* Code Output Block */}
            <div className="space-y-1.5 font-mono text-xs leading-relaxed">
              <div className="flex items-center gap-2 text-[#CCFF00] font-bold">
                <TerminalWindow weight="bold" className="w-3.5 h-3.5 flex-shrink-0" />
                <span>$ quibble debate --verbose</span>
              </div>
              <div className="text-[#8E8E98] pl-5 text-[11px]">&gt; waking 7 hardware microVMs in ~12ms...</div>
              <div className="text-[#60A5FA] pl-5 font-bold text-[11px]">&gt; consensus reached: 4-3 split</div>
              <div className="text-white/90 pl-5 text-[11px]">&gt; output: display: grid; place-items: center;</div>
            </div>
          </div>
        </div>

        {/* Right Card: Email or chat to start a fight */}
        <div
          className={`rounded-[32px] p-7 sm:p-9 overflow-hidden flex flex-col justify-between shadow-xl transition-all ${
            isLight
              ? 'bg-gradient-to-b from-[#4A329A] to-[#342270] text-white border border-purple-800'
              : 'bg-gradient-to-b from-[#140A28] to-[#090514] border border-purple-500/30 text-white'
          }`}
        >
          <div>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-3">
              Email or chat to start a fight
            </h3>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-6 font-medium">
              Forward any tiny chore via AgentMail, Slack, or the web room. Eight connectors wake up immediately.
            </p>
          </div>

          {/* Clean Relay Dispatch Stage */}
          <div className="my-2 bg-black/20 rounded-2xl border border-white/10 p-5 flex flex-col items-center justify-center relative shadow-inner">
            <div className="w-24 h-24 flex items-center justify-center relative">
              <Mascot variant="relay" size={90} trackMouse={true} />
            </div>

            <div
              className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold shadow-md ${
                isLight ? 'bg-[#FFD84D] text-[#181615]' : 'bg-[#CCFF00] text-black'
              }`}
            >
              <Check weight="bold" className="w-3.5 h-3.5" />
              <span>Verified 8-Hop Receipt</span>
            </div>
          </div>

          {/* Bottom Notification Pill */}
          <div
            className={`rounded-2xl p-3.5 shadow-lg flex items-center gap-3 mt-4 border transition-colors ${
              isLight
                ? 'bg-[#FDFBF7] text-[#181615] border-black/10'
                : 'bg-[#121216] text-white border-white/10'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border ${
                isLight ? 'bg-[#EFECE1] border-black/10' : 'bg-[#18181D] border-white/10'
              }`}
            >
              <Mascot variant="quibble" size={26} trackMouse={false} />
            </div>
            <div className="text-left text-xs leading-tight">
              <div className="font-bold">quibble</div>
              <p
                className={`text-[11px] font-mono mt-0.5 ${
                  isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
                }`}
              >
                Committee reached a 4-3 split on "buy milk". Ready for your apology.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Legend Bar with 4 Colored Dots */}
      <div className="mt-8 flex justify-center">
        <div
          className={`py-3.5 px-6 rounded-full border shadow-xs inline-flex flex-wrap items-center justify-center gap-5 sm:gap-8 text-xs font-mono font-medium transition-colors ${
            isLight
              ? 'bg-white border-black/10 text-[#5E5A54]'
              : 'bg-[#121216] border-white/10 text-[#8E8E98]'
          }`}
        >
          <span className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isLight ? 'bg-[#7A8718]' : 'bg-[#3B82F6]'}`} />
            <span>Zero keys on disk</span>
          </span>
          <span className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isLight ? 'bg-emerald-500' : 'bg-[#CCFF00]'}`} />
            <span>8 verified connectors</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            <span>Reduced motion respected</span>
          </span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
            <span>Built for Hacksgiving 2026</span>
          </span>
        </div>
      </div>
    </section>
  );
};
