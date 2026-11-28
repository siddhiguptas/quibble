import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import type { MascotVariant } from '../mascots/types';
import { useTheme } from '../../context/ThemeContext';
import {
  CaretLeft,
  CaretRight,
  EnvelopeSimple,
  MagnifyingGlass,
  LockKey,
  CheckCircle,
} from '@phosphor-icons/react';

interface MilestoneData {
  time: string;
  eyebrow: string;
  headline: string;
  caption: string;
  mascot: MascotVariant;
  artifactTitle: string;
  artifactSubtitle: string;
  renderArtifact: (isLight: boolean) => React.ReactNode;
}

const MILESTONES: MilestoneData[] = [
  {
    time: '09:00 AM',
    eyebrow: 'Step 1 · 09:00 AM',
    headline: 'A two-second request arrives.',
    caption: 'You email "Remind me to buy milk." Quibble declares a constitutional emergency and spawns 6 sub-Sprites.',
    mascot: 'quibble',
    artifactTitle: 'AgentMail Incoming Dispatch',
    artifactSubtitle: 'Thread #8812 · 7 MicroVMs Initiating',
    renderArtifact: (isLight) => (
      <div className="space-y-3 font-mono text-left">
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
            isLight ? 'bg-[#F7F4EB] border-black/10' : 'bg-[#17171C] border-white/10'
          }`}
        >
          <div className="flex items-center gap-2">
            <EnvelopeSimple
              weight="bold"
              className={`w-4 h-4 ${isLight ? 'text-[#8F9E1E]' : 'text-[#3B82F6]'}`}
            />
            <span className={`font-bold ${isLight ? 'text-[#181615]' : 'text-white'}`}>
              From: user@human.org
            </span>
          </div>
          <span className={`text-[10px] ${isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'}`}>
            09:00:12 EST
          </span>
        </div>
        <div
          className={`p-3 rounded-xl border text-xs ${
            isLight ? 'bg-white border-black/10' : 'bg-[#111115] border-white/10'
          }`}
        >
          <span
            className={`block text-[10px] uppercase font-bold mb-1 ${
              isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
            }`}
          >
            Payload:
          </span>
          <p className={`font-semibold ${isLight ? 'text-[#181615]' : 'text-white'}`}>
            "Remind me to buy oat milk at 5:00 PM."
          </p>
        </div>
        <div
          className={`p-2.5 rounded-xl text-[11px] space-y-1 border ${
            isLight ? 'bg-[#181615] text-[#F7F4EB] border-black' : 'bg-[#08080A] text-white border-white/10'
          }`}
        >
          <div className={`font-bold ${isLight ? 'text-[#CCFF00]' : 'text-[#CCFF00]'}`}>
            [SPRITE_SPAWN] chair_01: booting 7 instances...
          </div>
          <div className={isLight ? 'text-neutral-400' : 'text-[#8E8E98]'}>
            [VM_INIT] clause_99, slouch_42, dread_07 online in 11.4ms
          </div>
        </div>
      </div>
    ),
  },
  {
    time: '09:12 AM',
    eyebrow: 'Step 2 · 09:12 AM',
    headline: 'The committee deadlocks over dairy.',
    caption: 'Clause searches Pinecone for past grocery failures while Slouch votes to ignore you completely.',
    mascot: 'clause',
    artifactTitle: 'Pinecone Vector Precedent Audit',
    artifactSubtitle: 'Index: dairy_liability_precedents · 1,536 dims',
    renderArtifact: (isLight) => (
      <div className="space-y-2.5 font-mono text-left text-xs">
        <div
          className={`p-3 rounded-xl border flex items-center justify-between ${
            isLight
              ? 'bg-[#FFF1EB] border-[#FF7A2F]/30'
              : 'bg-[#241A0B] border-amber-500/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <MagnifyingGlass weight="bold" className="w-4 h-4 text-amber-500" />
            <span className={`font-bold ${isLight ? 'text-[#181615]' : 'text-white'}`}>
              Query: "oat milk lactose tort 2024"
            </span>
          </div>
          <span
            className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
              isLight
                ? 'bg-white border-[#FF7A2F]/20 text-[#FF7A2F]'
                : 'bg-[#140D05] border-amber-500/30 text-amber-400'
            }`}
          >
            SIM: 0.942
          </span>
        </div>
        <div
          className={`p-3 rounded-xl border text-[11px] leading-relaxed ${
            isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#111115] border-white/10 text-white'
          }`}
        >
          <span className="font-bold text-[#FF7A2F]">Clause Memo (Legal Sprite):</span> "Oat derivatives present zero casein risk, but store stock volatility violates ISO 22000. Recommend postponing until Q3."
        </div>
        <div
          className={`p-2 rounded-xl border text-[10px] flex items-center justify-between font-bold ${
            isLight
              ? 'bg-[#EAF8F1] border-[#18B87A]/30 text-emerald-800'
              : 'bg-[#0E1E16] border-emerald-500/30 text-emerald-300'
          }`}
        >
          <span>Slouch vote: Table indefinitely</span>
          <span className="text-red-500">Motion failed (3-2)</span>
        </div>
      </div>
    ),
  },
  {
    time: '09:27 AM',
    eyebrow: 'Step 3 · 09:27 AM',
    headline: 'You ask them to hurry up. Bad move.',
    caption: 'Dread takes offense, locks the reminder inside a Sprite Checkpoint, and demands a formal apology.',
    mascot: 'dread',
    artifactTitle: 'Sprite Checkpoint #04 Freeze Notice',
    artifactSubtitle: 'Violation: Impatience Tort (Section 9.4)',
    renderArtifact: (isLight) => (
      <div className="space-y-3 font-mono text-left text-xs">
        <div
          className={`p-3 rounded-xl border flex items-center justify-between ${
            isLight
              ? 'bg-red-50 border-red-200'
              : 'bg-red-950/40 border-red-500/40'
          }`}
        >
          <div className="flex items-center gap-2">
            <LockKey weight="bold" className="w-4 h-4 text-red-500" />
            <span
              className={`font-bold uppercase text-[11px] ${
                isLight ? 'text-red-900' : 'text-red-300'
              }`}
            >
              STATE Detained in Escrow
            </span>
          </div>
          <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded font-bold">
            CHECKPOINT HALT
          </span>
        </div>
        <div
          className={`p-3 rounded-xl border text-xs ${
            isLight ? 'bg-white border-black/10' : 'bg-[#111115] border-white/10'
          }`}
        >
          <div
            className={`text-[10px] uppercase font-bold mb-1 ${
              isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
            }`}
          >
            Human Impatience Transcript:
          </div>
          <p className="text-red-500 italic">"Can you please just hurry up?!"</p>
        </div>
        <div
          className={`p-2.5 rounded-xl text-[10px] space-y-0.5 border ${
            isLight
              ? 'bg-[#262422] text-[#F7F4EB] border-black'
              : 'bg-[#08080A] text-white border-white/10'
          }`}
        >
          <div className="text-amber-400 font-bold">RANSOM GATE: Awaiting formal restitution letter.</div>
          <div className="text-neutral-400">Box notarization paused until apologies logged.</div>
        </div>
      </div>
    ),
  },
  {
    time: '09:41 AM',
    eyebrow: 'Step 4 · 09:41 AM',
    headline: 'End the morning with a receipt.',
    caption: 'Apology accepted. Box notarizes the memo, GitHub closes Issue #1, and you finally get a 1-line email.',
    mascot: 'relay',
    artifactTitle: 'Synthesized 8-Hop Receipt & Resolution',
    artifactSubtitle: 'SHA-256: 9f8a2b3c... · Verified Hops 8/8',
    renderArtifact: (isLight) => (
      <div className="space-y-2.5 font-mono text-left text-xs">
        <div
          className={`p-3 rounded-xl border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
            isLight
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-[#0A1A12] border-emerald-500/40'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle
              weight="fill"
              className={`w-4 h-4 shrink-0 ${isLight ? 'text-emerald-600' : 'text-[#CCFF00]'}`}
            />
            <span
              className={`font-bold ${
                isLight ? 'text-emerald-950' : 'text-white'
              }`}
            >
              Resolution Delivered to Inbox
            </span>
          </div>
          <span
            className={`shrink-0 whitespace-nowrap text-[10px] px-2.5 py-0.5 rounded font-bold ${
              isLight
                ? 'bg-emerald-600 text-white'
                : 'bg-[#CCFF00] text-black'
            }`}
          >
            SUCCESS (41m 22s)
          </span>
        </div>
        <div
          className={`p-3 rounded-xl border ${
            isLight ? 'bg-white border-black/10' : 'bg-[#111115] border-white/10'
          }`}
        >
          <span
            className={`text-[10px] block uppercase font-bold mb-0.5 ${
              isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
            }`}
          >
            Final 1-Line Output:
          </span>
          <p className={`text-sm font-bold ${isLight ? 'text-[#181615]' : 'text-white'}`}>
            "Buy oat milk at 5:00 PM."
          </p>
        </div>
        <div
          className={`px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[10px] ${
            isLight
              ? 'bg-[#F7F4EB] border-black/10 text-[#5E5A54]'
              : 'bg-[#17171C] border-white/10 text-[#8E8E98]'
          }`}
        >
          <span className="whitespace-nowrap">GitHub Issue #1: Closed</span>
          <span className="whitespace-nowrap">Box Cert: Notarized</span>
          <span className="whitespace-nowrap">Slack: Broadcasted</span>
        </div>
      </div>
    ),
  },
];

export const TimelineScrubber: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [activeIndex, setActiveIndex] = useState(0);

  const current = MILESTONES[activeIndex] ?? MILESTONES[0]!;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : MILESTONES.length - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev < MILESTONES.length - 1 ? prev + 1 : 0));
  };

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
      {/* Centered Interactive Pill Selector */}
      <div className="flex items-center justify-center gap-2 mb-6">
        <div
          className={`inline-flex items-center gap-3 rounded-full px-4 py-1.5 font-mono text-xs font-bold transition-all shadow-md ${
            isLight
              ? 'bg-[#8F9E1E] text-white border-2 border-[#7E8D15]'
              : 'bg-[#CCFF00] text-black border-2 border-[#CCFF00] shadow-[0_0_20px_rgba(204,255,0,0.35)]'
          }`}
        >
          <button
            onClick={handlePrev}
            className="p-0.5 hover:bg-black/15 rounded-full transition-colors cursor-pointer"
            aria-label="Previous step"
          >
            <CaretLeft weight="bold" className="w-3.5 h-3.5" />
          </button>

          <span className="tracking-wider">{current.time}</span>

          <button
            onClick={handleNext}
            className="p-0.5 hover:bg-black/15 rounded-full transition-colors cursor-pointer"
            aria-label="Next step"
          >
            <CaretRight weight="bold" className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal Ruler of 30 Vertical Tick Marks with 4 Milestone Circles */}
      <div className="max-w-xl mx-auto my-6 px-4">
        <div className="relative flex items-center justify-between py-3">
          <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none">
            {Array.from({ length: 30 }).map((_, i) => (
              <span
                key={i}
                className={`h-2.5 w-px ${isLight ? 'bg-black/15' : 'bg-white/10'}`}
              />
            ))}
          </div>

          {MILESTONES.map((m, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={m.time}
                onClick={() => setActiveIndex(idx)}
                className="relative z-10 flex flex-col items-center gap-1.5 group cursor-pointer"
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center ${
                    isActive
                      ? isLight
                        ? 'bg-[#8F9E1E] border-[#7E8D15] scale-125 shadow-sm'
                        : 'bg-[#CCFF00] border-[#CCFF00] scale-125 shadow-[0_0_12px_rgba(204,255,0,0.6)]'
                      : isLight
                        ? 'bg-white border-black/30 group-hover:border-black'
                        : 'bg-[#18181D] border-white/20 group-hover:border-white'
                  }`}
                >
                  {isActive && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isLight ? 'bg-white' : 'bg-black'
                      }`}
                    />
                  )}
                </div>
                <span
                  className={`text-[10px] font-mono transition-colors ${
                    isActive
                      ? isLight
                        ? 'font-bold text-[#7E8D15]'
                        : 'font-bold text-[#CCFF00]'
                      : isLight
                        ? 'text-[#5E5A54]'
                        : 'text-[#8E8E98]'
                  }`}
                >
                  {m.time}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Eyebrow, Headline & 2-Line Caption Cross-fade */}
      <div className="min-h-[110px] max-w-2xl mx-auto my-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.time}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            <span
              className={`text-xs font-mono font-bold uppercase tracking-wider block mb-1 ${
                isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'
              }`}
            >
              {current.eyebrow}
            </span>
            <h3
              className={`text-2xl sm:text-4xl font-extrabold tracking-tight mb-2 ${
                isLight ? 'text-[#181615]' : 'text-white'
              }`}
            >
              {current.headline}
            </h3>
            <p
              className={`text-sm sm:text-base font-medium max-w-lg mx-auto leading-relaxed ${
                isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
              }`}
            >
              "{current.caption}"
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Stage Container */}
      <div
        className={`rounded-[32px] p-6 sm:p-10 md:p-12 relative overflow-hidden border transition-all mt-8 ${
          isLight
            ? 'bg-[#F8B179] border-2 border-[#181615] shadow-[0_16px_40px_rgba(248,177,121,0.25)]'
            : 'bg-gradient-to-br from-[#1A1A22] via-[#121216] to-[#0A0A0C] border-white/10 shadow-[0_16px_50px_rgba(0,0,0,0.8)]'
        }`}
      >
        {/* Floating Circular Badge in Top-Right holding the active Mascot */}
        <div
          className={`absolute top-4 sm:top-6 right-4 sm:right-6 w-14 h-14 sm:w-16 sm:h-16 rounded-full border shadow-md flex items-center justify-center z-20 ${
            isLight ? 'bg-white border-2 border-[#181615]' : 'bg-[#18181D] border-white/20'
          }`}
        >
          <Mascot variant={current.mascot} size={44} trackMouse={true} />
        </div>

        {/* Crisp Centered UI Window Card */}
        <div
          className={`max-w-lg mx-auto rounded-2xl sm:rounded-3xl border shadow-2xl p-5 sm:p-7 relative z-10 ${
            isLight ? 'bg-white border-2 border-[#181615]' : 'bg-[#111115] border-white/10'
          }`}
        >
          {/* Card Window Bar */}
          <div
            className={`flex items-center justify-between pb-3 mb-4 border-b ${
              isLight ? 'border-black/10' : 'border-white/10'
            }`}
          >
            <div className="text-left">
              <span className={`text-xs font-bold block ${isLight ? 'text-[#181615]' : 'text-white'}`}>
                {current.artifactTitle}
              </span>
              <span
                className={`text-[10px] font-mono ${
                  isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
                }`}
              >
                {current.artifactSubtitle}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-black/20' : 'bg-white/20'}`} />
              <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-black/20' : 'bg-white/20'}`} />
              <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-black/20' : 'bg-white/20'}`} />
            </div>
          </div>

          {/* Dynamic Artifact Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={current.time}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
            >
              {current.renderArtifact(isLight)}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};
