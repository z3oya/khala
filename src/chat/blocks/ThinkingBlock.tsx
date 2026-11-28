import { useState } from "react";
import { Brain, ChevronRight } from "lucide-react";
import type { ThinkingBlock as ThinkingBlockModel } from "../types";
import { useTranslation } from "react-i18next";
import { useNow } from "../state/clockStore";
import { useRenderAdjust } from "../../react/useRenderAdjust";

interface Props {
  block: ThinkingBlockModel;
}

function seconds(ms: number): string {
  return `${Math.max(0, Math.round(ms / 1000))}s`;
}

export function ThinkingBlockView({ block }: Props) {
  const { t } = useTranslation();
  const live = block.durationMs === undefined;
  const [open, setOpen] = useState(live);
  useRenderAdjust(live, () => {
    if (!live) setOpen(false);
  });

  const now = useNow(500, live);
  const elapsed = live ? Math.max(0, now - block.startedAtMs) : block.durationMs ?? 0;

  return (
    <div
      className={`think-block${open ? " open" : ""}${live ? " live" : ""}`}
      data-testid="chat-thinking"
      data-state={live ? "live" : "done"}
      data-open={open}
    >
      <button
        type="button"
        className="think-head"
        data-testid="chat-thinking-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <Brain size={13} className="think-icon" />
        <span className="think-label">{live ? t("blocks.thinkingLive") : t("blocks.thinking")}</span>
        <span className="think-duration" data-testid="chat-thinking-duration">
          {seconds(elapsed)}
        </span>
        <ChevronRight size={12} className={`chev${open ? " open" : ""}`} />
      </button>
      {open && (
        <div className="think-body" data-testid="chat-thinking-body">
          {block.text}
        </div>
      )}
    </div>
  );
}
