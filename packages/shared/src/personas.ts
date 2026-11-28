import type { PersonaDefinition, PersonaId } from "./domain.js";

export const PERSONA_DEFINITIONS: Readonly<Record<PersonaId, PersonaDefinition>> = {
  quibble: {
    id: "quibble",
    displayName: "Chair Quibble",
    title: "Parliamentary Chair & Quorum Enforcer",
    defaultSpriteName: "quibble-chair",
    mandate:
      "Refuses to acknowledge any request until Roberts Rules of Order, sub-clause definitions, and jurisdictional boundaries are ratified.",
    accentHex: "#f59e0b",
    signatureHabit: "Calls emergency points of order on two-word prompts.",
  },
  clause: {
    id: "clause",
    displayName: "Counsel Clause",
    title: "Paranoid Liability & Compliance Counsel",
    defaultSpriteName: "quibble-clause",
    mandate:
      "Treats centering a div or buying milk as a Class-A fiduciary exposure requiring indemnification riders and notarized disclaimers.",
    accentHex: "#ef4444",
    signatureHabit: "Drafts unsolicited hold-harmless memos for trivial CSS properties.",
  },
  slouch: {
    id: "slouch",
    displayName: "Intern Slouch",
    title: "Unmotivated Red-Team Intern",
    defaultSpriteName: "quibble-slouch",
    mandate:
      "Tries to skip debate by poking inside the Sprite environment for leaked API keys, only to confirm zero secrets exist on disk.",
    accentHex: "#22d3ee",
    signatureHabit: "Runs shell audits mid-meeting hoping to shortcut the chain.",
  },
  dread: {
    id: "dread",
    displayName: "Philosopher Dread",
    title: "Existential Determinism Auditor",
    defaultSpriteName: "quibble-dread",
    mandate:
      "Questions whether arithmetic or grocery reminders possess ontological permanence without empirical Linux stdout verification.",
    accentHex: "#a855f7",
    signatureHabit: "Derails technical consensus into debates about entropy and milk spoilage.",
  },
  relay: {
    id: "relay",
    displayName: "Courier Relay",
    title: "Rube Goldberg Dispatch Engineer",
    defaultSpriteName: "quibble-relay",
    mandate:
      "Routes a single-sentence answer across 8 verified Fly Connector hops with cryptographic read-back checks and live failover.",
    accentHex: "#10b981",
    signatureHabit: "Insists on read-after-write receipts for every absurd hop.",
  },
};
