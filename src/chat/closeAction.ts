import { useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";

export type CloseActionSetting = "tray" | "exit";

const STORAGE_KEY = "khala-close-action";

/* Web dev (vite only) has no Tauri runtime. */
export function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

function isSetting(v: unknown): v is CloseActionSetting {
  return v === "tray" || v === "exit";
}

function readSetting(): CloseActionSetting {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isSetting(raw) ? raw : "tray";
  } catch {
    return "tray";
  }
}

let snapshot = readSetting();
const listeners = new Set<() => void>();

function syncCloseActionToShell(): void {
  if (!isTauri()) return;
  void invoke("set_close_action", { exitOnClose: snapshot === "exit" }).catch(() => {});
}

export function getCloseAction(): CloseActionSetting {
  return snapshot;
}

export function setCloseAction(next: CloseActionSetting): void {
  if (next === snapshot) return;
  snapshot = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // storage unavailable: session-only
  }
  syncCloseActionToShell();
  for (const listener of listeners) listener();
}

const store = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useCloseAction(): readonly [CloseActionSetting, (s: CloseActionSetting) => void] {
  return [useSyncExternalStore(store.subscribe, getCloseAction), setCloseAction] as const;
}

syncCloseActionToShell();
