/*
 * Block layer: the core's own block grammar (headings clamp to h4, flat
 * lists, paragraphs). Plugin blocks never reach here — the segment layer
 * hands them straight to their BlockView.
 */
import type { ReactNode } from "react";
import { renderInline } from "./inline";

export function renderLines(lines: string[], keyBase: string, caret = false): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let n = 0;
  // Paragraphs buffer until the next block starts; the box defeats TS flow
  // analysis, which would freeze the initial null narrowing of a plain let.
  const box: { last: { index: number; key: string; text: string } | null } = { last: null };
  let para: string[] | null = null;
  const flushPara = () => {
    if (para === null) return;
    const key = `${keyBase}-${n++}`;
    const text = para.join("\n");
    box.last = { index: out.length, key, text };
    out.push(
      <p key={key} className="md-p">
        {renderInline(text, key)}
      </p>,
    );
    para = null;
  };
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      flushPara();
      i += 1;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      const level = Math.min(heading[1].length, 4);
      const Tag = (`h${level}` as unknown) as "h1";
      const key = `${keyBase}-${n++}`;
      out.push(
        <Tag key={key} className={`md-h md-h${level}`}>
          {renderInline(heading[2], key)}
        </Tag>,
      );
      i += 1;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      const key = `${keyBase}-${n++}`;
      out.push(
        <ul key={key} className="md-ul">
          {items.map((t, j) => (
            <li key={`${key}-${j}`}>{renderInline(t, `${key}-${j}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      flushPara();
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      const key = `${keyBase}-${n++}`;
      out.push(
        <ol key={key} className="md-ol">
          {items.map((t, j) => (
            <li key={`${key}-${j}`}>{renderInline(t, `${key}-${j}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    if (para === null) para = [];
    para.push(line);
    i += 1;
  }
  flushPara();
  const lastPara = box.last;
  if (caret && lastPara) {
    out[lastPara.index] = (
      <p key={lastPara.key} className="md-p">
        {renderInline(lastPara.text, lastPara.key)}
        <span className="stream-caret" aria-hidden />
      </p>
    );
  }
  return out;
}
