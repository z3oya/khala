/*
 * Math delimiters for the katex plugin: $$ block recognition and a
 * conservative inline $...$ scanner. Both are pure and test-pinned. A $$
 * run without a closing line stays unrecognized (null / plain lines), so
 * the streaming and unplugged renderings remain byte-identical with plain
 * text paragraphs.
 */
import type { InlineMathMatch } from "../../core/types";

const MATH_LINE_RE = /^\s*\$\$\s*$/;
const MATH_SINGLE_RE = /^\s*\$\$(.+)\$\$\s*$/;

/* One $$-block candidate at index i: a whole-line $$...$$ single, or an
 * open/close line pair whose body may span lines. A whole-line $$ without
 * its closer returns null — the run stays plain text exactly as it renders
 * today (the recognizer just declines). */
export function parseMathBlockAt(
  lines: string[],
  i: number,
): { tex: string; consumed: number } | null {
  const line = lines[i] ?? "";
  const single = line.match(MATH_SINGLE_RE);
  if (single) return { tex: single[1].trim(), consumed: 1 };
  if (!MATH_LINE_RE.test(line)) return null;
  let j = i + 1;
  while (j < lines.length && !MATH_LINE_RE.test(lines[j])) j += 1;
  if (j >= lines.length) return null;
  return { tex: lines.slice(i + 1, j).join("\n"), consumed: j - i + 1 };
}

/* Inline $...$: the char after the opening $ must be alphanumeric, a
 * backslash or an opening parenthesis; the char before the closing $ must
 * be alphanumeric or one of )}^_; \$ escapes and $$ blocks never match;
 * digits-only content (prices) is rejected. */
const INLINE_MATH_RE =
  /^(?<!\\)\$(?:([A-Za-z0-9\\(][^$]*[A-Za-z0-9)}^_])|([A-Za-z0-9]))\$(?!\$)$/;

export function parseInlineMath(part: string): string | null {
  const m = part.match(INLINE_MATH_RE);
  if (!m) return null;
  const tex = m[1] ?? m[2] ?? "";
  if (/^\d+$/.test(tex)) return null;
  return tex;
}

/* Full-text scan for the core's inline seam: non-overlapping ascending
 * spans, each validated by the same parseInlineMath rules. */
export function scanInlineMath(text: string): InlineMathMatch[] {
  const spans: InlineMathMatch[] = [];
  const scan = new RegExp(INLINE_MATH_RE.source, "g");
  for (let m; (m = scan.exec(text)); ) {
    const tex = parseInlineMath(m[0]);
    if (tex !== null) {
      spans.push({ start: m.index, end: m.index + m[0].length, tex });
    }
  }
  return spans;
}
