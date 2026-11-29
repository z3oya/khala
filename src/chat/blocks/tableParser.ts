/*
 * GFM table parsing for the markdown layer. Like mathDelimiter this is
 * pure and test-pinned, and it refuses anything it is not sure about: a
 * candidate table only becomes a block when a header row is followed by a
 * legal delimiter row of the same column count, so a half-received table
 * keeps rendering as plain paragraphs until the stream completes it —
 * byte-identical with the pre-table renderer while incomplete.
 *
 * Fence bodies never reach this function: Markdown.tsx consumes ``` runs
 * at the segment layer first, exactly like splitMathBlocks.
 */

export type TableAlign = "left" | "center" | "right";

export interface TableBlock {
  headers: string[];
  aligns: TableAlign[];
  rows: string[][];
}

export interface ParsedTable {
  block: TableBlock;
  /* Lines consumed starting at index i: header + delimiter + body rows. */
  consumed: number;
}

/* Splits one row into trimmed cells on unescaped pipes: surrounding
 * whitespace and the optional leading/trailing fence pipes are dropped,
 * `\|` survives as a literal pipe (so a trailing `\|` is content, not a
 * fence). */
function splitRow(line: string): string[] {
  const s = line.trim();
  const start = s.startsWith("|") ? 1 : 0;
  const end = s.endsWith("|") && !s.endsWith("\\|") ? s.length - 1 : s.length;
  return s
    .slice(start, end)
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, "|").trim());
}

/* Fits a body row to the header width: short rows pad with empty cells,
 * long rows truncate (GFM behavior). */
function fitCells(cells: string[], width: number): string[] {
  return width > cells.length
    ? [...cells, ...Array<string>(width - cells.length).fill("")]
    : cells.slice(0, width);
}

/* One delimiter cell: optional colons around a run of dashes. */
const DELIM_CELL_RE = /^:?-+:?$/;

function splitAligns(line: string): TableAlign[] | null {
  /* A bare `---` line (no pipe) is prose/a divider, never a delimiter row. */
  if (!line.includes("|")) return null;
  const aligns: TableAlign[] = [];
  for (const cell of splitRow(line)) {
    if (!DELIM_CELL_RE.test(cell)) return null;
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    aligns.push(left && right ? "center" : right ? "right" : "left");
  }
  return aligns;
}

export function parseTableAt(lines: string[], i: number): ParsedTable | null {
  const headerLine = lines[i] ?? "";
  if (!headerLine.includes("|")) return null;
  const aligns = splitAligns(lines[i + 1] ?? "");
  if (!aligns) return null;
  const headers = splitRow(headerLine);
  if (headers.length !== aligns.length) return null;
  const rows: string[][] = [];
  let j = i + 2;
  /* Body rows keep flowing while they carry a pipe; a blank or prose line
   * ends the table (streaming truncation degrades the tail to text). */
  while (j < lines.length && lines[j].includes("|")) {
    rows.push(fitCells(splitRow(lines[j]), headers.length));
    j += 1;
  }
  return { block: { headers, aligns, rows }, consumed: j - i };
}
