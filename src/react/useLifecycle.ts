/* useLifecycle — the codebase's single "after-mount / on-unmount" primitive.
 *
 * Mechanism: useSyncExternalStore's documented contract — subscribe runs once
 * per mount, the returned unsubscribe runs on unmount, and StrictMode's
 * double-invoked effects replay the pair symmetrically. We never signal store
 * changes, so it never triggers re-renders.
 *
 * The subscribe identity MUST stay stable: React re-subscribes (cleanup +
 * setup replay) whenever the subscribe function identity changes, so the
 * caller's latest setup is read through a ref instead of being captured in
 * the subscribe closure. */
import { useCallback, useRef, useSyncExternalStore } from "react";

const NOOP = () => {};

/** Run `setup` once after mount; its optional return runs once on unmount. */
export function useLifecycle(setup: () => void | (() => void)): void {
  const setupRef = useRef(setup);
  setupRef.current = setup;
  const subscribe = useCallback(() => setupRef.current() ?? NOOP, []);
  useSyncExternalStore(subscribe, () => null, () => null);
}
