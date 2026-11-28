import React from 'react';
import { motion } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import type { MascotVariant } from '../mascots/types';
import { useTheme } from '../../context/ThemeContext';
import { Sparkle } from '@phosphor-icons/react';

interface CommitteeCardData {
  variant: MascotVariant;
  name: string;
  role: string;
  desc: string;
  lightBg: string;
  lightAccent: string;
  lightCircle: string;
  darkGradient: string;
  darkBorder: string;
  darkAccent: string;
  darkCircle: string;
  footerLeft: string;
  pillRight: string;
  pillDotColor: string;
}

const COMMITTEE_CAST: CommitteeCardData[] = [
  {
    variant: 'quibble',
    name: 'quibble',
    role: 'The chair',
    desc: 'Calls emergency sessions for trivial chores and refuses to accept simple answers.',
    lightBg: '#E4EDB6',
    lightAccent: '#7E8D15',
    lightCircle: 'rgba(126, 141, 21, 0.18)',
    darkGradient: 'from-[#0F1B2E] to-[#0A101C]',
    darkBorder: 'border-blue-500/30 hover:border-blue-400/60',
    darkAccent: '#3B82F6',
    darkCircle: 'rgba(59, 130, 246, 0.15)',
    footerLeft: 'The chair',
    pillRight: 'Wakes in 12ms',
    pillDotColor: '#7E8D15',
  },
  {
    variant: 'slouch',
    name: 'slouch',
    role: 'The intern',
    desc: 'Tries to close every ticket without doing anything until the other Sprites scold it.',
    lightBg: '#C2F2D6',
    lightAccent: '#10B981',
    lightCircle: 'rgba(16, 185, 129, 0.18)',
    darkGradient: 'from-[#0B2418] to-[#08150F]',
    darkBorder: 'border-emerald-500/30 hover:border-emerald-400/60',
    darkAccent: '#10B981',
    darkCircle: 'rgba(16, 185, 129, 0.15)',
    footerLeft: 'The intern',
    pillRight: 'Always napping',
    pillDotColor: '#10B981',
  },
  {
    variant: 'clause',
    name: 'clause',
    role: 'The lawyer',
    desc: 'Demands a 400-word compliance memo and a Pinecone precedent search before buying milk.',
    lightBg: '#FFD84D',
    lightAccent: '#D97706',
    lightCircle: 'rgba(217, 119, 6, 0.18)',
    darkGradient: 'from-[#281D0B] to-[#161005]',
    darkBorder: 'border-amber-500/30 hover:border-amber-400/60',
    darkAccent: '#F59E0B',
    darkCircle: 'rgba(245, 158, 11, 0.15)',
    footerLeft: 'The lawyer',
    pillRight: 'Zero keys on disk',
    pillDotColor: '#F59E0B',
  },
  {
    variant: 'dread',
    name: 'dread',
    role: 'The philosopher',
    desc: 'Questions whether centering a div matters in an indifferent universe. Triggers hostage mode.',
    lightBg: '#E2D4FD',
    lightAccent: '#7C3AED',
    lightCircle: 'rgba(124, 58, 237, 0.16)',
    darkGradient: 'from-[#1E0D33] to-[#10071C]',
    darkBorder: 'border-purple-500/30 hover:border-purple-400/60',
    darkAccent: '#8B5CF6',
    darkCircle: 'rgba(139, 92, 246, 0.15)',
    footerLeft: 'The philosopher',
    pillRight: 'Owns checkpoints',
    pillDotColor: '#8B5CF6',
  },
];

export const CommitteeCards: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Header with Eyebrow and Section Title */}
      <div className="text-left mb-10">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-2 ${
            isLight
              ? 'bg-[#8F9E1E]/15 border border-[#8F9E1E]/30 text-[#6B7914]'
              : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
          }`}
        >
          <Sparkle weight="bold" className="w-3.5 h-3.5" />
          <span>Meet the cast</span>
        </div>
        <h2
          className={`text-3xl sm:text-5xl font-extrabold tracking-tight ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          Four personalities, zero efficiency
        </h2>
      </div>

      {/* 4-Column Responsive Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {COMMITTEE_CAST.map((member) => (
          <motion.div
            key={member.variant}
            whileHover={{ y: -6 }}
            transition={{ type: 'spring', stiffness: 350, damping: 22 }}
            className={`rounded-[28px] p-6 relative overflow-hidden group cursor-pointer border shadow-lg hover:shadow-2xl transition-all flex flex-col justify-between min-h-[460px] text-left ${
              isLight
                ? 'border-black/10 text-[#181615]'
                : `border ${member.darkBorder} bg-gradient-to-b ${member.darkGradient} text-white`
            }`}
            style={isLight ? { backgroundColor: member.lightBg } : {}}
          >
            {/* Custom SVG Squiggly Ribbon Line in Upper-Right Edge */}
            <div className="absolute top-4 right-4 w-16 h-8 pointer-events-none overflow-visible">
              <svg
                viewBox="0 0 60 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
              >
                <path
                  d="M 2 10 Q 12 0 22 10 T 42 10 T 58 10"
                  stroke={isLight ? member.lightAccent : member.darkAccent}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Top Name Title */}
            <div className="z-10">
              <h3 className="text-3xl font-extrabold tracking-tight lowercase">
                {member.name}
              </h3>
            </div>

            {/* Centered Mascot + Concentric Tonal Ripple Circles */}
            <div className="my-auto relative flex items-center justify-center py-6">
              <motion.div
                className="absolute rounded-full w-44 h-44"
                style={{ backgroundColor: isLight ? member.lightCircle : member.darkCircle }}
                variants={{
                  hover: { scale: 1.14 },
                }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              />

              <motion.div
                className="absolute rounded-full w-32 h-32"
                style={{ backgroundColor: isLight ? member.lightCircle : member.darkCircle }}
                variants={{
                  hover: { scale: 1.08 },
                }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              />

              <div className="relative z-10">
                <Mascot variant={member.variant} size={110} trackMouse={true} />
              </div>
            </div>

            {/* Bottom Description & Footer Row */}
            <div className="z-10 mt-4">
              <p
                className={`text-xs sm:text-[13px] font-medium leading-relaxed mb-6 ${
                  isLight ? 'text-[#181615]' : 'text-[#8E8E98]'
                }`}
              >
                {member.desc}
              </p>

              <div
                className={`flex items-center justify-between pt-3 border-t ${
                  isLight ? 'border-black/10' : 'border-white/10'
                }`}
              >
                <span className="text-xs font-bold tracking-tight">
                  {member.footerLeft}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold shadow-xs border ${
                    isLight
                      ? 'bg-white/90 border-black/10 text-[#181615]'
                      : 'bg-[#18181D] border-white/10 text-white'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: member.pillDotColor }}
                  />
                  <span>{member.pillRight}</span>
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};
