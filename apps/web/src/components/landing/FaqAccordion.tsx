import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import { CaretDown, Sparkle } from '@phosphor-icons/react';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Why would anyone build an agent that wastes this much time?',
    answer:
      "Because anyone can build a polite assistant. Hacksgiving's Weird Uncle Award deserves a distributed committee that proves real multi-Sprite orchestration by doing the exact opposite of efficiency: waking 7 isolated Linux microVMs, generating hundreds of debate tokens, and demanding parliamentary consensus for a single reminder.",
  },
  {
    question: 'Where do all the API keys live?',
    answer:
      "Nowhere on disk. Every call to Ollama, Pinecone, Box, GitHub, Exa, Slack, and AgentMail flows straight through Fly.io's Connector Gateway. Even if Slouch runs cat /etc/env, not a single secret or token exists in the Sprite customer sandbox.",
  },
  {
    question: 'What actually happens if I tell them to hurry up?',
    answer:
      "The committee gets deeply offended, triggers a Section 9.4 contempt motion, snapshots your response into a Fly.io Sprite Checkpoint, and sends an AgentMail demand requiring a formal restitution apology before releasing your 1-line answer.",
  },
  {
    question: 'How many Fly.io Sprites spin up for one tiny task?',
    answer:
      "Up to 7 isolated microVMs — each waking in ~12ms with its own vCPU and memory sandbox just to argue, vote on procedural amendments, and go right back to sleep at zero idle cost.",
  },
];

export const FaqAccordion: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleIndex = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-20 px-4 sm:px-6 max-w-2xl mx-auto text-left">
      {/* Eyebrow & Title */}
      <div className="text-center mb-12">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-3 ${
            isLight
              ? 'bg-[#8F9E1E]/15 border border-[#8F9E1E]/30 text-[#6B7914]'
              : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
          }`}
        >
          <Sparkle weight="bold" className="w-3.5 h-3.5" />
          <span>Committee bylaws & protocol</span>
        </div>
        <h2
          className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          Frequently quibbled questions
        </h2>
      </div>

      {/* Accordion Stack */}
      <div className={`divide-y border-y ${isLight ? 'divide-black/10 border-black/10' : 'divide-white/10 border-white/10'}`}>
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="py-5">
              <button
                onClick={() => toggleIndex(idx)}
                className="w-full flex items-center justify-between gap-4 text-left group cursor-pointer"
                aria-expanded={isOpen}
              >
                <span
                  className={`text-base sm:text-lg font-bold tracking-tight transition-colors ${
                    isLight
                      ? 'text-[#181615] group-hover:text-[#7A8718]'
                      : 'text-white group-hover:text-[#CCFF00]'
                  }`}
                >
                  {item.question}
                </span>
                <motion.div
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{ duration: 0.25 }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                    isLight
                      ? 'bg-black/5 group-hover:bg-[#8F9E1E]/15 text-[#181615] group-hover:text-[#7A8718]'
                      : 'bg-white/5 group-hover:bg-[#CCFF00]/20 text-white group-hover:text-[#CCFF00]'
                  }`}
                >
                  <CaretDown weight="bold" className="w-4 h-4" />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <p
                      className={`text-sm sm:text-base leading-relaxed font-medium pt-3.5 pb-2 ${
                        isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
                      }`}
                    >
                      {item.answer}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
};
