/* Theme setting in localStorage("khala-theme"), cross-window synced.
 * The resolved theme lives on <html data-theme> (single source of truth, also set pre-mount by the inline guard in index.html), so CSS drives every window, including standalone app popups. */
import { useSyncExternalStore } from "react";
import { createRefcountedStore } from "./state/createRefcountedStore";
import { createEpochGuard, type EpochGuard } from "./state/epochGuard";

export type ThemeSetting = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "khala-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
/* Same-document echo: storage events never fire in the window that wrote,
 * so setSetting broadcasts this; cross-window still rides the storage event. */
const THEME_EVENT = "khala-theme-changed";

function isSetting(v: unknown): v is ThemeSetting {
  return v === "light" || v === "dark" || v === "system";
}

function readSetting(): ThemeSetting {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isSetting(raw) ? raw : "system";
  } catch {
    return "system";
  }
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

/* "system" must unpin the native window (setTheme(null)): while a theme is
 * pinned, tao drops the OS theme-change broadcast, so neither the title bar
 * nor the tauri://theme-changed event follows the OS. */
async function applyTheme(setting: ThemeSetting, resolved: ResolvedTheme) {
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  if (!isTauri()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setTheme(setting === "system" ? null : resolved);
  } catch {
    // non-fatal: the CSS theme still applies
  }
}

interface ThemeSnapshot {
  setting: ThemeSetting;
  resolved: ResolvedTheme;
}

let setting = readSetting();
let system = systemTheme();
let snapshot: ThemeSnapshot = { setting, resolved: resolvedNow() };
let nativeAttached = false;
let mq: MediaQueryList | null = null;
let tauriEpoch: EpochGuard | undefined;

function resolvedNow(): ResolvedTheme {
  return setting === "system" ? system : setting;
}

function onEcho() {
  setting = readSetting();
  emit();
}

function onStorage(e: StorageEvent) {
  if (e.key === STORAGE_KEY) onEcho();
}

function onMq(e: MediaQueryListEvent) {
  system = e.matches ? "dark" : "light";
  emit();
}

/** Recompute, apply to the outside world, notify React readers. Skips
 * no-op transitions so uSES snapshots stay reference-stable. */
function emit() {
  const resolved = resolvedNow();
  if (resolved === snapshot.resolved && setting === snapshot.setting) return;
  snapshot = { setting, resolved };
  void applyTheme(setting, resolved);
  store.emit();
}

function attachNative() {
  if (nativeAttached) return;
  nativeAttached = true;
  window.addEventListener(THEME_EVENT, onEcho);
  window.addEventListener("storage", onStorage);
  mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onMq);
  if (isTauri()) {
    tauriEpoch = createEpochGuard();
    const register = (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      return getCurrentWindow().onThemeChanged(({ payload }) => {
        if (payload === "dark" || payload === "light") {
          system = payload;
          emit();
        }
      });
    })();
    tauriEpoch.register(register);
  }
  void applyTheme(setting, resolvedNow());
}

function detachNative() {
  if (!nativeAttached) return;
  nativeAttached = false;
  window.removeEventListener(THEME_EVENT, onEcho);
  window.removeEventListener("storage", onStorage);
  mq?.removeEventListener("change", onMq);
  mq = null;
  tauriEpoch?.cancel();
  tauriEpoch = undefined;
}

function getSnapshot(): ThemeSnapshot {
  return snapshot;
}

const store = createRefcountedStore(attachNative, detachNative);

export function setThemeSetting(next: ThemeSetting): void {
  setting = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
    // dispatch only after the write succeeds, else listeners re-read the stale value
    window.dispatchEvent(new Event(THEME_EVENT));
  } catch {
    // storage full/blocked: keep the in-memory setting for the session
  }
  emit();
}

export function useTheme() {
  const snap = useSyncExternalStore(store.subscribe, getSnapshot);
  return { setting: snap.setting, resolved: snap.resolved, setSetting: setThemeSetting };
}

/** Resolved theme readout for leaf consumers. */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(store.subscribe, () => snapshot.resolved);
}
