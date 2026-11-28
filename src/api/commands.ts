import { call, transport } from "../lib/rpc";

export interface GreetRecord {
  name: string;
  greeting: string;
  atMs: number;
}

export interface GreetOut {
  greeting: string;
  history: GreetRecord[];
}

export interface HistoryOut {
  history: GreetRecord[];
}

export interface InfoOut {
  name: string;
  version: string;
  gitHash: string;
}

export const api = {
  greet: (name: string) => call<{ name: string }, GreetOut>("greet", { name }),
  reset: () => call<Record<string, never>, HistoryOut>("reset", {}),
  info: () => call<Record<string, never>, InfoOut>("info", {}),
} as const;

export type DirectoryPick =
  | { kind: "picked"; path: string }
  | { kind: "cancelled" }
  | { kind: "unavailable" };

export async function pickDirectory(title?: string): Promise<DirectoryPick> {
  if (transport() !== "tauri") return { kind: "unavailable" };
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const picked = await open({ directory: true, multiple: false, title });
    return typeof picked === "string" && picked
      ? { kind: "picked", path: picked }
      : { kind: "cancelled" };
  } catch {
    return { kind: "unavailable" };
  }
}
