/* react/useRenderAdjust — React's sanctioned "adjust state during render"
 * pattern, wrapped once so call sites stay structural: run `adjust` exactly
 * when `key` changes, during the committing render, before children render.
 * `adjust` may call setState on the owning component; the guard makes it
 * StrictMode-safe. */
import { useRef } from "react";

export function useRenderAdjust(key: unknown, adjust: () => void): void {
  const prevRef = useRef(key);
  if (!Object.is(prevRef.current, key)) {
    prevRef.current = key;
    adjust();
  }
}
