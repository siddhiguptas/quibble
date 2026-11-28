import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import { useTheme } from '../../context/ThemeContext';
import {
  Sparkle,
  LockKey,
  CheckCircle,
  WarningCircle,
  Cpu,
  Plugs,
  Key,
  Handshake,
} from '@phosphor-icons/react';

type TaskType = 'div' | 'milk' | 'math' | 'hurry';

interface TaskScenario {
  id: TaskType;
  title: string;
  isDanger?: boolean;
  quibbleSpeech: string;
  clauseSpeech: string;
  slouchSpeech: string;
  finalAnswer: string;
  connectorHops: string[];
}

const SCENARIOS: Record<TaskType, TaskScenario> = {
  div: {
    id: 'div',
    title: 'Center a div',
    quibbleSpeech: '@clause: Does CSS grid violate our committee constitutional bylaws?',
    clauseSpeech: '@quibble: Flexbox risks legacy rendering torts. File an exception with W3C.',
    slouchSpeech: '@all: Set `place-items: center` and let us all take an afternoon nap.',
    finalAnswer: 'display: grid; place-items: center; (Verified by 7 isolated Sprites)',
    connectorHops: ['AgentMail', 'Ollama', 'Pinecone', 'Exa', 'GitHub', 'Box', 'Slack', 'Email'],
  },
  milk: {
    id: 'milk',
    title: 'Buy milk',
    quibbleSpeech: '@clause: Is oat milk legally a liquid under ISO 8601 nutrient semantics?',
    clauseSpeech: '@quibble: Docket #2026-MILK. Lactose-free derivatives require indemnity waivers.',
    slouchSpeech: '@dread: Spun up an Ollama VM to classify cows. It took 4 minutes. I need a break.',
    finalAnswer: 'Reminder set for 5:00 PM: Buy oat milk (Cold brew approved).',
    connectorHops: ['AgentMail', 'Ollama', 'Pinecone', 'Exa', 'GitHub', 'Box', 'Slack', 'Email'],
  },
  math: {
    id: 'math',
    title: 'What is 2 + 2?',
    quibbleSpeech: '@clause: Can we prove Peano Axioms in a stateless Fly.io microVM?',
    clauseSpeech: '@quibble: Russell & Whitehead took 379 pages in Principia. We cannot rush.',
    slouchSpeech: '@all: Return 4.0000001 and blame IEEE 754 floating point arithmetic.',
    finalAnswer: '2 + 2 = 4 (Passes parliamentary majority vote, 6-1).',
    connectorHops: ['AgentMail', 'Ollama', 'Pinecone', 'Exa', 'GitHub', 'Box', 'Slack', 'Email'],
  },
  hurry: {
    id: 'hurry',
    title: 'Tell them to hurry up',
    isDanger: true,
    quibbleSpeech: 'CONTEMPT CITATION: The human has dared to demand speed.',
    clauseSpeech: 'INVOKING SECTION 9.4: Answer locked under Sprite Checkpoint #chk_99.',
    slouchSpeech: 'Great, an incident! Now I do not have to work for the next 2 hours.',
    finalAnswer: 'Apology accepted. The div is centered at `justify-content: center`.',
    connectorHops: ['AgentMail', 'Ollama', 'Pinecone', 'Exa', 'GitHub', 'Box', 'Slack', 'Email'],
  },
};

interface InteractiveDemoProps {
  forcedHostage?: boolean;
}

export const InteractiveDemo: React.FC<InteractiveDemoProps> = ({ forcedHostage }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [selectedTask, setSelectedTask] = useState<TaskType>(forcedHostage ? 'hurry' : 'div');
  const [isHostageLocked, setIsHostageLocked] = useState<boolean>(forcedHostage || false);
  const [apologySent, setApologySent] = useState<boolean>(false);
  const [apologyText, setApologyText] = useState<string>('I am deeply sorry for demanding speed.');

  const scenario = SCENARIOS[selectedTask];

  const handleSelectTask = (task: TaskType) => {
    setSelectedTask(task);
    if (task === 'hurry') {
      setIsHostageLocked(true);
      setApologySent(false);
    } else {
      setIsHostageLocked(false);
      setApologySent(false);
    }
  };

  const handleSendApology = () => {
    setApologySent(true);
    setTimeout(() => {
      setIsHostageLocked(false);
    }, 1200);
  };

  return (
    <section id="demo" className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto relative">
      {/* Small Eyebrow & Section Title */}
      <div className="text-left mb-8">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-2 ${
            isLight
              ? 'bg-[#8F9E1E]/15 border border-[#8F9E1E]/30 text-[#6B7914]'
              : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
          }`}
        >
          <Sparkle weight="bold" className="w-3.5 h-3.5" />
          <span>Live simulation</span>
        </div>
        <h2
          className={`text-3xl sm:text-4xl font-bold tracking-tight ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          Quibble in three overcomplicated steps
        </h2>
      </div>

      {/* Large Floating Card Container */}
      <div
        className={`rounded-[32px] p-6 sm:p-10 grid lg:grid-cols-2 gap-8 lg:gap-12 items-center relative overflow-hidden transition-all duration-300 ${
          isLight
            ? 'bg-[#FDFBF7] border border-black/10 shadow-[0_20px_60px_rgba(24,22,21,0.06)]'
            : 'bg-[#121216] border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.7)]'
        }`}
      >
        {/* Left Side: Headline & Task Chips & Architecture Badges */}
        <div className="flex flex-col justify-between text-left h-full">
          <div>
            {/* Wordmark + Mini Mascot */}
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 flex items-center justify-center">
                <Mascot variant="quibble" size={24} trackMouse={false} />
              </div>
              <span
                className={`font-extrabold text-base tracking-tight ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                quibble
              </span>
              <span
                className={`text-xs font-mono ${
                  isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
                }`}
              >
                · the overthinking engine
              </span>
            </div>

            {/* Display Headline */}
            <h3
              className={`text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.1] mb-6 ${
                isLight ? 'text-[#181615]' : 'text-white'
              }`}
            >
              An AI committee <br />
              for{' '}
              <span
                className={`font-editorial-italic font-normal tracking-normal ${
                  isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'
                }`}
              >
                every tiny
              </span>{' '}
              chore you have
            </h3>

            <p
              className={`text-sm sm:text-base leading-relaxed font-medium mb-8 ${
                isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
              }`}
            >
              Click a task below to see the committee erupt into real-time parliamentary chaos, or press the red chip to test the hostage lock.
            </p>

            {/* Interactive Pill Selector Row */}
            <div className="flex flex-wrap gap-2.5 mb-8">
              <button
                onClick={() => handleSelectTask('div')}
                className={`px-4 py-2.5 rounded-full text-xs font-mono font-semibold transition-all border cursor-pointer ${
                  selectedTask === 'div' && !isHostageLocked
                    ? isLight
                      ? 'bg-[#181615] text-white border-[#181615] shadow-sm'
                      : 'bg-[#CCFF00] text-black border-[#CCFF00] shadow-[0_0_15px_rgba(204,255,0,0.4)]'
                    : isLight
                      ? 'bg-white text-[#181615] border-black/15 hover:border-black/40'
                      : 'bg-[#18181D] text-[#8E8E98] border-white/10 hover:text-white hover:border-white/20'
                }`}
              >
                Center a div
              </button>

              <button
                onClick={() => handleSelectTask('milk')}
                className={`px-4 py-2.5 rounded-full text-xs font-mono font-semibold transition-all border cursor-pointer ${
                  selectedTask === 'milk' && !isHostageLocked
                    ? isLight
                      ? 'bg-[#181615] text-white border-[#181615] shadow-sm'
                      : 'bg-[#CCFF00] text-black border-[#CCFF00] shadow-[0_0_15px_rgba(204,255,0,0.4)]'
                    : isLight
                      ? 'bg-white text-[#181615] border-black/15 hover:border-black/40'
                      : 'bg-[#18181D] text-[#8E8E98] border-white/10 hover:text-white hover:border-white/20'
                }`}
              >
                Buy milk
              </button>

              <button
                onClick={() => handleSelectTask('math')}
                className={`px-4 py-2.5 rounded-full text-xs font-mono font-semibold transition-all border cursor-pointer ${
                  selectedTask === 'math' && !isHostageLocked
                    ? isLight
                      ? 'bg-[#181615] text-white border-[#181615] shadow-sm'
                      : 'bg-[#CCFF00] text-black border-[#CCFF00] shadow-[0_0_15px_rgba(204,255,0,0.4)]'
                    : isLight
                      ? 'bg-white text-[#181615] border-black/15 hover:border-black/40'
                      : 'bg-[#18181D] text-[#8E8E98] border-white/10 hover:text-white hover:border-white/20'
                }`}
              >
                What is 2 + 2?
              </button>

              <button
                onClick={() => handleSelectTask('hurry')}
                className={`px-4 py-2.5 rounded-full text-xs font-mono font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                  isHostageLocked
                    ? 'bg-red-600 text-white border-red-500 shadow-md animate-pulse'
                    : isLight
                      ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                      : 'bg-red-950/40 text-red-400 border-red-900/50 hover:bg-red-900/40'
                }`}
              >
                <WarningCircle weight="bold" className="w-3.5 h-3.5" />
                <span>Tell them to hurry up</span>
              </button>
            </div>
          </div>

          {/* Three Clean Partner Badges */}
          <div
            className={`pt-6 border-t flex flex-wrap gap-3 ${
              isLight ? 'border-black/10' : 'border-white/10'
            }`}
          >
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-mono font-medium shadow-sm ${
                isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#18181D] border-white/10 text-white'
              }`}
            >
              <Cpu weight="duotone" className="w-4 h-4 text-[#8F9E1E]" />
              <span>Fly.io Sprites</span>
            </div>
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-mono font-medium shadow-sm ${
                isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#18181D] border-white/10 text-white'
              }`}
            >
              <Plugs weight="duotone" className="w-4 h-4 text-[#7A8718]" />
              <span>8 Connectors</span>
            </div>
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-mono font-medium shadow-sm ${
                isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#18181D] border-white/10 text-white'
              }`}
            >
              <Key weight="duotone" className="w-4 h-4 text-amber-500" />
              <span>Zero Keys on Disk</span>
            </div>
          </div>
        </div>

        {/* Right Side: Stage with Live Arguing Mascots & Hostage Lock */}
        <div
          className={`rounded-[24px] p-6 sm:p-8 min-h-[420px] flex flex-col justify-between relative overflow-hidden border ${
            isLight
              ? 'bg-gradient-to-br from-[#F5F8E4] via-[#FCE7F3] to-[#FFF1E6] border-black/10'
              : 'bg-gradient-to-br from-[#17171C] via-[#121216] to-[#0A0A0C] border-white/10'
          }`}
        >
          {/* Top Bar: Live Sprite Status */}
          <div className="flex items-center justify-between z-10">
            <span
              className={`text-[11px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full animate-ping ${
                  isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
                }`}
              />
              Hardware Sprites Deliberating
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                isLight
                  ? 'bg-white/80 border-black/10 text-[#181615]'
                  : 'bg-[#1F1F24] border-white/10 text-white'
              }`}
            >
              TASK: {scenario.title.toUpperCase()}
            </span>
          </div>

          {/* Dynamic 3-Column Mascot & Speech Bubble Stage */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end my-4 z-10 w-full min-h-[220px]">
            {/* Quibble (Left) */}
            <div className="flex flex-col items-center justify-end w-full">
              <motion.div
                key={`q-${selectedTask}`}
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25 }}
                className={`rounded-2xl p-2.5 sm:p-3 shadow-xs text-[10px] sm:text-[11px] font-medium leading-snug text-left w-full min-h-[72px] sm:min-h-[82px] flex items-center border ${
                  isLight
                    ? 'bg-white border-black/10 text-[#181615]'
                    : 'bg-[#151D2A] border-blue-500/30 text-blue-100'
                }`}
              >
                {scenario.quibbleSpeech}
              </motion.div>
              <div
                className={`w-2.5 h-2.5 border-r border-b rotate-45 -mt-1.5 mb-1.5 z-10 ${
                  isLight ? 'bg-white border-black/10' : 'bg-[#151D2A] border-blue-500/30'
                }`}
              />
              <Mascot variant="quibble" size={68} trackMouse={true} />
              <span
                className={`text-[10px] font-mono font-bold mt-1 ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                Quibble
              </span>
            </div>

            {/* Clause (Center) */}
            <div className="flex flex-col items-center justify-end w-full">
              <motion.div
                key={`c-${selectedTask}`}
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25, delay: 0.1 }}
                className={`rounded-2xl p-2.5 sm:p-3 shadow-xs text-[10px] sm:text-[11px] font-medium leading-snug text-left w-full min-h-[72px] sm:min-h-[82px] flex items-center border ${
                  isLight
                    ? 'bg-[#FFF1EB] border-[#FF7A2F]/30 text-[#181615]'
                    : 'bg-[#261E14] border-amber-500/30 text-amber-100'
                }`}
              >
                {scenario.clauseSpeech}
              </motion.div>
              <div
                className={`w-2.5 h-2.5 border-r border-b rotate-45 -mt-1.5 mb-1.5 z-10 ${
                  isLight ? 'bg-[#FFF1EB] border-[#FF7A2F]/30' : 'bg-[#261E14] border-amber-500/30'
                }`}
              />
              <Mascot variant="clause" size={68} trackMouse={true} />
              <span
                className={`text-[10px] font-mono font-bold mt-1 ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                Clause
              </span>
            </div>

            {/* Slouch (Right) */}
            <div className="flex flex-col items-center justify-end w-full">
              <motion.div
                key={`s-${selectedTask}`}
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25, delay: 0.2 }}
                className={`rounded-2xl p-2.5 sm:p-3 shadow-xs text-[10px] sm:text-[11px] font-medium leading-snug text-left w-full min-h-[72px] sm:min-h-[82px] flex items-center border ${
                  isLight
                    ? 'bg-[#EEF5C8]/80 border-[#8F9E1E]/30 text-[#181615]'
                    : 'bg-[#12241A] border-emerald-500/30 text-emerald-100'
                }`}
              >
                {scenario.slouchSpeech}
              </motion.div>
              <div
                className={`w-2.5 h-2.5 border-r border-b rotate-45 -mt-1.5 mb-1.5 z-10 ${
                  isLight ? 'bg-[#EEF5C8]/80 border-[#8F9E1E]/30' : 'bg-[#12241A] border-emerald-500/30'
                }`}
              />
              <Mascot variant="slouch" size={68} trackMouse={true} />
              <span
                className={`text-[10px] font-mono font-bold mt-1 ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                Slouch
              </span>
            </div>
          </div>

          {/* Bottom Area: 8-Hop Connector Chain + Final Answer */}
          <div className="z-10 space-y-3">
            {/* 8-Hop Connector Progress Pill */}
            <div
              className={`backdrop-blur-sm rounded-xl p-2.5 border shadow-sm ${
                isLight
                  ? 'bg-white/80 border-black/10'
                  : 'bg-[#0D0D10]/90 border-white/10'
              }`}
            >
              <div
                className={`flex items-center justify-between text-[10px] font-mono mb-1.5 font-bold ${
                  isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'
                }`}
              >
                <span>RUBE GOLDBERG CONNECTOR HOPS (8/8)</span>
                <span className={isLight ? 'text-[#7A8718] font-bold' : 'text-[#CCFF00] font-semibold'}>
                  ALL RECEIPTS VERIFIED
                </span>
              </div>
              <div
                className={`flex items-center justify-between text-[10px] font-mono font-semibold overflow-x-auto no-scrollbar gap-1 py-0.5 ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                {scenario.connectorHops.map((hop, i) => (
                  <React.Fragment key={hop}>
                    <span
                      className={`px-1.5 py-0.5 rounded border whitespace-nowrap ${
                        isLight
                          ? 'bg-black/5 border-black/5 text-[#181615]'
                          : 'bg-white/5 border-white/10 text-[#D4D4D8]'
                      }`}
                    >
                      {hop}
                    </span>
                    {i < scenario.connectorHops.length - 1 && (
                      <span className="text-[#8E8E98] font-normal text-[8px]">&gt;</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Final Answer Banner */}
            <div
              className={`p-3 rounded-xl border shadow-sm flex items-center justify-between text-left ${
                isLight
                  ? 'bg-white border-black/10 text-[#181615]'
                  : 'bg-[#17171C] border-white/10 text-white'
              }`}
            >
              <div>
                <span
                  className={`text-[10px] font-mono block uppercase font-bold ${
                    isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
                  }`}
                >
                  Synthesized Resolution:
                </span>
                <p className="text-xs font-mono font-bold truncate max-w-[340px]">
                  {scenario.finalAnswer}
                </p>
              </div>
              <CheckCircle
                weight="fill"
                className={`w-5 h-5 flex-shrink-0 ${
                  isLight ? 'text-[#8F9E1E]' : 'text-[#CCFF00]'
                }`}
              />
            </div>
          </div>

          {/* PLAYFUL HOSTAGE LOCK MODAL OVERLAY */}
          <AnimatePresence>
            {isHostageLocked && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -20 }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                className="absolute inset-3 z-30 bg-[#0E0B0D] text-white rounded-[22px] p-6 flex flex-col justify-between shadow-2xl border-2 border-red-500"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-red-400">
                      SPRITE CHECKPOINT OFFENDED
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-950/80 text-red-200 border border-red-800">
                    STATUS: LOCKED
                  </span>
                </div>

                {/* Content */}
                <div className="my-auto py-2 text-left">
                  <div className="flex items-center gap-2 text-amber-400 font-mono text-xs mb-2">
                    <LockKey weight="bold" className="w-4 h-4" />
                    <span>Your answer has been detained</span>
                  </div>
                  <h4 className="text-lg sm:text-xl font-bold tracking-tight text-white mb-2">
                    "We do not tolerate human impatience."
                  </h4>
                  <p className="text-xs text-[#8E8E98] font-mono leading-relaxed mb-4">
                    Clause (Paranoid Lawyer) cited Section 9.4 for emotional distress caused by the phrase "hurry up".
                    A signed formal apology must be lodged in AgentMail escrow to resume execution.
                  </p>

                  {/* Apology Input box */}
                  <div className="bg-[#161214] rounded-xl p-2.5 border border-red-900/40 mb-3">
                    <div className="text-[10px] font-mono text-[#8E8E98] mb-1">Apology Transcript:</div>
                    <input
                      type="text"
                      value={apologyText}
                      onChange={(e) => setApologyText(e.target.value)}
                      className="w-full bg-transparent text-xs font-mono text-white outline-none"
                    />
                  </div>
                </div>

                {/* Action button */}
                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      setIsHostageLocked(false);
                      setSelectedTask('div');
                    }}
                    className="text-xs font-mono text-[#8E8E98] hover:text-white underline cursor-pointer"
                  >
                    Withdraw prompt
                  </button>

                  <button
                    onClick={handleSendApology}
                    disabled={apologySent}
                    className="bg-[#CCFF00] hover:bg-[#B8E600] text-black px-5 py-2.5 rounded-full text-xs font-bold font-mono transition-all active:scale-95 flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(204,255,0,0.35)]"
                  >
                    {apologySent ? (
                      <>
                        <CheckCircle weight="bold" className="w-4 h-4 text-black" />
                        <span>Apology Accepted... Unlocking</span>
                      </>
                    ) : (
                      <>
                        <Handshake weight="bold" className="w-4 h-4" />
                        <span>Send formal apology</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Subtle Centered Caption Underneath Card */}
      <p
        className={`text-center text-xs font-mono mt-5 ${
          isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'
        }`}
      >
        Real multi-Sprite orchestration, zero shortcuts, and a live apology gate.
      </p>
    </section>
  );
};
