/* In-card header; chips are chat-view only. The sidebar toggle floats top-left. */
import { useRef, useState } from "react";
import { ChevronDown, Copy, Minus, Shield, ShieldCheck, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTranslation } from "react-i18next";
import { useSignalHandler } from "./state/documentSignals";
import { useWindowMaximized } from "./state/windowStateStore";
import type { View } from "./types";

const MODELS = ["GLM-5.3", "GLM-5.3-Air", "GLM-5.3-Flash"];
const CTX_USAGE = 38;

/* Web dev (vite only) has no Tauri runtime; controls and drag region stay inert. */
const IS_TAURI = "__TAURI_INTERNALS__" in window;

const TITLE_TESTID: Record<View, string> = {
  chat: "chat-session-title",
  apps: "chat-apps-title",
  settings: "chat-settings-title",
  automation: "chat-page-title",
  plugins: "chat-page-title",
  assistant: "chat-page-title",
};

interface Props {
  view: View;
  title: string;
}

/** Frameless-window controls (- □ X); mounted only inside the Tauri shell. */
function WindowControls() {
  const { t } = useTranslation();
  const maximized = useWindowMaximized();

  const minimize = () => getCurrentWindow().minimize().catch(() => {});
  const toggleMaximize = () => getCurrentWindow().toggleMaximize().catch(() => {});
  const close = () => getCurrentWindow().close().catch(() => {});

  return (
    <div className="topbar-wincontrols" data-testid="chat-wincontrols">
      <button
        type="button"
        className="win-btn"
        data-testid="chat-win-minimize"
        title={t("window.minimize")}
        aria-label={t("window.minimize")}
        onClick={minimize}
      >
        <Minus size={13} />
      </button>
      <button
        type="button"
        className="win-btn"
        data-testid="chat-win-maximize"
        data-maximized={maximized || undefined}
        title={maximized ? t("window.restore") : t("window.maximize")}
        aria-label={maximized ? t("window.restore") : t("window.maximize")}
        onClick={toggleMaximize}
      >
        {maximized ? <Copy size={12} /> : <Square size={12} />}
      </button>
      <button
        type="button"
        className="win-btn win-btn-close"
        data-testid="chat-win-close"
        title={t("window.hideToTray")}
        aria-label={t("window.hideToTray")}
        onClick={close}
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function TopBar({ view, title }: Props) {
  const { t } = useTranslation();
  const showChips = view === "chat";
  const [model, setModel] = useState(MODELS[0]);
  const [modelOpen, setModelOpen] = useState(false);
  const [autoApprove, setAutoApprove] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  /* Dismiss + listbox navigation while the menu is open; documentSignals
   * keeps the same document-level bubble semantics as the old listeners. */
  useSignalHandler(
    "mousedown",
    (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setModelOpen(false);
    },
    modelOpen,
  );
  useSignalHandler("wheel", () => setModelOpen(false), modelOpen);
  useSignalHandler(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        setModelOpen(false);
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      setModel((cur) => {
        const i = MODELS.indexOf(cur);
        const step = e.key === "ArrowDown" ? 1 : MODELS.length - 1;
        return MODELS[(i + step) % MODELS.length];
      });
    },
    modelOpen,
  );

  return (
    <header className="chat-topbar" data-testid="chat-topbar" data-tauri-drag-region>
      <span className="topbar-title" data-testid={TITLE_TESTID[view]} title={title} data-tauri-drag-region>
        {title}
      </span>

      {showChips && (
        <div className="topbar-right" data-tauri-drag-region>
          <div className="model-select" ref={menuRef}>
            <button
              type="button"
              className="chip chip-btn"
              data-testid="chat-model-chip"
              data-model={model}
              onClick={() => setModelOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={modelOpen}
            >
              {model}
              <ChevronDown size={12} />
            </button>
            {modelOpen && (
              <div className="chip-menu" data-testid="chat-model-menu" role="listbox">
                {MODELS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip-menu-item${m === model ? " active" : ""}`}
                    data-testid="chat-model-option"
                    data-model={m}
                    role="option"
                    aria-selected={m === model}
                    onClick={() => {
                      setModel(m);
                      setModelOpen(false);
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className="ctx-meter"
            data-testid="chat-context-meter"
            data-percent={CTX_USAGE}
            title={t("common.contextUsage", { n: CTX_USAGE })}
          >
            <span className="ctx-track">
              <span className="ctx-fill" style={{ width: `${CTX_USAGE}%` }} />
            </span>
            <span className="ctx-label">{CTX_USAGE}%</span>
          </div>

          <button
            type="button"
            className="chip chip-btn"
            data-testid="chat-perm-mode"
            data-mode={autoApprove ? "auto" : "ask"}
            onClick={() => setAutoApprove((v) => !v)}
            title={t("blocks.permModeTitle")}
          >
            {autoApprove ? <ShieldCheck size={12} /> : <Shield size={12} />}
            {autoApprove ? t("blocks.permModeAuto") : t("blocks.permModeAsk")}
          </button>
        </div>
      )}

      {IS_TAURI && <WindowControls />}
    </header>
  );
}
