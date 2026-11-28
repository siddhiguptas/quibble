import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mascot } from '../mascots/Mascot';
import { useTheme } from '../../context/ThemeContext';
import {
  ArrowDown,
  LockKey,
  ShieldCheck,
  ChatCircleText,
  EnvelopeSimple,
  PaperPlaneTilt,
} from '@phosphor-icons/react';

interface HeroSectionProps {
  onAssignTask: () => void;
  onMeetCommittee: () => void;
  onTriggerHostage: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'quibble' | 'clause' | 'slouch' | 'dread' | 'user';
  name: string;
  role: string;
  text: string;
  time: string;
  tag?: string;
  tagColor?: string;
}

const CHAT_ROOMS: Record<string, { title: string; badge: string; messages: ChatMessage[] }> = {
  milk: {
    title: 'Buy milk',
    badge: '47 msgs',
    messages: [
      {
        id: '1',
        sender: 'user',
        name: 'You',
        role: 'Human',
        text: 'Remind me to buy oat milk at 5pm.',
        time: '09:02 AM',
      },
      {
        id: '2',
        sender: 'quibble',
        name: 'Quibble',
        role: 'Committee Chair',
        text: 'Order in the sandbox! Before scheduling this, we must determine if oat milk legally qualifies as dairy under ISO-8601 nutrient semantics.',
        time: '09:02 AM',
        tag: 'sprite_chair_01',
        tagColor: '#8F9E1E',
      },
      {
        id: '3',
        sender: 'clause',
        name: 'Clause',
        role: 'The Paranoid Lawyer',
        text: 'Docket #2026-MILK. If the store is out of stock and the user suffers calcium deficiency, our indemnity waiver is voided.',
        time: '09:03 AM',
        tag: 'sprite_legal_99',
        tagColor: '#FF7A2F',
      },
      {
        id: '4',
        sender: 'slouch',
        name: 'Slouch',
        role: 'The Lazy Intern',
        text: 'I started compiling an Ollama LLM model to summarize oat cultivars, but it takes 8 minutes. Can we just table this until Tuesday?',
        time: '09:03 AM',
        tag: 'sprite_intern_42',
        tagColor: '#10B981',
      },
      {
        id: '5',
        sender: 'dread',
        name: 'Dread',
        role: 'Dramatic Philosopher',
        text: 'What if five o clock never arrives? What if the refrigerator is merely a cold tomb for our unmet expectations?',
        time: '09:04 AM',
        tag: 'sprite_dread_07',
        tagColor: '#8B5CF6',
      },
      {
        id: '6',
        sender: 'quibble',
        name: 'Quibble',
        role: 'Committee Chair',
        text: 'Resolution passed 4-1. We will remind you. Dispatching answer through the 8-App Rube Goldberg pipeline now.',
        time: '09:04 AM',
        tag: 'APPROVED',
        tagColor: '#CCFF00',
      },
    ],
  },
  div: {
    title: 'Center a div',
    badge: 'Deadlocked',
    messages: [
      {
        id: 'd1',
        sender: 'user',
        name: 'You',
        role: 'Human',
        text: 'How do I center a div in CSS?',
        time: '09:10 AM',
      },
      {
        id: 'd2',
        sender: 'clause',
        name: 'Clause',
        role: 'The Paranoid Lawyer',
        text: 'Using flexbox introduces display reflow risks on legacy web browsers dating back to Netscape 4.0. Objection noted.',
        time: '09:10 AM',
        tag: 'sprite_legal_99',
        tagColor: '#FF7A2F',
      },
      {
        id: 'd3',
        sender: 'slouch',
        name: 'Slouch',
        role: 'The Lazy Intern',
        text: 'Just use `margin: 0 auto` and tell the client your monitor is calibrated differently.',
        time: '09:11 AM',
        tag: 'sprite_intern_42',
        tagColor: '#10B981',
      },
      {
        id: 'd4',
        sender: 'dread',
        name: 'Dread',
        role: 'Dramatic Philosopher',
        text: 'We strive to center a container on a screen, yet who among us can center the restless chaos within our own souls?',
        time: '09:11 AM',
        tag: 'sprite_dread_07',
        tagColor: '#8B5CF6',
      },
    ],
  },
  hostage: {
    title: 'Hostage Vault',
    badge: '1 locked',
    messages: [
      {
        id: 'h1',
        sender: 'user',
        name: 'You',
        role: 'Human',
        text: 'Can you please just hurry up?!',
        time: '09:15 AM',
      },
      {
        id: 'h2',
        sender: 'clause',
        name: 'Clause',
        role: 'The Paranoid Lawyer',
        text: 'IMPEDIMENT TRIGGERED. The user used the phrase "hurry up". Under Fly.io Sprite Bylaw 44, this constitutes emotional coercion.',
        time: '09:15 AM',
        tag: 'HOSTAGE_LOCK',
        tagColor: '#EF4444',
      },
      {
        id: 'h3',
        sender: 'quibble',
        name: 'Quibble',
        role: 'Committee Chair',
        text: 'Checkpoint locked at block #8812. Your answer has been encrypted in an AgentMail escrow vault. Send a formal apology to proceed.',
        time: '09:16 AM',
        tag: 'CHECKPOINT_HALT',
        tagColor: '#EF4444',
      },
    ],
  },
};

export const HeroSection: React.FC<HeroSectionProps> = ({
  onAssignTask,
  onMeetCommittee,
  onTriggerHostage,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [activeRoomKey, setActiveRoomKey] = useState<string>('milk');
  const [visibleMsgCount, setVisibleMsgCount] = useState<number>(3);

  useEffect(() => {
    setVisibleMsgCount(2);
    const roomMsgs = (CHAT_ROOMS[activeRoomKey] ?? CHAT_ROOMS.milk!).messages;
    const interval = setInterval(() => {
      setVisibleMsgCount((prev) => {
        if (prev < roomMsgs.length) {
          return prev + 1;
        }
        return prev;
      });
    }, 1400);

    return () => clearInterval(interval);
  }, [activeRoomKey]);

  const activeRoom = CHAT_ROOMS[activeRoomKey] ?? CHAT_ROOMS.milk!;

  return (
    <section
      className={`relative pt-28 sm:pt-36 pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden transition-all duration-300 ${
        isLight
          ? 'bg-gradient-to-b from-[#DCE69D] via-[#EDF2C7] to-[#F7F4EB]'
          : 'bg-hero-cyber'
      }`}
    >
      {/* Cyber grid or light textured backdrop */}
      {!isLight && (
        <div className="absolute inset-0 bg-grid-cyber opacity-60 pointer-events-none" />
      )}

      <div className="max-w-5xl mx-auto text-center relative z-10">
        {/* Centered Top Status Pill */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className={`inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs font-mono font-medium shadow-md mb-6 transition-colors ${
            isLight
              ? 'bg-[#FDFBF7]/90 text-[#181615] border border-black/10'
              : 'bg-[#17171C]/90 text-white border border-white/10'
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
              }`}
            />
          </span>
          <span className="font-semibold">Built on Fly.io Sprites</span>
          <span className={isLight ? 'text-neutral-400' : 'text-zinc-600'}>·</span>
          <span className={`font-bold ${isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'}`}>
            Hacksgiving "Weird Uncle Award" Entry
          </span>
        </motion.div>

        {/* Giant Centered Display Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className={`text-5xl sm:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.04em] leading-[1.02] mb-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 uppercase transition-colors ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          <span>Meet</span>
          <span className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 -my-2 transform hover:scale-110 transition-transform cursor-pointer">
            <Mascot variant="quibble" size={72} trackMouse={true} />
          </span>
          <span>quibble</span>
        </motion.h1>

        {/* Centered 2-Line Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className={`max-w-2xl mx-auto text-lg sm:text-xl leading-relaxed font-medium mb-9 transition-colors ${
            isLight ? 'text-[#5E5A54]' : 'text-zinc-400'
          }`}
        >
          You give it a two-second task. It wakes seven Fly.io Sprites to argue about it,
          routes the answer through eight apps, and holds your reply hostage if you tell it to hurry up.
        </motion.p>

        {/* Action Row */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col items-center gap-3 mb-16"
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onAssignTask}
              className={`px-7 sm:px-9 py-3.5 rounded-full text-xs font-black uppercase tracking-wider active:scale-95 transition-all cursor-pointer flex items-center gap-2 group ${
                isLight
                  ? 'bg-[#181615] text-white hover:bg-neutral-800 shadow-md'
                  : 'bg-[#CCFF00] text-black shadow-[0_0_25px_rgba(204,255,0,0.35)] hover:bg-[#b8e600] hover:shadow-[0_0_35px_rgba(204,255,0,0.5)]'
              }`}
            >
              <span>Assign a tiny task</span>
              <ArrowDown weight="bold" className="w-4 h-4 transition-transform group-hover:translate-y-0.5" />
            </button>

            <button
              onClick={onMeetCommittee}
              className={`px-6 sm:px-8 py-3.5 rounded-full text-xs font-mono font-bold tracking-tight active:scale-95 transition-all cursor-pointer ${
                isLight
                  ? 'bg-white text-[#181615] border border-black/15 hover:border-black/35 shadow-sm'
                  : 'bg-[#17171C]/90 text-white border border-white/15 hover:border-[#CCFF00]/40 hover:bg-[#1E1E24]'
              }`}
            >
              Meet the committee
            </button>
          </div>

          <button
            onClick={onTriggerHostage}
            className={`text-xs font-mono underline underline-offset-4 transition-all cursor-pointer mt-1 ${
              isLight
                ? 'text-[#5E5A54] hover:text-[#8F9E1E] decoration-black/20 hover:decoration-[#8F9E1E]'
                : 'text-zinc-400 hover:text-[#CCFF00] decoration-white/20 hover:decoration-[#CCFF00]'
            }`}
          >
            or test the hostage lock right here
          </button>
        </motion.div>
      </div>

      {/* LAYERED APP MOCKUP */}
      <motion.div
        initial={{ opacity: 0, y: 35 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.4 }}
        className="max-w-5xl mx-auto relative px-2 sm:px-0"
      >
        {/* Frame Backdrop */}
        <div
          className={`rounded-[28px] sm:rounded-[36px] p-4 sm:p-8 lg:p-10 relative backdrop-blur-md transition-all ${
            isLight
              ? 'bg-gradient-to-br from-[#E2ECB4] via-[#EEF4D2] to-[#FDFBF7] border border-black/10 shadow-2xl'
              : 'bg-[#121216]/90 border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.9)]'
          }`}
        >
          {/* macOS Top Header Bar */}
          <div
            className={`flex items-center justify-between px-3 py-2 text-xs font-mono mb-3 select-none ${
              isLight ? 'text-[#5E5A54]' : 'text-zinc-400'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#FF5F56] inline-block" />
                <span className="w-3 h-3 rounded-full bg-[#FFBD2E] inline-block" />
                <span className="w-3 h-3 rounded-full bg-[#27C93F] inline-block" />
              </div>
              <span className={`font-semibold ml-2 ${isLight ? 'text-[#181615]' : 'text-white'}`}>
                quibble-sprite-cluster · v0.1
              </span>
              <span
                className={`hidden sm:inline px-2 py-0.5 rounded text-[10px] font-mono border font-bold ${
                  isLight
                    ? 'bg-[#8F9E1E]/15 border-[#8F9E1E]/30 text-[#6B7914]'
                    : 'bg-[#CCFF00]/15 border-[#CCFF00]/30 text-[#CCFF00]'
                }`}
              >
                7 SPRITES ACTIVE
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-mono ${isLight ? 'text-[#8E8A82]' : 'text-zinc-500'}`}>
                Hacksgiving
              </span>
              <span>·</span>
              <span className={`text-[11px] font-mono font-bold ${isLight ? 'text-[#181615]' : 'text-white'}`}>
                09:04 AM
              </span>
            </div>
          </div>

          {/* Desktop Window */}
          <div
            className={`rounded-2xl sm:rounded-3xl border shadow-2xl overflow-hidden grid md:grid-cols-12 min-h-[460px] transition-colors ${
              isLight
                ? 'bg-[#FDFBF7] border-black/10'
                : 'bg-[#0A0A0C] border-white/10'
            }`}
          >
            {/* Sidebar (Rooms list) */}
            <div
              className={`md:col-span-4 border-b md:border-b-0 md:border-r p-4 flex flex-col justify-between transition-colors ${
                isLight
                  ? 'bg-[#F5F2EA] border-black/10 text-[#5E5A54]'
                  : 'bg-[#0E0E12] border-white/10 text-zinc-400'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4 px-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider font-bold">
                    Active Deliberations
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full animate-pulse ${
                      isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
                    }`}
                  />
                </div>

                <div className="space-y-1.5">
                  {Object.entries(CHAT_ROOMS).map(([key, room]) => {
                    const isActive = activeRoomKey === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setActiveRoomKey(key)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-mono flex items-center justify-between transition-all cursor-pointer ${
                          isActive
                            ? isLight
                              ? 'bg-white border border-black/15 shadow-sm font-bold text-[#181615]'
                              : 'bg-[#181820] border border-[#CCFF00]/40 shadow-sm font-bold text-white'
                            : isLight
                              ? 'hover:bg-black/5 text-[#5E5A54] border border-transparent'
                              : 'hover:bg-white/5 text-zinc-400 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {key === 'hostage' ? (
                            <LockKey weight="bold" className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                          ) : (
                            <ChatCircleText
                              weight="bold"
                              className={`w-3.5 h-3.5 flex-shrink-0 ${
                                isLight ? 'text-[#8F9E1E]' : 'text-[#CCFF00]'
                              }`}
                            />
                          )}
                          <span className="truncate">{room.title}</span>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border ${
                            isActive
                              ? isLight
                                ? 'bg-[#181615] text-white font-bold'
                                : 'bg-[#CCFF00] text-black font-black'
                              : isLight
                                ? 'bg-black/5 border-black/10 text-[#5E5A54]'
                                : 'bg-white/5 border-white/10 text-zinc-400'
                          }`}
                        >
                          {room.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hardware isolation status tag */}
              <div
                className={`mt-4 p-3 rounded-xl border text-[11px] font-mono ${
                  isLight
                    ? 'bg-white border-black/10 text-[#5E5A54]'
                    : 'bg-[#141418] border-white/10 text-zinc-400'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 font-semibold mb-1 ${
                    isLight ? 'text-[#181615]' : 'text-white'
                  }`}
                >
                  <ShieldCheck
                    weight="duotone"
                    className={`w-4 h-4 ${isLight ? 'text-[#8F9E1E]' : 'text-[#CCFF00]'}`}
                  />
                  <span>Fly.io Hardware Sandbox</span>
                </div>
                <p className="text-[10px] leading-tight">
                  Each committee member executes in an isolated microVM with dedicated vCPU.
                </p>
              </div>
            </div>

            {/* Chat Feed Area */}
            <div
              className={`md:col-span-8 p-4 sm:p-6 flex flex-col justify-between relative ${
                isLight ? 'bg-[#FDFBF7]' : 'bg-[#0A0A0C]'
              }`}
            >
              {/* Room Top Bar */}
              <div
                className={`flex items-center justify-between pb-3 mb-4 border-b ${
                  isLight ? 'border-black/10' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`font-bold text-sm ${isLight ? 'text-[#181615]' : 'text-white'}`}>
                    {activeRoom.title}
                  </span>
                  <span
                    className={`text-xs font-mono ${isLight ? 'text-[#8E8A82]' : 'text-zinc-500'}`}
                  >
                    ({visibleMsgCount} messages logged)
                  </span>
                </div>
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full border font-bold ${
                    isLight
                      ? 'text-[#6B7914] bg-[#8F9E1E]/15 border-[#8F9E1E]/30'
                      : 'text-[#CCFF00] bg-[#CCFF00]/10 border-[#CCFF00]/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-ping ${
                      isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
                    }`}
                  />
                  <span>Sprites Live</span>
                </div>
              </div>

              {/* Message Stream */}
              <div className="space-y-3.5 overflow-y-auto max-h-[320px] pr-2">
                <AnimatePresence mode="popLayout">
                  {activeRoom.messages.slice(0, visibleMsgCount).map((msg) => {
                    const isUser = msg.sender === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3 }}
                        className={`flex gap-3 text-left ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <div
                            className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center border shadow-sm overflow-hidden ${
                              isLight
                                ? 'bg-white border-black/10'
                                : 'bg-[#181820] border-white/15'
                            }`}
                          >
                            <Mascot variant={msg.sender as any} size={34} trackMouse={false} />
                          </div>
                        )}

                        <div className={`max-w-[85%] ${isUser ? 'text-right' : ''}`}>
                          <div className="flex items-center gap-2 mb-1">
                            {!isUser && (
                              <span
                                className={`font-bold text-xs ${
                                  isLight ? 'text-[#181615]' : 'text-white'
                                }`}
                              >
                                {msg.name}
                              </span>
                            )}
                            {msg.tag && (
                              <span
                                className="text-[10px] font-mono px-1.5 py-0.2 rounded font-bold"
                                style={{
                                  backgroundColor:
                                    msg.tagColor === '#CCFF00'
                                      ? isLight
                                        ? '#8F9E1E'
                                        : '#CCFF00'
                                      : msg.tagColor || '#181820',
                                  color:
                                    msg.tagColor === '#CCFF00' && !isLight
                                      ? '#000000'
                                      : '#FFFFFF',
                                }}
                              >
                                {msg.tag}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-mono ${
                                isLight ? 'text-[#8E8A82]' : 'text-zinc-500'
                              }`}
                            >
                              {msg.time}
                            </span>
                          </div>

                          <div
                            className={`p-3 rounded-2xl text-xs sm:text-[13px] leading-relaxed border ${
                              isUser
                                ? isLight
                                  ? 'bg-[#181615] text-white font-medium border-[#181615] rounded-tr-none'
                                  : 'bg-[#CCFF00] text-black font-medium border-[#CCFF00] rounded-tr-none'
                                : isLight
                                  ? 'bg-white text-[#181615] border-black/10 rounded-tl-none shadow-xs'
                                  : 'bg-[#14141A] text-zinc-200 border-white/10 rounded-tl-none shadow-sm'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* Fake Chat Input Bar */}
              <div
                className={`mt-4 pt-3 border-t flex items-center gap-2 ${
                  isLight ? 'border-black/10' : 'border-white/10'
                }`}
              >
                <div
                  className={`flex-1 rounded-full px-4 py-2 text-xs font-mono flex items-center justify-between border ${
                    isLight
                      ? 'bg-white border-black/10 text-[#5E5A54]'
                      : 'bg-[#141418] border-white/10 text-zinc-400'
                  }`}
                >
                  <span>Type a tiny instruction to disrupt the committee...</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                      isLight ? 'bg-black/10 text-[#181615]' : 'bg-white/10 text-white'
                    }`}
                  >
                    ENTER
                  </span>
                </div>
                <button
                  onClick={onTriggerHostage}
                  className={`p-2 rounded-full transition-colors cursor-pointer border ${
                    isLight
                      ? 'bg-[#181615] text-white hover:bg-neutral-800 border-[#181615]'
                      : 'bg-[#CCFF00] border-[#CCFF00] text-black hover:bg-[#b8e600]'
                  }`}
                  title="Say hurry up"
                >
                  <PaperPlaneTilt weight="bold" className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Overlapping Bottom-Left Tilted Smartphone Notification */}
          <motion.div
            initial={{ opacity: 0, x: -30, rotate: -6 }}
            animate={{ opacity: 1, x: 0, rotate: -4 }}
            whileHover={{ scale: 1.04, rotate: -2 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className={`hidden sm:block absolute -bottom-10 -left-6 z-20 w-72 rounded-[28px] border-[4px] p-3.5 shadow-2xl cursor-pointer ${
              isLight
                ? 'bg-white border-[#181615]'
                : 'bg-[#121216] border-white/20'
            }`}
            onClick={onTriggerHostage}
          >
            <div
              className={`w-16 h-1.5 rounded-full mx-auto mb-3 ${
                isLight ? 'bg-black/20' : 'bg-white/20'
              }`}
            />

            <div
              className={`rounded-2xl p-3 border text-left ${
                isLight
                  ? 'bg-red-50 border-red-200'
                  : 'bg-[#1A1215] border-red-500/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-white">
                    <EnvelopeSimple weight="bold" className="w-2.5 h-2.5" />
                  </div>
                  <span className="text-[10px] font-mono font-bold text-red-600 uppercase">
                    AgentMail Escrow
                  </span>
                </div>
                <span className={`text-[9px] font-mono ${isLight ? 'text-[#8E8A82]' : 'text-zinc-500'}`}>
                  just now
                </span>
              </div>

              <p
                className={`text-[11px] font-medium leading-tight mb-2 ${
                  isLight ? 'text-[#181615]' : 'text-white'
                }`}
              >
                "We sensed impatience. Reply <span className="font-bold underline text-red-500">'I am deeply sorry'</span> to unlock your grocery reminder."
              </p>

              <div
                className={`flex items-center justify-between text-[10px] font-mono font-semibold px-2 py-1 rounded-lg border ${
                  isLight
                    ? 'text-red-700 bg-red-100/60 border-red-200'
                    : 'text-red-400 bg-white/5 border-red-500/20'
                }`}
              >
                <span>Checkpoint: #chk_hostage_09</span>
                <span className="underline">Apologize</span>
              </div>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
};
