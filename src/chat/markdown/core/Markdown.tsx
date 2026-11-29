/*
 * Minimal markdown core: the pipeline shell. Structural fences route to
 * html-type plugins (FenceBlock) or the plain CodeBlock; recognized plugin
 * blocks go straight to their BlockView; the remaining runs render through
 * the core block/inline grammar. Anything outside the core grammar plus the
 * registered plugins degrades to plain text; only http(s) links become
 * anchors — real streams will carry untrusted markdown.
 */
import { type ReactNode } from "react";
import { fencedRegistry, resolveCodeRoute } from "../registry";
import { renderLines } from "./blockRenderer";
import { CodeBlock } from "./CodeBlock";
import { FenceBlock } from "./FenceBlock";
import { segment } from "./segment";

interface MarkdownProps {
  markdown: string;
  caret?: boolean;
}

export function Markdown({ markdown, caret = false }: MarkdownProps) {
  const segs = segment(markdown);
  let lastLines = -1;
  segs.forEach((seg, si) => {
    if (seg.type === "lines") lastLines = si;
  });
  const nodes: ReactNode[] = [];
  segs.forEach((seg, si) => {
    if (seg.type === "fence") {
      const ext = resolveCodeRoute(seg.closed, seg.lang, fencedRegistry);
      if (ext) {
        nodes.push(<FenceBlock key={`c-${si}`} ext={ext} lang={seg.lang} code={seg.code} />);
      } else {
        nodes.push(<CodeBlock key={`c-${si}`} lang={seg.lang} code={seg.code} />);
      }
    } else if (seg.type === "recognized") {
      const BlockView = seg.plugin.BlockView!;
      nodes.push(<BlockView key={`r-${si}`} block={seg.block} />);
    } else {
      nodes.push(...renderLines(seg.lines, `l-${si}`, caret && si === lastLines));
    }
  });
  return <div className="md">{nodes}</div>;
}
