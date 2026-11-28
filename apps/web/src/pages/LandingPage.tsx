import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  CheckCircle,
  Cpu,
  Fire,
  Gavel,
  Link as LinkIcon,
  LockSimple,
  ShieldCheck,
  Sparkle,
  TerminalWindow,
} from "@phosphor-icons/react";
import { PERSONA_DEFINITIONS, PERSONA_IDS, type PersonaId } from "@quibble/shared";
import Lenis from "lenis";
import { Mascot } from "../components/Mascot.js";
import { RouterLink, useRouter } from "../lib/router.js";

const CONNECTORS_SHOWCASE = [
  { name: "AgentMail Intake", role: "Certifies auditable docket intake", badge: "First-party" },
  { name: "Groq + OpenRouter", role: "120B debate + Ollama & OpenRouter failover", badge: "Multi-LLM" },
  { name: "Pinecone", role: "Persistent user grudge memory", badge: "Custom API" },
  { name: "GitHub Issues", role: "Opens & closes public record dockets", badge: "OAuth" },
  { name: "GitHub Gists", role: "Notarizes 1-page committee memos", badge: "OAuth" },
  { name: "Slack Bot", role: "Broadcasts executive committee decrees", badge: "Bot OAuth" },
  { name: "Slack User", role: "Independently audits channel history", badge: "User OAuth" },
  { name: "AgentMail Deliver", role: "Emails 1-line verdict & seals issue", badge: "First-party" },
] as const;

const SAMPLE_PROMPTS = [
  { label: "Center a div", colorClass: "bg-[var(--quibble-butter)]/35", impatient: false },
  { label: "Remind me to buy milk", colorClass: "bg-[var(--quibble-mint)]/55", impatient: false },
  { label: "What is 2 + 2?", colorClass: "bg-[var(--quibble-periwinkle)]/55", impatient: false },
  { label: "Hurry up and pick lunch", colorClass: "bg-[var(--quibble-blush)]/75", impatient: true },
] as const;

export function LandingPage() {
  const { navigate } = useRouter();
  const [heroPrompt, setHeroPrompt] = useState("");
  const [activePersona, setActivePersona] = useState<PersonaId>("quibble");

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    let rafId = 0;

    const raf = (time: number): void => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const launchWorkspace = (promptText?: string): void => {
    const trimmed = promptText?.trim();
    if (trimmed) {
      navigate(`/app?prompt=${encodeURIComponent(trimmed)}&autorun=1`);
      return;
    }
    navigate("/app");
  };

  const handleHeroSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    launchWorkspace(heroPrompt || "What is 2 + 2?");
  };

  const focusedSpec = PERSONA_DEFINITIONS[activePersona];

  return (
    <div className="min-h-dvh bg-[var(--quibble-canvas)] text-[var(--quibble-ink)]">
      {/* Sticky Minimal Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--quibble-border)] bg-[var(--quibble-canvas)]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <RouterLink to="/" className="flex items-center gap-2.5 no-underline text-inherit">
            <Mascot persona="quibble" size={34} />
            <span className="text-xl font-extrabold tracking-tight">quibble</span>
            <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-2.5 py-0.5 text-xs text-[var(--quibble-muted)]">
              Fly.io Hacksgiving
            </span>
          </RouterLink>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm text-[var(--quibble-muted)]">
            <a href="#cast" className="hover:text-[var(--quibble-ink)] transition-colors no-underline text-inherit">
              Committee Cast
            </a>
            <a href="#proof" className="hover:text-[var(--quibble-ink)] transition-colors no-underline text-inherit">
              Zero-Secret Proof
            </a>
            <a href="#connectors" className="hover:text-[var(--quibble-ink)] transition-colors no-underline text-inherit">
              8-Hop Chain
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => launchWorkspace()}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--quibble-ink)] px-4 py-2 text-sm font-medium text-[var(--quibble-ivory)] shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              <span>Open Workspace</span>
              <ArrowRight size={15} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden px-5 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="mx-auto max-w-4xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-3.5 py-1.5 text-xs font-medium text-[var(--quibble-muted)] mb-6">
              <ShieldCheck size={16} weight="duotone" className="text-[var(--quibble-cobalt)]" aria-hidden="true" />
              <span>Hardware-Isolated Firecracker Sprites · Zero API Keys on Disk</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl leading-[1.06] mb-5">
              Why answer in{" "}
              <span className="font-serif-italic font-normal">two seconds</span>{" "}
              when five Sprites can{" "}
              <span className="font-serif-italic font-normal">overthink</span> it?
            </h1>

            <p className="mx-auto max-w-2xl text-base sm:text-lg text-[var(--quibble-muted)] mb-9">
              Give quibble any trivial chore. Five isolated Fly.io microVMs argue across
              rounds, prove zero secrets exist on disk, verify arithmetic in Linux Python,
              and route your 1-line answer across 8 notarized Fly Connectors.
            </p>

            {/* Interactive Prompt Launcher */}
            <form onSubmit={handleHeroSubmit} className="mx-auto max-w-2xl mb-5">
              <div className="composer-halo">
                <div className="flex items-center gap-2 rounded-[22px] bg-[var(--quibble-paper)] p-2 pl-5">
                  <label htmlFor="hero-prompt" className="sr-only">
                    Enter a trivial task for the committee
                  </label>
                  <input
                    id="hero-prompt"
                    type="text"
                    value={heroPrompt}
                    onChange={(e) => setHeroPrompt(e.target.value)}
                    placeholder="Ask something trivially simple (or tell them to hurry up)..."
                    className="min-w-0 flex-1 bg-transparent text-sm sm:text-base text-[var(--quibble-ink)] placeholder:text-[var(--quibble-muted)]/75 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Convene committee on this task"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--quibble-ink)] text-[var(--quibble-paper)] transition-transform hover:scale-105 cursor-pointer"
                  >
                    <ArrowUp size={18} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>

            {/* Starter Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mb-14">
              {SAMPLE_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => launchWorkspace(item.label)}
                  className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--quibble-border)] ${item.colorClass} px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--quibble-ink)] transition-transform hover:-translate-y-0.5 cursor-pointer`}
                >
                  {item.impatient ? (
                    <Fire size={14} weight="duotone" className="text-[#c8325f]" aria-hidden="true" />
                  ) : (
                    <Sparkle size={14} weight="duotone" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Interactive Council Preview Strip */}
            <div id="cast" className="quibble-panel p-6 sm:p-8 text-left">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <span className="text-xs font-mono-code uppercase tracking-wider text-[var(--quibble-muted)]">
                    Interactive Quorum Roster
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold mt-1">
                    Five Sprites, zero consensus
                  </h2>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--quibble-mint)]/55 px-3 py-1 text-xs font-medium">
                  <span className="h-2 w-2 rounded-full bg-[#15803d] pulse-mint" aria-hidden="true" />
                  Move cursor to track eyes
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
                {PERSONA_IDS.map((id) => {
                  const def = PERSONA_DEFINITIONS[id];
                  const selected = activePersona === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActivePersona(id)}
                      onMouseEnter={() => setActivePersona(id)}
                      className={`flex flex-col items-center rounded-2xl border p-3.5 text-center transition-all cursor-pointer ${
                        selected
                          ? "border-[var(--quibble-ink)] bg-[var(--quibble-ivory)] shadow-sm"
                          : "border-[var(--quibble-border)] bg-[var(--quibble-paper)] hover:bg-[var(--quibble-ivory)]"
                      }`}
                    >
                      <Mascot
                        persona={id}
                        size={56}
                        mood={id === "dread" ? "offended" : "idle"}
                      />
                      <span className="mt-2 text-sm font-bold">{def.displayName}</span>
                      <span className="text-[11px] font-mono-code text-[var(--quibble-muted)]">
                        {def.defaultSpriteName}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{focusedSpec.displayName}</span>
                    <span className="text-xs text-[var(--quibble-cobalt)] font-medium">
                      {focusedSpec.title}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--quibble-muted)] mt-1">
                    {focusedSpec.mandate}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--quibble-border)] bg-[var(--quibble-paper)] px-3 py-1 text-xs font-mono-code text-[var(--quibble-muted)]">
                  {focusedSpec.defaultSpriteName}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Architectural Pillars */}
        <section id="proof" className="px-5 pb-16">
          <div className="mx-auto max-w-6xl grid gap-5 md:grid-cols-3">
            <article className="quibble-ivory-panel p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--quibble-periwinkle)]/70">
                <Cpu size={20} weight="duotone" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold mb-2">Multi-Sprite Deliberation</h2>
              <p className="text-sm text-[var(--quibble-muted)]">
                Each committee member wakes its own Firecracker microVM, logs real OS
                hostname and PID telemetry, writes dissenting Markdown memos, and runs an
                over-engineered Python verification script before voting.
              </p>
            </article>

            <article className="quibble-ivory-panel p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--quibble-mint)]/70">
                <TerminalWindow size={20} weight="duotone" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold mb-2">Weaponized Zero-Secret Proof</h2>
              <p className="text-sm text-[var(--quibble-muted)]">
                Mid-debate, Intern Slouch tries to steal API keys from env and dotfiles
                inside the Sprite. Every external call routes through Fly Gateway with zero
                auth headers and zero secrets on disk.
              </p>
            </article>

            <article className="quibble-ivory-panel p-6">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--quibble-blush)]">
                <LockSimple size={20} weight="duotone" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold mb-2">Real Hostage Mode & Checkpoints</h2>
              <p className="text-sm text-[var(--quibble-muted)]">
                Rush the committee and they encrypt the verdict with AES-256-GCM, snapshot
                the Sprite filesystem, and demand a 70/100 sincerity apology—or restore the
                VM checkpoint on refusal.
              </p>
            </article>
          </div>
        </section>

        {/* 8-Hop Connector Chain Section */}
        <section id="connectors" className="px-5 pb-20">
          <div className="mx-auto max-w-6xl quibble-panel p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-mono-code uppercase tracking-wider text-[var(--quibble-cobalt)]">
                  <LinkIcon size={14} weight="bold" aria-hidden="true" />
                  <span>Write -&gt; Read-Back Verified</span>
                </div>
                <h2 className="text-2xl font-bold mt-1">
                  8 Fly Connectors for one sentence
                </h2>
              </div>
              <button
                type="button"
                onClick={() => launchWorkspace("Center a div")}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--quibble-border-strong)] bg-[var(--quibble-ivory)] px-4 py-2 text-sm font-medium hover:bg-[var(--quibble-butter)]/35 transition-colors cursor-pointer"
              >
                <Gavel size={16} weight="duotone" aria-hidden="true" />
                <span>Run Live 8-Hop Demo</span>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CONNECTORS_SHOWCASE.map((connector, index) => (
                <div
                  key={connector.name}
                  className="rounded-2xl border border-[var(--quibble-border)] bg-[var(--quibble-ivory)] p-4"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono-code text-[var(--quibble-muted)]">
                      HOP 0{index + 1}
                    </span>
                    <span className="rounded-full bg-[var(--quibble-paper)] border border-[var(--quibble-border)] px-2 py-0.5 text-[11px] font-medium">
                      {connector.badge}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm">{connector.name}</h3>
                  <p className="text-xs text-[var(--quibble-muted)] mt-1">{connector.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--quibble-border)] bg-[var(--quibble-ivory)] px-5 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-[var(--quibble-muted)]">
          <div className="flex items-center gap-2">
            <CheckCircle size={15} weight="duotone" className="text-[#15803d]" aria-hidden="true" />
            <span>quibble · Built for Fly.io Hacksgiving on persistent Sprites</span>
          </div>
          <RouterLink
            to="/app"
            className="font-medium text-[var(--quibble-cobalt)] hover:underline no-underline"
          >
            Enter Committee Workspace
          </RouterLink>
        </div>
      </footer>
    </div>
  );
}
