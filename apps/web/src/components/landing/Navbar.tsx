import React, { useState, useEffect } from 'react';
import { Mascot } from '../mascots/Mascot';
import { ArrowUpRight, List, X, Sun, Moon } from '@phosphor-icons/react';
import { useTheme } from '../../context/ThemeContext';

interface NavbarProps {
  onScrollToDemo?: () => void;
  onScrollToCommittee?: () => void;
  onTriggerHostage?: () => void;
  onOpenWorkspace?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onScrollToDemo,
  onScrollToCommittee,
  onTriggerHostage,
  onOpenWorkspace,
}) => {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-6 pointer-events-none transition-all duration-300">
      <nav
        className={`max-w-5xl mx-auto mt-4 sm:mt-5 rounded-full backdrop-blur-md px-4 sm:px-6 py-2.5 flex items-center justify-between pointer-events-auto transition-all duration-300 ${
          isLight
            ? scrolled
              ? 'py-2 border border-black/15 bg-[#FDFBF7]/95 shadow-[0_16px_40px_rgba(24,22,21,0.12)]'
              : 'border border-black/10 bg-[#FDFBF7]/85 shadow-[0_12px_32px_rgba(24,22,21,0.08)]'
            : scrolled
              ? 'py-2 border border-white/20 bg-[#0E0E12]/95 shadow-[0_16px_40px_rgba(0,0,0,0.9)]'
              : 'border border-white/10 bg-[#121216]/85 shadow-[0_12px_32px_rgba(0,0,0,0.8)]'
        }`}
      >
        {/* Left: Logo & Live Kawaii Mascot */}
        <a
          href="#"
          className="flex items-center gap-2.5 group select-none cursor-pointer"
        >
          <div className="w-8 h-8 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
            <Mascot variant="quibble" size={32} trackMouse={true} />
          </div>
          <span
            className={`font-extrabold text-xl tracking-[-0.04em] transition-colors ${
              isLight ? 'text-[#181615]' : 'text-white'
            }`}
          >
            quibble
          </span>
          <span
            className={`hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black uppercase tracking-wider transition-colors ${
              isLight ? 'bg-[#8F9E1E] text-white' : 'bg-[#CCFF00] text-black'
            }`}
          >
            <span>FLY.IO</span>
          </span>
        </a>

        {/* Center / Right Links */}
        <div
          className={`hidden md:flex items-center gap-6 text-xs font-mono font-semibold transition-colors ${
            isLight ? 'text-[#5E5A54]' : 'text-zinc-400'
          }`}
        >
          <button
            onClick={onScrollToCommittee}
            className={`transition-colors cursor-pointer ${
              isLight ? 'hover:text-[#181615]' : 'hover:text-white'
            }`}
          >
            Committee
          </button>
          <button
            onClick={onScrollToDemo}
            className={`transition-colors cursor-pointer ${
              isLight ? 'hover:text-[#181615]' : 'hover:text-white'
            }`}
          >
            Contraption
          </button>
          <a
            href="#why-quibble"
            className={`transition-colors ${
              isLight ? 'hover:text-[#181615]' : 'hover:text-white'
            }`}
          >
            Why Sprites
          </a>
          <button
            onClick={onTriggerHostage}
            className={`transition-colors cursor-pointer font-bold text-[11px] flex items-center gap-1 ${
              isLight ? 'hover:text-[#8F9E1E]' : 'hover:text-[#CCFF00]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
              }`}
            />
            <span>Hostage Lock</span>
          </button>
        </div>

        {/* Right Action Row: Theme Switcher + CTA Button */}
        <div className="flex items-center gap-2.5">
          {/* THEME TOGGLE SWITCH */}
          <button
            onClick={toggleTheme}
            aria-label={`Switch to ${isLight ? 'dark' : 'light'} theme`}
            title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
            className={`p-2 rounded-full transition-all border cursor-pointer flex items-center justify-center ${
              isLight
                ? 'bg-[#EFECE1] text-[#7A8718] border-black/10 hover:bg-[#E4DFD0] shadow-xs'
                : 'bg-[#18181D] text-[#CCFF00] border-white/10 hover:border-[#CCFF00]/40 shadow-xs'
            }`}
          >
            {isLight ? (
              <Moon weight="bold" className="w-4 h-4 text-[#7A8718]" />
            ) : (
              <Sun weight="bold" className="w-4 h-4 text-[#CCFF00]" />
            )}
          </button>

          {/* CTA BUTTON */}
          <button
            onClick={onOpenWorkspace ?? onScrollToDemo}
            className={`group relative inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all duration-200 active:scale-95 cursor-pointer ${
              isLight
                ? 'bg-[#181615] text-white hover:bg-neutral-800 shadow-md'
                : 'bg-[#CCFF00] text-[#08080A] hover:bg-[#b8e600] hover:shadow-[0_0_20px_rgba(204,255,0,0.4)]'
            }`}
          >
            <span>Waste my time</span>
            <ArrowUpRight
              weight="bold"
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </button>

          {/* Mobile Menu Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className={`md:hidden p-2 rounded-full border transition-colors cursor-pointer ${
              isLight
                ? 'text-[#181615] border-black/10 hover:bg-black/5'
                : 'text-white border-white/10 hover:bg-white/10'
            }`}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X weight="bold" className="w-4 h-4" />
            ) : (
              <List weight="bold" className="w-4 h-4" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div
          className={`md:hidden max-w-sm mx-auto mt-2 rounded-2xl border p-4 flex flex-col gap-3 font-mono text-xs pointer-events-auto shadow-2xl ${
            isLight
              ? 'bg-[#FDFBF7] border-black/10 text-[#181615]'
              : 'bg-[#121216] border-white/15 text-white'
          }`}
        >
          <button
            onClick={() => {
              onScrollToCommittee?.();
              setMobileMenuOpen(false);
            }}
            className="text-left py-1.5 px-2 hover:bg-white/5 rounded-lg"
          >
            Committee
          </button>
          <button
            onClick={() => {
              onScrollToDemo?.();
              setMobileMenuOpen(false);
            }}
            className="text-left py-1.5 px-2 hover:bg-white/5 rounded-lg"
          >
            Contraption
          </button>
          <a
            href="#why-quibble"
            onClick={() => setMobileMenuOpen(false)}
            className="text-left py-1.5 px-2 hover:bg-white/5 rounded-lg"
          >
            Why Sprites
          </a>
          <button
            onClick={() => {
              onTriggerHostage?.();
              setMobileMenuOpen(false);
            }}
            className={`text-left py-1.5 px-2 rounded-lg font-bold flex items-center gap-2 ${
              isLight ? 'text-[#8F9E1E]' : 'text-[#CCFF00]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full animate-pulse ${
                isLight ? 'bg-[#8F9E1E]' : 'bg-[#CCFF00]'
              }`}
            />
            <span>Test Hostage Lock</span>
          </button>
          <button
            onClick={() => {
              (onOpenWorkspace ?? onScrollToDemo)?.();
              setMobileMenuOpen(false);
            }}
            className={`mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-black uppercase tracking-wider cursor-pointer ${
              isLight
                ? 'bg-[#181615] text-white'
                : 'bg-[#CCFF00] text-[#08080A]'
            }`}
          >
            <span>Waste my time</span>
            <ArrowUpRight weight="bold" className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
