import { useRef } from "react";
import { LenisProvider } from "../components/landing/LenisProvider.js";
import { Navbar } from "../components/landing/Navbar.js";
import { HeroSection } from "../components/landing/HeroSection.js";
import { InteractiveDemo } from "../components/landing/InteractiveDemo.js";
import { CommitteeCards } from "../components/landing/CommitteeCards.js";
import { WhyQuibbleBento } from "../components/landing/WhyQuibbleBento.js";
import { SpiralNotebook } from "../components/landing/SpiralNotebook.js";
import { TimelineScrubber } from "../components/landing/TimelineScrubber.js";
import { EverywhereHighlightCards } from "../components/landing/EverywhereHighlightCards.js";
import { FaqAccordion } from "../components/landing/FaqAccordion.js";
import { FooterReference } from "../components/landing/FooterReference.js";
import { useTheme } from "../context/ThemeContext.js";
import { useRouter } from "../lib/router.js";

export function LandingPage() {
  const { theme } = useTheme();
  const { navigate } = useRouter();
  const demoRef = useRef<HTMLDivElement | null>(null);
  const committeeRef = useRef<HTMLDivElement | null>(null);

  const openWorkspace = (): void => {
    navigate("/app");
  };

  const scrollToDemo = (): void => {
    demoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToCommittee = (): void => {
    committeeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const triggerHostageDemo = (): void => {
    demoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("trigger-quibble-hostage"));
    }, 450);
  };

  return (
    <LenisProvider>
      <div
        className={`min-h-screen transition-colors duration-300 selection:bg-[#CCFF00] selection:text-black ${
          theme === "light"
            ? "bg-[#F7F4EB] text-[#181615]"
            : "bg-[#08080A] text-white"
        }`}
      >
        <Navbar
          onScrollToDemo={scrollToDemo}
          onScrollToCommittee={scrollToCommittee}
          onTriggerHostage={triggerHostageDemo}
          onOpenWorkspace={openWorkspace}
        />

        <main className="overflow-x-hidden">
          <HeroSection
            onAssignTask={scrollToDemo}
            onMeetCommittee={scrollToCommittee}
            onTriggerHostage={triggerHostageDemo}
          />

          <div ref={demoRef}>
            <InteractiveDemo />
          </div>

          <div ref={committeeRef}>
            <CommitteeCards />
          </div>

          <WhyQuibbleBento />

          <SpiralNotebook />

          <TimelineScrubber />

          <EverywhereHighlightCards />

          <FaqAccordion />
        </main>

        <FooterReference
          onScrollToDemo={scrollToDemo}
          onOpenWorkspace={openWorkspace}
        />
      </div>
    </LenisProvider>
  );
}
