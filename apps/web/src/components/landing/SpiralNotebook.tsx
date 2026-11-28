import React from 'react';
import { Mascot } from '../mascots/Mascot';
import { useTheme } from '../../context/ThemeContext';
import {
  CheckCircle,
  Circle,
  Cpu,
  ShieldCheck,
  LockKey,
  ChartLineUp,
  Sparkle,
} from '@phosphor-icons/react';

export const SpiralNotebook: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  // 6 binder rings vertical percentage positions
  const ringOffsets = [15, 30, 45, 60, 75, 88];

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Eyebrow & Stacked Display Headline */}
      <div className="text-left mb-12">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold mb-3 ${
            isLight
              ? 'bg-pink-100 border border-pink-300 text-pink-900'
              : 'bg-[#121216] border border-[#CCFF00]/30 text-[#CCFF00]'
          }`}
        >
          <Sparkle weight="bold" className="w-3.5 h-3.5" />
          <span>How quibble uses Fly.io Sprites</span>
        </div>
        <h2
          className={`text-4xl sm:text-6xl font-extrabold tracking-[-0.04em] leading-[1.02] max-w-3xl ${
            isLight ? 'text-[#181615]' : 'text-white'
          }`}
        >
          Take Fly.io Sprites away and<br />
          there is no committee left
        </h2>
      </div>

      {/* 3-Panel Spiral-Bound Notebook */}
      <div className="relative mb-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch relative">
          {/* PANEL 1: Pink */}
          <div
            className={`rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-xl relative min-h-[460px] text-left overflow-hidden ${
              isLight
                ? 'bg-[#F3789B] text-white'
                : 'bg-gradient-to-b from-[#240A18] to-[#14060E] border border-pink-500/30 text-white'
            }`}
          >
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-pink-200 font-bold block mb-1">
                Fly.io MicroVM Swarm
              </span>
              <h3 className="text-2xl font-extrabold tracking-tight text-white mb-6">
                Isolated Sprites, one per ego
              </h3>

              {/* 3 Frosted Translucent Room Rows */}
              <div className="space-y-3">
                <div
                  className={`rounded-2xl p-3.5 flex items-center justify-between border ${
                    isLight
                      ? 'bg-white/20 border-white/20 text-white'
                      : 'bg-[#1C0D17] border-pink-500/20 text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-white/30 flex items-center justify-center overflow-hidden border border-white/30">
                      <Mascot variant="clause" size={32} trackMouse={false} />
                    </div>
                    <div>
                      <div className="text-xs font-bold font-mono">clause-sprite</div>
                      <div className="text-[10px] opacity-80">Hardware-isolated Linux VM</div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                </div>

                <div
                  className={`rounded-2xl p-3.5 flex items-center justify-between border ${
                    isLight
                      ? 'bg-white/20 border-white/20 text-white'
                      : 'bg-[#1C0D17] border-pink-500/20 text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-white/30 flex items-center justify-center overflow-hidden border border-white/30">
                      <Mascot variant="slouch" size={32} trackMouse={false} />
                    </div>
                    <div>
                      <div className="text-xs font-bold font-mono">slouch-sprite</div>
                      <div className="text-[10px] opacity-80">Sleeps at $0 between fights</div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-emerald-300" />
                </div>

                <div
                  className={`rounded-2xl p-3.5 flex items-center justify-between border ${
                    isLight
                      ? 'bg-white/20 border-white/20 text-white'
                      : 'bg-[#1C0D17] border-pink-500/20 text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-white/30 flex items-center justify-center overflow-hidden border border-white/30">
                      <Mascot variant="dread" size={32} trackMouse={false} />
                    </div>
                    <div>
                      <div className="text-xs font-bold font-mono">dread-sprite</div>
                      <div className="text-[10px] opacity-80">100GB disk for dramatic memos</div>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-purple-300" />
                </div>
              </div>
            </div>

            {/* Bottom Micro Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-6 border-t border-white/20 text-[10px] font-mono font-semibold">
              <span className="px-3 py-1 rounded-full bg-white/20 border border-white/30">
                Firecracker microVMs
              </span>
              <span className="px-3 py-1 rounded-full bg-white/20 border border-white/30">
                ~12ms warm wake
              </span>
            </div>
          </div>

          {/* PANEL 2: Mustard Gold */}
          <div
            className={`rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-xl relative min-h-[460px] text-left overflow-hidden ${
              isLight
                ? 'bg-[#F2C53D] text-[#181615]'
                : 'bg-gradient-to-b from-[#221B05] to-[#120F03] border border-[#CCFF00]/30 text-white'
            }`}
          >
            <div>
              <span
                className={`text-[11px] font-mono uppercase tracking-wider font-bold block mb-1 ${
                  isLight ? 'text-[#181615]/70' : 'text-[#CCFF00]'
                }`}
              >
                Verified Contraption
              </span>
              <h3 className="text-2xl font-extrabold tracking-tight mb-6">
                8 connectors, 8 receipts
              </h3>

              {/* Crisp Vertical Checklist */}
              <div className="space-y-3 font-mono text-xs font-medium">
                <div
                  className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                    isLight
                      ? 'bg-black/5 border-black/10'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <CheckCircle
                    weight="fill"
                    className={`w-5 h-5 flex-shrink-0 ${
                      isLight ? 'text-[#181615]' : 'text-[#CCFF00]'
                    }`}
                  />
                  <span className="font-bold">AgentMail intake received</span>
                </div>

                <div
                  className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                    isLight
                      ? 'bg-black/5 border-black/10'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <CheckCircle
                    weight="fill"
                    className={`w-5 h-5 flex-shrink-0 ${
                      isLight ? 'text-[#181615]' : 'text-[#CCFF00]'
                    }`}
                  />
                  <span className="font-bold">Ollama committee debate</span>
                </div>

                <div
                  className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                    isLight
                      ? 'bg-black/5 border-black/10'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <CheckCircle
                    weight="fill"
                    className={`w-5 h-5 flex-shrink-0 ${
                      isLight ? 'text-[#181615]' : 'text-[#CCFF00]'
                    }`}
                  />
                  <span className="font-bold">Pinecone precedent check</span>
                </div>

                <div
                  className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                    isLight
                      ? 'bg-black/5 border-black/10'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <CheckCircle
                    weight="fill"
                    className={`w-5 h-5 flex-shrink-0 ${
                      isLight ? 'text-[#181615]' : 'text-[#CCFF00]'
                    }`}
                  />
                  <span className="font-bold">GitHub issue notarized</span>
                </div>

                <div
                  className={`flex items-center gap-3 p-2.5 rounded-xl border opacity-70 ${
                    isLight
                      ? 'bg-white/60 border-black/15 text-[#5E5A54]'
                      : 'bg-white/5 border-white/10 text-[#8E8E98]'
                  }`}
                >
                  <Circle weight="bold" className="w-5 h-5 flex-shrink-0" />
                  <span>Box memo + final email</span>
                </div>
              </div>
            </div>

            <div
              className={`flex items-center justify-between text-[11px] font-mono pt-6 border-t font-bold ${
                isLight ? 'border-black/10' : 'border-white/10'
              }`}
            >
              <span>Hops Verified: 8/8</span>
              <span className={isLight ? 'text-emerald-800' : 'text-[#CCFF00]'}>
                100% Cryptographic Trail
              </span>
            </div>
          </div>

          {/* PANEL 3: Royal Purple */}
          <div
            className={`rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-xl relative min-h-[460px] text-left overflow-hidden ${
              isLight
                ? 'bg-[#6742D6] text-white'
                : 'bg-gradient-to-b from-[#180A28] to-[#0D0517] border border-purple-500/30 text-white'
            }`}
          >
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-white/80 font-bold block mb-1">
                Connector Gateway
              </span>
              <h3 className="text-2xl font-extrabold tracking-tight text-white mb-6">
                Zero secrets on the box
              </h3>

              {/* Chat Exchange */}
              <div className="space-y-3 text-xs leading-relaxed">
                <div
                  className={`rounded-2xl rounded-tl-none p-3.5 border ${
                    isLight
                      ? 'bg-white/15 border-white/20 text-white'
                      : 'bg-[#120B20] border-purple-500/20 text-white'
                  }`}
                >
                  <div className="text-[10px] font-mono text-emerald-300 font-bold mb-1">
                    @slouch-sprite:
                  </div>
                  <p className="font-mono text-[11px]">
                    @clause I checked /etc/env for API keys. Nothing is here.
                  </p>
                </div>

                <div
                  className={`rounded-2xl rounded-tr-none p-3.5 shadow-md ml-4 border ${
                    isLight
                      ? 'bg-white text-[#181615] border-black/10'
                      : 'bg-[#1F1235] text-white border-purple-400/30'
                  }`}
                >
                  <div
                    className={`text-[10px] font-mono font-bold mb-1 ${
                      isLight ? 'text-[#7A8718]' : 'text-[#CCFF00]'
                    }`}
                  >
                    @quibble (Chair):
                  </div>
                  <p className="font-medium text-xs">
                    Credentials live in the Fly Connector Gateway. Nice try.
                  </p>
                </div>

                <div className="bg-white/15 rounded-xl px-3 py-1.5 inline-block text-[11px] font-mono text-white/90">
                  slouch: rude
                </div>
              </div>
            </div>

            <div className="text-[10px] font-mono text-white/70 pt-6 border-t border-white/20">
              Box, GitHub, & Ollama keys never land inside customer microVMs.
            </div>
          </div>
        </div>

        {/* THE SPIRAL BINDER RINGS (DESKTOP ONLY) */}
        <div className="hidden lg:block absolute inset-0 pointer-events-none">
          {ringOffsets.map((pct, i) => (
            <React.Fragment key={`rings-${i}`}>
              <div
                className="absolute z-20 flex items-center justify-between"
                style={{
                  top: `${pct}%`,
                  left: 'calc(33.333% - 20px)',
                  width: '40px',
                }}
              >
                <span className={`w-2.5 h-2.5 rounded-full -ml-1 flex-shrink-0 ${isLight ? 'bg-black/35' : 'bg-black'}`} />
                <span
                  className={`w-9 h-3 rounded-full border ${
                    isLight
                      ? 'bg-[#FDFBF7] shadow-[0_2px_5px_rgba(0,0,0,0.25)] border-black/10'
                      : 'bg-[#2A2A32] shadow-[0_2px_8px_rgba(0,0,0,0.6)] border-white/20'
                  }`}
                />
                <span className={`w-2.5 h-2.5 rounded-full -mr-1 flex-shrink-0 ${isLight ? 'bg-black/35' : 'bg-black'}`} />
              </div>

              <div
                className="absolute z-20 flex items-center justify-between"
                style={{
                  top: `${pct}%`,
                  left: 'calc(66.666% - 20px)',
                  width: '40px',
                }}
              >
                <span className={`w-2.5 h-2.5 rounded-full -ml-1 flex-shrink-0 ${isLight ? 'bg-black/35' : 'bg-black'}`} />
                <span
                  className={`w-9 h-3 rounded-full border ${
                    isLight
                      ? 'bg-[#FDFBF7] shadow-[0_2px_5px_rgba(0,0,0,0.25)] border-black/10'
                      : 'bg-[#2A2A32] shadow-[0_2px_8px_rgba(0,0,0,0.6)] border-white/20'
                  }`}
                />
                <span className={`w-2.5 h-2.5 rounded-full -mr-1 flex-shrink-0 ${isLight ? 'bg-black/35' : 'bg-black'}`} />
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 4 ARCHITECTURAL RULE CARDS DIRECTLY BELOW THE NOTEBOOK */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
        <div
          className={`rounded-2xl p-5 shadow-sm border-t-4 border-t-pink-500 flex flex-col justify-between border ${
            isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#121216] border-white/10 text-white'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Cpu weight="duotone" className="w-5 h-5 text-pink-500" />
              <h4 className="font-bold text-sm">Hardware isolation</h4>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'}`}>
              Every personality runs in its own Fly Sprite so they cannot delete each other's files.
            </p>
          </div>
          <span className={`text-[10px] font-mono mt-3 ${isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'}`}>
            Firecracker Linux
          </span>
        </div>

        <div
          className={`rounded-2xl p-5 shadow-sm border-t-4 flex flex-col justify-between border ${
            isLight
              ? 'bg-white border-black/10 border-t-[#F2C53D] text-[#181615]'
              : 'bg-[#121216] border-white/10 border-t-[#CCFF00] text-white'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck
                weight="duotone"
                className={`w-5 h-5 ${isLight ? 'text-amber-500' : 'text-[#CCFF00]'}`}
              />
              <h4 className="font-bold text-sm">Connector gateway</h4>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'}`}>
              Ollama, Pinecone, Box, GitHub, and AgentMail run with zero API keys inside any VM.
            </p>
          </div>
          <span className={`text-[10px] font-mono mt-3 ${isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'}`}>
            Vault Tokens
          </span>
        </div>

        <div
          className={`rounded-2xl p-5 shadow-sm border-t-4 border-t-purple-500 flex flex-col justify-between border ${
            isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#121216] border-white/10 text-white'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <LockKey weight="duotone" className="w-5 h-5 text-purple-500" />
              <h4 className="font-bold text-sm">Checkpoint hostages</h4>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'}`}>
              Tell them to hurry up and they snapshot your workspace until you send an apology.
            </p>
          </div>
          <span className={`text-[10px] font-mono mt-3 ${isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'}`}>
            Live Memory Dumps
          </span>
        </div>

        <div
          className={`rounded-2xl p-5 shadow-sm border-t-4 border-t-emerald-500 flex flex-col justify-between border ${
            isLight ? 'bg-white border-black/10 text-[#181615]' : 'bg-[#121216] border-white/10 text-white'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <ChartLineUp weight="duotone" className="w-5 h-5 text-emerald-500" />
              <h4 className="font-bold text-sm">Absurdity telemetry</h4>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-[#5E5A54]' : 'text-[#8E8E98]'}`}>
              Every run proves 8 verified connector hops vs. the 1 simple call it refused to make.
            </p>
          </div>
          <span className={`text-[10px] font-mono mt-3 ${isLight ? 'text-[#8E8A82]' : 'text-[#8E8E98]'}`}>
            Verified Receipts
          </span>
        </div>
      </div>
    </section>
  );
};
