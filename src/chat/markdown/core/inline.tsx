/*
 * Inline layer: the core grammar (bold, inline code, http(s) links) split by
 * one regex, then non-core inline runs (math) delegated to the registry's
 * inline owner via matchInline. The core holds no knowledge of any non-core
 * inline syntax — with no owner, text passes through verbatim.
 */
import type { ReactNode } from "react";
import { fencedRegistry } from "../registry";

/* Math is delegated so bold/code/link win position ties. */
const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const BOLD_RE = /^\*\*[^*]+\*\*$/;
const CODE_RE = /^`[^`]+`$/;
const LINK_RE = /^\[([^\]]+)\]\(([^)\s]+)\)$/;
const SAFE_HREF = /^https?:\/\//i;

export function renderInline(text: string, keyBase: string): ReactNode[] {
  return text
    .split(INLINE_RE)
    .filter((p) => p !== "")
    .map((part, i) => {
      const key = `${keyBase}-${i}`;
      if (BOLD_RE.test(part)) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (CODE_RE.test(part)) {
        return (
          <code key={key} className="md-code-inline">
            {part.slice(1, -1)}
          </code>
        );
      }
      const link = part.match(LINK_RE);
      if (link && SAFE_HREF.test(link[2])) {
        return (
          <a key={key} className="md-link" href={link[2]} target="_blank" rel="noreferrer">
            {link[1]}
          </a>
        );
      }
      const owner = fencedRegistry.inlineOwner();
      if (owner?.matchInline && owner.mathInlineView) {
        const spans = owner.matchInline(part);
        if (spans.length > 0) {
          const View = owner.mathInlineView;
          const out: ReactNode[] = [];
          let cursor = 0;
          spans.forEach((s, si) => {
            if (s.start > cursor) {
              out.push(<span key={`${key}t${si}`}>{part.slice(cursor, s.start)}</span>);
            }
            out.push(<View key={`${key}m${si}`} tex={s.tex} />);
            cursor = s.end;
          });
          if (cursor < part.length) {
            out.push(<span key={`${key}e`}>{part.slice(cursor)}</span>);
          }
          return out;
        }
      }
      return <span key={key}>{part}</span>;
    })
    .flat();
}
