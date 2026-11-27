import { useSyncExternalStore } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createRefcountedStore } from "./createRefcountedStore";
import { createEpochGuard, type EpochGuard } from "./epochGuard";

let snapshot = { maximized: false };

function sync(isCurrent: () => boolean) {
  return () => {
    void (async () => {
      try {
        const maximized = await getCurrentWindow().isMaximized();
        if (!isCurrent() || maximized === snapshot.maximized) return;
        snapshot = { maximized };
        store.emit();
      } catch {
        // window gone: stay inert
      }
    })();
  };
}

let epoch: EpochGuard | undefined;
const store = createRefcountedStore(
  () => {
    epoch = createEpochGuard();
    const isCurrent = epoch.isCurrent;
    sync(isCurrent)();
    epoch.register(getCurrentWindow().onResized(sync(isCurrent)));
  },
  () => {
    epoch?.cancel();
    epoch = undefined;
  },
);

const getSnapshot = () => snapshot;

export function useWindowMaximized(): boolean {
  return useSyncExternalStore(store.subscribe, getSnapshot).maximized;
}
