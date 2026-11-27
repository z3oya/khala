import { useCallback, useRef, useSyncExternalStore } from "react";
import { useLifecycle } from "../../react/useLifecycle";

interface Bucket {
  count: number;
  timer: number;
  ms: number;
  listeners: Set<() => void>;
}

const buckets = new Map<number, Bucket>();

function acquireBucket(intervalMs: number): Bucket {
  const existing = buckets.get(intervalMs);
  if (existing) {
    existing.count += 1;
    return existing;
  }
  const bucket: Bucket = { count: 1, timer: 0, ms: Date.now(), listeners: new Set() };
  bucket.timer = window.setInterval(() => {
    bucket.ms = Date.now();
    for (const listener of bucket.listeners) listener();
  }, intervalMs);
  buckets.set(intervalMs, bucket);
  return bucket;
}

function releaseBucket(bucket: Bucket, intervalMs: number): void {
  bucket.count -= 1;
  if (bucket.count === 0) {
    window.clearInterval(bucket.timer);
    buckets.delete(intervalMs);
  }
}

/** Shared now-tick: returns Date.now() advanced every `intervalMs` while
 * `enabled`, or the constant 0 when disabled (no re-renders while disabled).
 * `intervalMs` is read once at mount; pass constants. */
export function useNow(intervalMs: number, enabled: boolean): number {
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const bucketRef = useRef<Bucket | null>(null);
  if (bucketRef.current === null) bucketRef.current = acquireBucket(intervalMs);
  /* Acquire/release must straddle the lifecycle symmetrically: the cleanup
   * may run on a StrictMode mount replay, so the setup re-acquires. */
  useLifecycle(() => {
    if (bucketRef.current === null) bucketRef.current = acquireBucket(intervalMs);
    const bucket = bucketRef.current;
    return () => {
      releaseBucket(bucket, intervalMs);
      if (bucketRef.current === bucket) bucketRef.current = null;
    };
  });
  /* Stable subscribe; each invocation binds the CURRENT bucket (a replay
   * re-subscribes after the setup re-acquired). */
  const subscribe = useCallback((notify: () => void) => {
    const bucket = bucketRef.current;
    bucket?.listeners.add(notify);
    return () => {
      bucket?.listeners.delete(notify);
    };
  }, []);
  return useSyncExternalStore(subscribe, () => {
    const bucket = bucketRef.current;
    return enabledRef.current && bucket ? bucket.ms : 0;
  });
}
