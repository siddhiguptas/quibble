import type { CommitteePhase } from "@quibble/shared";

const ALLOWED_TRANSITIONS: Readonly<Record<CommitteePhase, readonly CommitteePhase[]>> = {
  idle: ["convening", "failed"],
  convening: ["debating", "hostage_locked", "failed"],
  debating: ["secret_audit", "linux_verification", "voting", "hostage_locked", "failed"],
  secret_audit: ["debating", "linux_verification", "hostage_locked", "failed"],
  linux_verification: ["voting", "hostage_locked", "failed"],
  voting: ["dispatching_chain", "completed", "hostage_locked", "failed"],
  dispatching_chain: ["completed", "hostage_locked", "failed"],
  completed: ["hostage_locked"],
  hostage_locked: ["dispatching_chain", "completed", "restored", "failed"],
  restored: [],
  failed: [],
};

export class InvalidPhaseTransitionError extends Error {
  readonly from: CommitteePhase;
  readonly to: CommitteePhase;

  constructor(from: CommitteePhase, to: CommitteePhase) {
    super(`Illegal committee phase transition from "${from}" to "${to}"`);
    this.name = "InvalidPhaseTransitionError";
    this.from = from;
    this.to = to;
  }
}

export function canTransitionPhase(from: CommitteePhase, to: CommitteePhase): boolean {
  if (from === to) {
    return true;
  }
  const allowed = ALLOWED_TRANSITIONS[from];
  return allowed.includes(to);
}

export function transitionPhase(from: CommitteePhase, to: CommitteePhase): CommitteePhase {
  if (!canTransitionPhase(from, to)) {
    throw new InvalidPhaseTransitionError(from, to);
  }
  return to;
}
