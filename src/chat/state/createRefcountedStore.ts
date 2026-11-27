/* createRefcountedStore — the shared module-store shell: a listener set
 * whose native wiring attaches on the first subscribe and detaches on the
 * last. Callers own the snapshot: keep it reference-stable and skip no-op
 * writes before emit. */
export interface RefcountedStore {
  subscribe(listener: () => void): () => void;
  emit(): void;
}

export function createRefcountedStore(attach: () => void, detach: () => void): RefcountedStore {
  const listeners = new Set<() => void>();
  return {
    subscribe(listener) {
      if (listeners.size === 0) attach();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) detach();
      };
    },
    emit() {
      for (const listener of listeners) listener();
    },
  };
}
