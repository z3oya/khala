/* StatusBar — decorative parade of idle blob marks standing under the main card (all views). */
import type { CSSProperties } from "react";
import { GrokBotMark } from "./mark/GrokBotMark";

const PARADE_BLOB_PX = 31;
const PARADE_GAP_PX = 8;
const PARADE_COUNT = 8;

const stripStyle = {
  "--parade-blob": `${PARADE_BLOB_PX}px`,
  "--parade-gap": `${PARADE_GAP_PX}px`,
} as CSSProperties;

export function StatusBar({ count = PARADE_COUNT }: { count?: number }) {
  return (
    <div
      className="status-bar"
      data-testid="status-bar"
      aria-hidden="true"
      data-tauri-drag-region
      style={stripStyle}
    >
      {Array.from({ length: count }, (_, i) => (
        <GrokBotMark
          key={i}
          sizePx={PARADE_BLOB_PX}
          state="idle"
          sourceId={`statusbar-${i}`}
          maxFrameRate={30}
        />
      ))}
    </div>
  );
}
