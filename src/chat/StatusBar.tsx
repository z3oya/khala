/* StatusBar — decorative parade of idle blob marks standing under the main card (all views). */
import type { CSSProperties } from "react";
import { GrokBotMark } from "./mark/GrokBotMark";

const PARADE_BLOB_PX = 31;
const PARADE_GAP_PX = 8;
const PARADE_GROUPS = [3, 2, 1, 2];

const stripStyle = {
  "--parade-blob": `${PARADE_BLOB_PX}px`,
  "--parade-gap": `${PARADE_GAP_PX}px`,
} as CSSProperties;

export function StatusBar({ groups = PARADE_GROUPS }: { groups?: number[] }) {
  return (
    <div
      className="status-bar"
      data-testid="status-bar"
      aria-hidden="true"
      data-tauri-drag-region
      style={stripStyle}
    >
      {groups.map((size, gi) =>
        size > 0 ? (
          <div className={size > 1 ? "status-bar-group" : "status-bar-solo"} key={gi}>
            {Array.from({ length: size }, (_, i) => (
              <GrokBotMark
                key={i}
                sizePx={PARADE_BLOB_PX}
                state="idle"
                sourceId={`statusbar-${gi}-${i}`}
                maxFrameRate={30}
              />
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}
