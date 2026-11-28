import React, { useRef, useState } from 'react';
import { LenisProvider } from './components/LenisProvider';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { InteractiveDemo } from './components/InteractiveDemo';
import { WhyQuibbleBento } from './components/WhyQuibbleBento';
import { CommitteeCards } from './components/CommitteeCards';
import { TimelineScrubber } from './components/TimelineScrubber';
import { SpiralNotebook } from './components/SpiralNotebook';
import { EverywhereHighlightCards } from './components/EverywhereHighlightCards';
import { FaqAccordion } from './components/FaqAccordion';
import { FooterReference } from './components/FooterReference';

const AppContent: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [forcedHostage, setForcedHostage] = useState<boolean>(false);

  const demoRef = useRef<HTMLDivElement>(null);
  const committeeRef = useRef<HTMLDivElement>(null);

  const scrollToDemo = () => {
    demoRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToCommittee = () => {
    committeeRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const triggerHostageLock = () => {
    setForcedHostage(true);
    demoRef.current?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => setForcedHostage(false), 500);
  };

  return (
    <LenisProvider>
      <div
        className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${
          isLight
            ? 'bg-[#F7F4EB] text-[#181615] selection:bg-[#8F9E1E]/25 selection:text-[#181615]'
            : 'bg-[#08080A] text-white selection:bg-[#CCFF00]/25 selection:text-white'
        }`}
      >
        {/* Section 1: Floating Pill Navbar with Theme Switcher */}
        <Navbar
          onScrollToDemo={scrollToDemo}
          onScrollToCommittee={scrollToCommittee}
          onTriggerHostage={triggerHostageLock}
        />

        {/* Section 2: Hero Section */}
        <HeroSection
          onAssignTask={scrollToDemo}
          onMeetCommittee={scrollToCommittee}
          onTriggerHostage={triggerHostageLock}
        />

        {/* Section 3: "Quibble in Three Overcomplicated Steps" Interactive Demo Card */}
        <div ref={demoRef}>
          <InteractiveDemo forcedHostage={forcedHostage} />
        </div>

        {/* Section 4: Asymmetric Bento Grid ("Why quibble") */}
        <WhyQuibbleBento onTriggerHostage={triggerHostageLock} />

        {/* Section 5: "Meet the Committee" Concentric Ripple Cards */}
        <div ref={committeeRef} id="committee">
          <CommitteeCards />
        </div>

        {/* Section 6: Interactive "40 Minutes to Buy Milk" Timeline Scrubber */}
        <TimelineScrubber />

        {/* Section 7: The Spiral-Bound Notebook ("Built on Fly.io Sprites") & Rule Cards */}
        <SpiralNotebook />

        {/* Section 8: Dual Highlight Cards ("Everywhere you complain") & Legend Bar */}
        <EverywhereHighlightCards />

        {/* Section 9: Clean FAQ Accordion */}
        <FaqAccordion />

        {/* Section 10: Reference-Style Comic Hero Footer with Sawtooth Divider, Dynamic Mascot & Wordmark */}
        <FooterReference onScrollToDemo={scrollToDemo} />
      </div>
    </LenisProvider>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;
