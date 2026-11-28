import type { QuibbleSSEEvent } from "@quibble/shared";
import type { SqliteStateStore } from "../infrastructure/persistence/SqliteStateStore.js";

export type RunEventListener = (event: QuibbleSSEEvent) => void;

export class RunEventBus {
  private readonly store: SqliteStateStore;
  private readonly runListeners = new Map<string, Set<RunEventListener>>();
  private readonly globalListeners = new Set<RunEventListener>();
  private readonly hurryUpSignals = new Map<string, string>();

  constructor(store: SqliteStateStore) {
    this.store = store;
  }

  emit(event: QuibbleSSEEvent): void {
    if ("runId" in event && typeof event.runId === "string") {
      this.store.appendRunEvent(event.runId, event);
      const listeners = this.runListeners.get(event.runId);
      if (listeners) {
        for (const listener of listeners) {
          listener(event);
        }
      }
    }

    for (const listener of this.globalListeners) {
      listener(event);
    }
  }

  subscribeRun(runId: string, listener: RunEventListener): () => void {
    let set = this.runListeners.get(runId);
    if (!set) {
      set = new Set<RunEventListener>();
      this.runListeners.set(runId, set);
    }
    set.add(listener);
    return () => {
      const current = this.runListeners.get(runId);
      if (!current) {
        return;
      }
      current.delete(listener);
      if (current.size === 0) {
        this.runListeners.delete(runId);
      }
    };
  }

  subscribeAll(listener: RunEventListener): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  requestMidRunHurryUp(runId: string, reason: string): void {
    this.hurryUpSignals.set(runId, reason);
  }

  consumeHurryUpRequest(runId: string): string | null {
    const reason = this.hurryUpSignals.get(runId) ?? null;
    if (reason !== null) {
      this.hurryUpSignals.delete(runId);
    }
    return reason;
  }

  peekHurryUpRequest(runId: string): string | null {
    return this.hurryUpSignals.get(runId) ?? null;
  }
}
