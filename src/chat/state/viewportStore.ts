/* viewportStore — shared window-viewport store. */
import { useSyncExternalStore } from "react";
import { createRefcountedStore } from "./createRefcountedStore";

interface Viewport {
  readonly width: number;
  readonly height: number;
}

let snapshot: Viewport = { width: window.innerWidth, height: window.innerHeight };

function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (width === snapshot.width && height === snapshot.height) return;
  snapshot = { width, height };
  store.emit();
}

export const store = createRefcountedStore(
  () => window.addEventListener("resize", onResize),
  () => window.removeEventListener("resize", onResize),
);

export function getViewport(): Viewport {
  return snapshot;
}

export function useViewportSize(): Viewport {
  return useSyncExternalStore(store.subscribe, getViewport);
}
