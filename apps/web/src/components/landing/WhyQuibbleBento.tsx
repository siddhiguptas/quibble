import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import { useTheme } from '../../context/ThemeContext';
import { Sparkle } from '@phosphor-icons/react';

interface WhyQuibbleBentoProps {
  onTriggerHostage?: () => void;
}

export const WhyQuibbleBento: React.FC<WhyQuibbleBentoProps> = ({ onTriggerHostage }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [ransomRead, setRansomRead] = useState(false);
  const [apologySent, setApologySent] = useState(false);

  return (
    <section id="why-quibble" className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* 3-Column, 2-Row Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {/* ROW 1, COL 1: Open Canvas */}
        <div className="p-4 sm:p-6 flex flex-col justify-start text-left select-none">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-4 self-start ${
              isLight
                ? 'bg-[#8F9E1E]/15 border border-[#8F9E1E]/30 text-[#6B7914]'
                : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
            }`}
          >
            <Sparkle weight="bold" className="w-3.5 h-3.5" />
            <span>Over-engineered by design</span>
          </div>
          <h2
            className={`text-5xl sm:text-7xl font-extrabold tracking-[-0.04em] leading-[0.92] ${
              isLight ? 'text-[#181615]' : 'text-white'
            }`}
          >
            Why<br />
            quibble
          </h2>
          <p
            className={`text-sm font-mono mt-6 max-w-xs leading-relaxed ${
              isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
            }`}
          >
            Because a 2-second answer should never be granted without parliamentary debate,
            indemnity notarization, and verified multi-VM consensus.
          </p>
        </div>

        {/* ROW 1, COL 2: Sprite Escalation */}
        <div
          className={`rounded-[28px] p-6 overflow-hidden flex flex-col justify-between text-left shadow-lg transition-all ${
            isLight
              ? 'bg-gradient-to-b from-[#D5F8E3] to-[#A6ECC5] border border-emerald-600/20 text-[#181615]'
              : 'bg-gradient-to-b from-[#0A1A12] to-[#0A120E] border border-emerald-500/25 text-white'
          }`}
        >
          <div className="mb-4">
            <span
              className={`text-[11px] font-mono uppercase tracking-wider font-bold block mb-1 ${
                isLight ? 'text-emerald-900' : 'text-emerald-400'
              }`}
            >
              Sprite Escalation
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
              Trivial in, drama out
            </h3>
          </div>

          {/* Elevated Chat-List Card */}
          <div
            className={`rounded-2xl p-4 shadow-inner space-y-2.5 ${
              isLight
                ? 'bg-[#FDFBF7] border border-black/5 text-[#181615]'
                : 'bg-[#101914] border border-emerald-500/20 text-white'
            }`}
          >
            <div
              className={`flex items-center justify-between p-2.5 rounded-xl border ${
                isLight ? 'bg-white border-black/5' : 'bg-[#14221A] border-emerald-500/15'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border border-black/10">
                  <Mascot variant="quibble" size={28} trackMouse={false} />
                </div>
                <div>
                  <div className="text-xs font-bold leading-none">Buy milk</div>
                  <div className="text-[10px] font-mono opacity-60 mt-1">47 committee replies</div>
                </div>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            <div
              className={`flex items-center justify-between p-2.5 rounded-xl border ${
                isLight ? 'bg-white border-black/5' : 'bg-[#14221A] border-emerald-500/15'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border border-black/10">
                  <Mascot variant="clause" size={28} trackMouse={false} />
                </div>
                <div>
                  <div className="text-xs font-bold leading-none">Center div</div>
                  <div className="text-[10px] font-mono opacity-60 mt-1">3 sub-committees formed</div>
                </div>
              </div>
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            </div>

            <div
              className={`flex items-center justify-between p-2.5 rounded-xl border ${
                isLight ? 'bg-white border-black/5' : 'bg-[#14221A] border-emerald-500/15'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full flex items-center justify-center overflow-hidden border border-black/10">
                  <Mascot variant="slouch" size={28} trackMouse={false} />
                </div>
                <div>
                  <div className="text-xs font-bold leading-none">Set timer</div>
                  <div className="text-[10px] font-mono opacity-60 mt-1">Vetoed by clause</div>
                </div>
              </div>
              <span className="w-2 h-2 rounded-full bg-red-400" />
            </div>
          </div>
        </div>

        {/* ROW 1, COL 3: Rube Goldberg Chain */}
        <div
          className={`rounded-[28px] p-6 flex flex-col justify-between text-left shadow-lg relative overflow-hidden transition-all ${
            isLight
              ? 'bg-gradient-to-b from-[#EBF2CB] to-[#F5F8E4] border border-[#8F9E1E]/25 text-[#181615]'
              : 'bg-gradient-to-b from-[#0A1424] to-[#0A0D18] border border-blue-500/25 text-white'
          }`}
        >
          <div>
            <span
              className={`text-[11px] font-mono uppercase tracking-wider font-bold block mb-1 ${
                isLight ? 'text-[#6B7914]' : 'text-blue-400'
              }`}
            >
              Rube Goldberg Chain
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
              8 hops, zero shortcuts
            </h3>
          </div>

          {/* Centered Dashed-Border Orbital Ellipse */}
          <div className="my-6 relative flex items-center justify-center">
            <div
              className={`w-44 h-44 rounded-full border-2 border-dashed flex items-center justify-center relative ${
                isLight ? 'border-[#8F9E1E]/40' : 'border-blue-500/30'
              }`}
            >
              <motion.div
                className="absolute inset-0"
                animate={{ rotate: 360 }}
                transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
              >
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-9 h-9">
                  <Mascot variant="relay" size={36} trackMouse={false} />
                </div>
                <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-9 h-9">
                  <Mascot variant="quibble" size={36} trackMouse={false} />
                </div>
              </motion.div>

              <div
                className={`rounded-full px-4 py-2 border shadow-lg text-xs font-mono font-bold flex items-center gap-1.5 z-10 ${
                  isLight
                    ? 'bg-white text-[#181615] border-2 border-[#181615]'
                    : 'bg-[#121826] text-white border border-blue-400/40'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full animate-ping ${
                    isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
                  }`}
                />
                <span>8 apps · 1 line</span>
              </div>
            </div>
          </div>

          <div
            className={`text-[11px] font-mono text-center ${
              isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
            }`}
          >
            AgentMail &gt; Ollama &gt; Pinecone &gt; Exa &gt; GitHub &gt; Box &gt; Slack
          </div>
        </div>

        {/* ROW 2, COL 1: Sprite Checkpoint (Hostage) */}
        <div
          className={`rounded-[28px] p-6 flex flex-col justify-between text-left shadow-lg transition-all ${
            isLight
              ? 'bg-gradient-to-b from-[#FDE2EB] to-[#FCEBF1] border border-rose-300 text-[#181615]'
              : 'bg-gradient-to-b from-[#1C0A12] to-[#12070D] border border-red-500/25 text-white'
          }`}
        >
          <div>
            <span
              className={`text-[11px] font-mono uppercase tracking-wider font-bold block mb-1 ${
                isLight ? 'text-rose-900' : 'text-red-400'
              }`}
            >
              Sprite Checkpoint
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
              Offended? Answer locked.
            </h3>
          </div>

          {/* Inner Hostage Card */}
          <div
            className={`my-4 rounded-2xl p-4 shadow-inner text-left border ${
              isLight
                ? 'bg-white border-black/10 text-[#181615]'
                : 'bg-[#180F14] border border-red-500/20 text-white'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono font-bold">Sprite Checkpoint #04</span>
              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-300 text-[9px] font-mono font-bold uppercase">
                Hostage
              </span>
            </div>

            <div className="text-[11px] font-mono opacity-70 mb-3">
              Subject: <span className="font-semibold opacity-100">Re: Your impatient tone</span>
            </div>

            <div
              className={`rounded-xl p-3 flex items-center justify-center min-h-[90px] border mb-3 relative overflow-hidden ${
                isLight
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-[#22121A] border-red-900/40'
              }`}
            >
              <Mascot variant="dread" size={68} trackMouse={true} />
              {ransomRead && (
                <div
                  className={`absolute inset-0 p-2 text-[10px] font-mono flex flex-col justify-center text-center ${
                    isLight ? 'bg-white/95 text-[#181615]' : 'bg-[#160A10]/95 text-white'
                  }`}
                >
                  <span className="font-bold text-red-500 mb-0.5">Ransom Demand:</span>
                  <span>"Compliment Quibble's gavel to release."</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono font-bold">
              <button
                onClick={() => {
                  setApologySent(true);
                  onTriggerHostage?.();
                }}
                className={`py-2 px-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  apologySent
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : isLight
                      ? 'bg-[#181615] text-white border-[#181615] hover:bg-neutral-800'
                      : 'bg-[#CCFF00] text-black border-[#CCFF00] hover:bg-[#B8E600]'
                }`}
              >
                {apologySent ? 'Apologized' : 'Apologize nicely'}
              </button>

              <button
                onClick={() => setRansomRead(!ransomRead)}
                className={`py-2 px-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white border-black/20 text-[#181615] hover:bg-neutral-100'
                    : 'bg-[#25161E] border-white/10 text-white hover:bg-[#2F1D27]'
                }`}
              >
                {ransomRead ? 'Hide ransom' : 'Read ransom'}
              </button>
            </div>
          </div>

          <div className="text-[10px] font-mono opacity-60">
            Impatience triggers automated VM checkpoint freeze.
          </div>
        </div>

        {/* ROW 2, COL 2: Over-engineers Everything */}
        <div
          className={`rounded-[28px] p-6 relative overflow-hidden flex flex-col justify-between text-left shadow-lg transition-all min-h-[320px] ${
            isLight
              ? 'bg-gradient-to-b from-[#FFEAA0] to-[#FFE074] border border-amber-500/20 text-[#181615]'
              : 'bg-gradient-to-b from-[#1C1508] to-[#120E05] border border-amber-500/25 text-white'
          }`}
        >
          <div>
            <span
              className={`text-[11px] font-mono uppercase tracking-wider font-bold block mb-1 ${
                isLight ? 'text-amber-950' : 'text-amber-400'
              }`}
            >
              Extreme Overkill
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight mb-4">
              Over-engineers everything
            </h3>

            <ul className="space-y-3 text-xs font-mono font-medium max-w-[210px] sm:max-w-[240px]">
              <li className="flex items-start gap-2">
                <span
                  className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
                    isLight ? 'bg-[#FF7A2F]' : 'bg-[#CCFF00]'
                  }`}
                />
                <span>Spins up isolated Sprites to debate obvious facts</span>
              </li>
              <li className="flex items-start gap-2">
                <span
                  className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
                    isLight ? 'bg-[#FF7A2F]' : 'bg-[#CCFF00]'
                  }`}
                />
                <span>Notarizes grocery lists in Box and opens GitHub issues</span>
              </li>
              <li className="flex items-start gap-2">
                <span
                  className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
                    isLight ? 'bg-[#FF7A2F]' : 'bg-[#CCFF00]'
                  }`}
                />
                <span>Tracks an honest Absurdity Ratio on every run</span>
              </li>
            </ul>
          </div>

          <div className="absolute -bottom-8 -right-6 pointer-events-auto">
            <Mascot variant="clause" size={145} trackMouse={true} />
          </div>

          <div
            className={`text-[10px] font-mono font-semibold z-10 ${
              isLight ? 'text-amber-950' : 'text-amber-400'
            }`}
          >
            Docket #2026-UNRESTRICTED
          </div>
        </div>

        {/* ROW 2, COL 3: MicroVM Swarm */}
        <div
          className={`rounded-[28px] text-white p-6 flex flex-col justify-between text-left shadow-lg transition-all ${
            isLight
              ? 'bg-[#4E239B] border border-black/10'
              : 'bg-gradient-to-b from-[#180A26] to-[#0E0618] border border-purple-500/25'
          }`}
        >
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-purple-300 block mb-1">
              Linux MicroVM Swarm
            </span>
            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              One task, seven Sprites
            </h3>
          </div>

          <div
            className={`my-4 rounded-2xl p-6 text-center border shadow-inner flex flex-col items-center justify-center ${
              isLight
                ? 'bg-white text-[#181615] border-black/10'
                : 'bg-[#1E0F30] text-white border-purple-500/25'
            }`}
          >
            <div className="w-16 h-16 mb-3 flex items-center justify-center">
              <Mascot variant="quibble" size={64} trackMouse={true} />
            </div>
            <p className="text-xs sm:text-sm font-medium leading-relaxed">
              "You asked for one reminder. Seven hardware-isolated Linux machines woke up in 12ms to argue about it."
            </p>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-purple-200">
            <span>Cold-boot latency: 12ms</span>
            <span className="text-[#CCFF00] font-bold">100% Isolated</span>
          </div>
        </div>
      </div>
    </section>
  );
};
