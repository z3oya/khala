/*
 * Segment layer: structural fence runs split first (a fence body is opaque
 * to everything downstream, plugin recognizers included), then the runs
 * between fences go through the recognizer chain — per line, registration
 * order, first plugin whose recognize consumes wins. A recognizer that is
 * not sure returns null, so half-received blocks stay in the plain lines
 * and upgrade in place once the stream completes them.
 */
import { fencedRegistry } from "../registry";
import type { BlockPlugin, RecognizedBlock } from "./types";

export type Segment =
  | { type: "fence"; lang: string; code: string; closed: boolean }
  | { type: "recognized"; plugin: BlockPlugin; block: unknown }
  | { type: "lines"; lines: string[] };

const FENCE_OPEN_RE = /^```([\w+#-]*)\s*$/;
const FENCE_CLOSE_RE = /^```\s*$/;

/* Asks every recognizer at index i; DEV warns when two would both consume
 * the same lines, since only the registration-order winner renders. */
function recognizeAt(lines: string[], i: number, recognizers: readonly BlockPlugin[]) {
  let hit: RecognizedBlock | null = null;
  let winner: BlockPlugin | null = null;
  let conflict = false;
  for (const plugin of recognizers) {
    const r = plugin.recognize!(lines, i);
    if (r) {
      if (hit) conflict = true;
      else {
        hit = r;
        winner = plugin;
      }
    }
  }
  if (conflict && import.meta.env.DEV) {
    console.warn(`[markdown] recognizers "${winner?.id}" and others all consume line ${i}; order decides`);
  }
  return hit ? { hit, winner: winner! } : null;
}

function recognizeRun(lines: string[]): Segment[] {
  const recognizers = fencedRegistry.recognizers();
  if (recognizers.length === 0) return [{ type: "lines", lines }];
  const segs: Segment[] = [];
  let buffer: string[] = [];
  let i = 0;
  const flush = () => {
    if (buffer.length > 0) {
      segs.push({ type: "lines", lines: buffer });
      buffer = [];
    }
  };
  while (i < lines.length) {
    const at = recognizeAt(lines, i, recognizers);
    if (at) {
      flush();
      segs.push({ type: "recognized", plugin: at.winner, block: at.hit.block });
      i += at.hit.consumed;
    } else {
      buffer.push(lines[i]);
      i += 1;
    }
  }
  flush();
  return segs;
}

export function segment(markdown: string): Segment[] {
  const segs: Segment[] = [];
  const lines = markdown.split("\n");
  let buffer: string[] = [];
  const flush = () => {
    if (buffer.length > 0) {
      segs.push(...recognizeRun(buffer));
      buffer = [];
    }
  };
  for (let i = 0; i < lines.length; i++) {
    const fence = lines[i].match(FENCE_OPEN_RE);
    if (fence) {
      flush();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE_CLOSE_RE.test(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      /* i landed on the closing fence → closed; ran to EOF → still streaming. */
      segs.push({ type: "fence", lang: fence[1], code: code.join("\n"), closed: i < lines.length });
    } else {
      buffer.push(lines[i]);
    }
  }
  flush();
  return segs;
}
