/*
 * katex plugin — the only place the katex claims are declared. The library,
 * its CSS and fonts stay an async chunk inside mathRender's ensureLib.
 * Unplug: delete this directory + `pnpm remove katex` — $$ pairs and
 * inline $...$ render as plain text, latex fences as plain code.
 */
import type { BlockPlugin, FencedBlockRenderer } from "../../core/types";
import { parseMathBlockAt, scanInlineMath } from "./mathDelimiter";
import { renderKatex } from "./mathRender";
import { MathBlock } from "./MathBlock";
import { InlineMath } from "./InlineMath";

const renderer: FencedBlockRenderer = {
  async render(code) {
    return renderKatex(code, true);
  },
  async renderMath(tex, opts) {
    return renderKatex(tex, opts.display);
  },
};

const extension: BlockPlugin<string> = {
  id: "katex",
  langs: ["latex", "tex", "math"],
  recognize: (lines, i) => {
    const hit = parseMathBlockAt(lines, i);
    return hit ? { block: hit.tex, consumed: hit.consumed } : null;
  },
  BlockView: ({ block }) => <MathBlock tex={block} />,
  matchInline: scanInlineMath,
  mathInlineView: InlineMath,
  loadingKey: "blocks.mathLoading",
  async load() {
    return renderer;
  },
};

export default extension;
