/* epochGuard — invalidation for async listener registrations (Tauri event
 * subscribes resolve a Promise<unlisten> some time after the call). One
 * guard per attach: `cancel` invalidates the pending registration (a late
 * resolve unregisters instead of taking the slot) and unwinds the live one. */
export interface EpochGuard {
  isCurrent(): boolean;
  register(promise: Promise<() => void>): void;
  cancel(): void;
}

export function createEpochGuard(): EpochGuard {
  let cancelled = false;
  let unlisten: (() => void) | undefined;
  return {
    isCurrent: () => !cancelled,
    register(promise) {
      promise
        .then((off) => {
          if (cancelled) off();
          else unlisten = off;
        })
        .catch(() => {});
    },
    cancel() {
      cancelled = true;
      unlisten?.();
      unlisten = undefined;
    },
  };
}
