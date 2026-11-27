import { useSyncExternalStore } from "react";
import { api, type InfoOut } from "../../api/commands";
import { createRefcountedStore } from "./createRefcountedStore";

const POLL_MS = 4000;

export interface AboutInfo {
  info: InfoOut | null;
  rttMs: number | null;
  /** null = first probe still in flight; true/false = last probe result. */
  online: boolean | null;
}

let snapshot: AboutInfo = { info: null, rttMs: null, online: null };
let timer = 0;
let seq = 0;

async function tick() {
  const started = performance.now();
  const mine = ++seq;
  try {
    const info = await api.info();
    if (mine !== seq) return;
    snapshot = { info, rttMs: Math.round(performance.now() - started), online: true };
  } catch {
    if (mine !== seq) return;
    snapshot = { ...snapshot, online: false };
  }
  store.emit();
}

const store = createRefcountedStore(
  () => {
    void tick();
    timer = window.setInterval(() => void tick(), POLL_MS);
  },
  () => {
    window.clearInterval(timer);
    seq += 1;
  },
);

function getSnapshot(): AboutInfo {
  return snapshot;
}

export function useAboutInfo(): AboutInfo {
  return useSyncExternalStore(store.subscribe, getSnapshot);
}
