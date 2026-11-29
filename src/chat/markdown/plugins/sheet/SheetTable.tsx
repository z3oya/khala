/* GFM table host: cells re-enter the core inline renderer, so bold/code/
 * links/math keep working inside a table; alignment is a parse product,
 * hence inline style. */
import { renderInline } from "../../core/inline";
import type { TableBlock } from "./tableParser";

export function SheetTable({ block }: { block: TableBlock }) {
  return (
    <table className="md-table">
      <thead>
        <tr>
          {block.headers.map((h, col) => (
            <th key={col} scope="col" style={{ textAlign: block.aligns[col] }}>
              {renderInline(h, `sheet-h${col}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {block.rows.map((row, r) => (
          <tr key={r}>
            {row.map((cell, col) => (
              <td key={col} style={{ textAlign: block.aligns[col] }}>
                {renderInline(cell, `sheet-${r}-${col}`)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
