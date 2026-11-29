/* renderCache — keyed async render results as an external store.
 *
 *   const { data, error } = useResource(key, load, debounceMs?)
 *
 * Semantics:
 *  - Identical keys share one cache entry, so the same tex or diagram across
 *    messages renders once; entries are bounded by an LRU.
 *  - A key change keeps the previous good `data` visible while the new load
 *    runs (stale-while-revalidate); `error` persists until the next success.
 *    A `null` success is meaningful (math that failed to render) and is
 *    delivered as `data === null`, not swallowed by the fallback.
 *  - `debounceMs` batches key churn (streaming code, typing in the
 *    playground) before a load fires; only the latest key per instance is
 *    ever scheduled, and an entry already in flight elsewhere is never
 *    loaded twice.
 *  - Rejections land in `error` (message string); `load` maps domain
 *    failures (renderer error results) into throws so the consumer's error
 *    view matches the old messages.
 *
 * Requests are ensured during render (idempotent per key, guarded against
 * StrictMode double-invoke); the instance timer is cleaned up by the uSES
 * unsubscribe. */
import { useCallback, useRef, useSyncExternalStore } from "react";

const CACHE_LIMIT = 300;

interface Entry {
  status: "pending" | "ok" | "error";
  data?: unknown;
  error?: string;
  started: boolean;
  touched: number;
}

interface Bound {
  key: string | null;
  timer: number;
  scheduledKey: string | null;
  getLoad: () => (key: string) => Promise<unknown>;
  getDebounce: () => number;
  lastGood: { data: unknown } | undefined;
  error: string | null;
  snapshot: { data: unknown; error: string | null };
  listeners: Set<() => void>;
}

const cache = new Map<string, Entry>();
const bounds = new Set<Bound>();
let touchClock = 0;

function touch(entry: Entry): void {
  entry.touched = ++touchClock;
  while (cache.size > CACHE_LIMIT) {
    let oldestKey: string | undefined;
    let oldest = Infinity;
    for (const [key, candidate] of cache) {
      if (candidate.status === "pending") continue;
      if (candidate.touched < oldest) {
        oldest = candidate.touched;
        oldestKey = key;
      }
    }
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
}

function applyEntry(bound: Bound, entry: Entry): void {
  if (entry.status === "ok") {
    if (entry.data !== null && entry.data !== undefined) bound.lastGood = { data: entry.data };
    bound.error = null;
    bound.snapshot = { data: entry.data === null ? null : (entry.data ?? bound.lastGood?.data), error: null };
  } else if (entry.status === "error") {
    bound.error = entry.error ?? "";
    bound.snapshot = { data: bound.lastGood?.data, error: bound.error };
  } else {
    bound.snapshot = { data: bound.lastGood?.data, error: bound.error };
  }
}

function settle(entry: Entry, status: "ok" | "error", payload: unknown): void {
  entry.status = status;
  if (status === "ok") entry.data = payload;
  else entry.error = payload instanceof Error ? payload.message : "";
  touch(entry);
  for (const bound of bounds) {
    if (bound.key !== null && cache.get(bound.key) === entry) {
      applyEntry(bound, entry);
      for (const listener of bound.listeners) listener();
    }
  }
}

function ensure(bound: Bound): void {
  const key = bound.key;
  if (key === null) return;
  /* A resolved entry applies regardless of scheduling state: a load can
   * settle before this instance subscribes (debounce 0 races the passive
   * flush), and settle() then finds no watcher to notify. */
  const existing = cache.get(key);
  if (existing && existing.status !== "pending") {
    bound.scheduledKey = key;
    applyEntry(bound, existing);
    return;
  }
  if (bound.scheduledKey === key) return;
  bound.scheduledKey = key;
  if (existing?.started) return;

  const delayMs = Math.max(bound.getDebounce(), 0);
  bound.timer = window.setTimeout(
    () => {
      bound.timer = 0;
      if (bound.key !== key) return;
      const entry = cache.get(key) ?? { status: "pending" as const, started: false, touched: 0 };
      cache.set(key, entry);
      if (entry.started) return;
      entry.started = true;
      touch(entry);
      void bound.getLoad()(key).then(
        (value) => settle(entry, "ok", value),
        (err) => settle(entry, "error", err),
      );
    },
    delayMs,
  );
}

/** Keyed async resource: `data` is undefined until the first result for this
 * instance, `error` non-null while the latest load failed. A `null` resolved
 * by `load` is a real result and is delivered as `data === null` (failed
 * math); only `undefined` triggers the stale-while-revalidate fallback. Pass
 * `key = null` to stay inactive. `load` and `debounceMs` may change every
 * render; the latest closure runs when the timer fires. */
export function useResource<T>(
  key: string | null,
  load: (key: string) => Promise<T>,
  debounceMs = 0,
): { data: T | undefined; error: string | null } {
  const boundRef = useRef<Bound | null>(null);
  if (boundRef.current === null) {
    boundRef.current = {
      key: null,
      timer: 0,
      scheduledKey: null,
      getLoad: () => () => Promise.resolve(undefined),
      getDebounce: () => 0,
      lastGood: undefined,
      error: null,
      snapshot: { data: undefined, error: null },
      listeners: new Set(),
    };
  }
  const bound = boundRef.current;
  const loadRef = useRef(load);
  loadRef.current = load;
  bound.getLoad = () => loadRef.current;
  const debounceRef = useRef(debounceMs);
  debounceRef.current = debounceMs;
  bound.getDebounce = () => debounceRef.current;

  if (key !== bound.key) {
    bound.key = key;
    bound.scheduledKey = null;
    if (bound.timer !== 0) {
      window.clearTimeout(bound.timer);
      bound.timer = 0;
    }
  }
  ensure(bound);

  /* Stable subscribe: bound is instance-stable, so re-renders never
   * re-subscribe. A StrictMode mount replay runs the cleanup (clearing the
   * pending timer) and re-invokes subscribe — re-ensure re-arms the load. */
  const subscribe = useCallback(
    (notify: () => void) => {
      bound.listeners.add(notify);
      bounds.add(bound);
      ensure(bound);
      return () => {
        bound.listeners.delete(notify);
        bounds.delete(bound);
        if (bound.timer !== 0) {
          window.clearTimeout(bound.timer);
          bound.timer = 0;
          bound.scheduledKey = null;
        }
      };
    },
    [bound],
  );
  return useSyncExternalStore(subscribe, () => bound.snapshot) as {
    data: T | undefined;
    error: string | null;
  };
}
