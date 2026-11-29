/*
 * Block plugin contract: the seam between the minimal markdown core and
 * optional block renderers (katex, mermaid, plantuml, sheet, more later).
 *
 * Core owns the structural markdown grammar: fences, headings, lists,
 * paragraphs and the inline basics (bold/code/link). Everything else joins
 * through this interface — line-level blocks (GFM tables, $$ runs) via
 * recognize + BlockView, inline math via matchInline + mathInlineView, and
 * fence languages via langs + load.
 *
 * The host injects { kind: "html" } output verbatim, so a provider must
 * return markup safe for verbatim injection (mermaid: securityLevel
 * "strict"; katex: trust false; plantuml: DOMPurify svg profile). Error
 * messages are plain strings rendered as text.
 *
 * Recognizers must refuse anything they are not sure about (return null) so
 * a half-received block keeps rendering as plain text while streaming.
 * Unplug: delete a plugin directory + remove its dependency — lookups miss
 * and blocks fall back to core rendering.
 */
import type { ComponentType } from "react";
import type { ResolvedTheme } from "../../useTheme";

export type FencedRenderResult =
  | { kind: "html"; html: string }
  | { kind: "error"; message: string };

export interface FencedBlockRenderer {
  render(code: string, ctx: { theme: ResolvedTheme }): Promise<FencedRenderResult>;
  /** Math rendering; display separates $$ blocks from inline $...$. */
  renderMath?(tex: string, opts: { display: boolean }): Promise<FencedRenderResult>;
}

/** One recognizer hit: the plugin takes over `consumed` lines from index i. */
export interface RecognizedBlock<T = unknown> {
  block: T;
  consumed: number;
}

/** One inline match, in non-overlapping ascending text order. */
export interface InlineMathMatch {
  start: number;
  end: number;
  tex: string;
}

export interface BlockPlugin<TBlock = unknown> {
  /** Stable identifier for warnings/tracing ("katex"). */
  id: string;
  /** Fence languages this plugin claims; matched after trim+lowercase. */
  langs?: string[];
  /** Line-level recognizer ($$ pairs, GFM tables); null = not mine. */
  recognize?: (lines: string[], i: number) => RecognizedBlock<TBlock> | null;
  /** Host for recognized blocks; required whenever recognize is set. */
  BlockView?: ComponentType<{ block: TBlock }>;
  /** Inline math scan; requires mathInlineView. */
  matchInline?: (text: string) => InlineMathMatch[];
  /** Inline math host; required whenever matchInline is set. */
  mathInlineView?: ComponentType<{ tex: string }>;
  /** Host loading-string key; defaults to the diagram loading string. */
  loadingKey?: "blocks.diagramLoading" | "blocks.mathLoading";
  /** Loads the heavy library once; host instances share the promise. */
  load?(): Promise<FencedBlockRenderer>;
}
