/* documentSignals — one shared document-level listener per signal type, refcounted: the native listener lives while ≥1 consumer is subscribed.
 * Document-level bubble listeners: stopPropagation() inside a menu shields it; wheel is passive.
 * Subscriptions are mount-fixed (type is constant per consumer); the handler and `enabled` go through render-time refs so nothing re-subscribes. */
import { useCallback, useRef } from "react";
import { useLifecycle } from "../../react/useLifecycle";

export type SignalType = "mousedown" | "wheel" | "keydown";

type SignalEvent<K extends SignalType> = K extends "keydown" ? KeyboardEvent : K extends "wheel" ? WheelEvent : MouseEvent;

interface Channel {
  count: number;
  handlers: Set<(e: Event) => void>;
  dispatch: (e: Event) => void;
  options?: AddEventListenerOptions;
}

const channels: Partial<Record<SignalType, Channel>> = {};

function channelFor(type: SignalType): Channel {
  let channel = channels[type];
  if (channel) return channel;
  const handlers = new Set<(e: Event) => void>();
  const dispatch = (e: Event) => {
    for (const handler of handlers) handler(e);
  };
  channel = {
    count: 0,
    handlers,
    dispatch,
    options: type === "wheel" ? { passive: true } : undefined,
  };
  channels[type] = channel;
  return channel;
}

/** Attach `listener` to the shared document listener for `type`.
 * Returns the detach function. The native listener attaches on first
 * subscription and detaches when the last one is removed. */
export function addSignalListener<K extends SignalType>(
  type: K,
  listener: (e: SignalEvent<K>) => void,
): () => void {
  const channel = channelFor(type);
  if (channel.count++ === 0) {
    document.addEventListener(type, channel.dispatch, channel.options);
  }
  const typed = listener as (e: Event) => void;
  channel.handlers.add(typed);
  return () => {
    channel.handlers.delete(typed);
    if (--channel.count === 0) {
      document.removeEventListener(type, channel.dispatch, channel.options);
    }
  };
}

/** React binding: call `handler` for `type` events while mounted, gated by
 * `enabled` (default true). Handler identity may change every render. */
export function useSignalHandler<K extends SignalType>(
  type: K,
  handler: (e: SignalEvent<K>) => void,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  /* Stable subscribe: an inline closure would re-subscribe (attach/detach the
   * shared listener) on every render. */
  const subscribe = useCallback(
    () =>
      addSignalListener(type, (e) => {
        if (!enabledRef.current) return;
        handlerRef.current(e);
      }),
    [type],
  );
  useLifecycle(subscribe);
}
