/*
 * sheet plugin — GFM tables. The pure parser (tableParser.ts) refuses
 * anything it is not sure about, so a half-received table stays plain text
 * until the delimiter row lands; the host renders cells through the core
 * inline renderer.
 */
import type { BlockPlugin } from "../../core/types";
import { parseTableAt, type TableBlock } from "./tableParser";
import { SheetTable } from "./SheetTable";

const extension: BlockPlugin<TableBlock> = {
  id: "sheet",
  recognize: (lines, i) => {
    const parsed = parseTableAt(lines, i);
    return parsed ? { block: parsed.block, consumed: parsed.consumed } : null;
  },
  BlockView: SheetTable,
};

export default extension;
