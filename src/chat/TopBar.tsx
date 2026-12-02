import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTranslation } from "react-i18next";
import { useWindowMaximized } from "./state/windowStateStore";
import type { View } from "./types";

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
  return (
    <header className="chat-topbar" data-testid="chat-topbar" data-tauri-drag-region>
      <span className="topbar-title" data-testid={TITLE_TESTID[view]} title={title} data-tauri-drag-region>
        {title}
      </span>
      {IS_TAURI && <WindowControls />}
    </header>
  );
}
