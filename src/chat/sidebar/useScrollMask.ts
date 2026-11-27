/* Four-state data attribute for the 24px scroll fade mask; rAF-scheduled. */
import { useCallback, useRef, useSyncExternalStore } from "react";

export type ScrollMask = "none" | "top" | "bottom" | "both";

function computeMask(el: HTMLElement): ScrollMask {
  const scrollable = el.scrollHeight > el.clientHeight + 1;
  const top = el.scrollTop > 1;
  const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  return !scrollable ? "none" : top && bottom ? "both" : top ? "top" : bottom ? "bottom" : "none";
}

class ScrollTracker {
  private listeners = new Set<() => void>();
  private raf = 0;
  private mask: ScrollMask = "none";

  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => this.listeners.delete(notify);
  };

  getSnapshot = (): ScrollMask => this.mask;

  attach = (el: HTMLElement): (() => void) => {
    const update = () => {
      this.raf = 0;
      const next = computeMask(el);
      if (next === this.mask) return;
      this.mask = next;
      for (const listener of this.listeners) listener();
    };
    const schedule = () => {
      if (!this.raf) this.raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", schedule);
      ro.disconnect();
      if (this.raf) cancelAnimationFrame(this.raf);
    };
  };
}

export function useScrollMask(): { setRef: (el: HTMLDivElement | null) => void; mask: ScrollMask } {
  const trackerRef = useRef<ScrollTracker | null>(null);
  if (trackerRef.current === null) trackerRef.current = new ScrollTracker();
  const tracker = trackerRef.current;
  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      return tracker.attach(el);
    },
    [tracker],
  );
  const mask = useSyncExternalStore(tracker.subscribe, tracker.getSnapshot);
  return { setRef, mask };
}
