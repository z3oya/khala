/*
 * Settings nav occupies the sidebar slot (shared width/collapse state, no
 * resizer); panel renders in the main card. Raw values stay untranslated.
 */
import { useState, type ComponentType } from "react";
import { Archive, Cpu, Hand, Info, Keyboard, Palette, Shield, SlidersHorizontal } from "lucide-react";
import { transport } from "../lib/rpc";
import { useGreet } from "../greet/useGreet";
import { useAboutInfo } from "./state/aboutInfoStore";
import {
  relTime,
  getLangSetting,
  LOCALES,
  setLangSetting,
  type Lang,
  type LangSetting,
  type MsgKey,
} from "./i18n";
import { useTranslation } from "react-i18next";
import { useCloseAction, type CloseActionSetting } from "./closeAction";
import type { ThemeSetting } from "./useTheme";
import type { Session } from "./types";

interface Section {
  id: string;
  labelKey: MsgKey;
  descKey: MsgKey;
  icon: ComponentType<{ size?: number }>;
  rows: [MsgKey, { key: MsgKey; count?: number } | { raw: string }][];
}

const MOCK_RECORD_COUNT = 3;

const SECTIONS: Section[] = [
  {
    id: "general",
    labelKey: "settings.sections.general",
    descKey: "settings.sections.generalDesc",
    icon: SlidersHorizontal,
    rows: [
      ["settings.rows.defaultView", { key: "settings.values.chat" }],
      ["settings.rows.fontSize", { key: "settings.values.standard" }],
    ],
  },
  {
    id: "models",
    labelKey: "settings.sections.models",
    descKey: "settings.sections.modelsDesc",
    icon: Cpu,
    rows: [
      ["settings.rows.defaultModel", { raw: "GLM-5.3" }],
      ["settings.rows.effort", { key: "settings.values.high" }],
      ["settings.rows.contextWindow", { raw: "200K" }],
    ],
  },
  {
    id: "appearance",
    labelKey: "settings.sections.appearance",
    descKey: "settings.sections.appearanceDesc",
    icon: Palette,
    rows: [
      ["settings.rows.sidebarWidth", { key: "settings.values.inherit" }],
      ["settings.rows.motion", { key: "settings.values.on" }],
    ],
  },
  {
    id: "permissions",
    labelKey: "settings.sections.permissions",
    descKey: "settings.sections.permissionsDesc",
    icon: Shield,
    rows: [
      ["settings.rows.permMode", { key: "blocks.permModeAsk" }],
      ["settings.rows.alwaysAllowed", { key: "settings.values.records", count: MOCK_RECORD_COUNT }],
    ],
  },
  {
    id: "shortcuts",
    labelKey: "settings.sections.shortcuts",
    descKey: "settings.sections.shortcutsDesc",
    icon: Keyboard,
    rows: [
      ["settings.rows.send", { raw: "Enter" }],
      ["settings.rows.newline", { raw: "Shift+Enter" }],
      ["settings.rows.stop", { key: "settings.values.stopButton" }],
    ],
  },
  {
    id: "greeting",
    labelKey: "settings.sections.greeting",
    descKey: "settings.sections.greetingDesc",
    icon: Hand,
    rows: [],
  },
  {
    id: "archive",
    labelKey: "settings.sections.archive",
    descKey: "settings.sections.archiveDesc",
    icon: Archive,
    rows: [],
  },
  {
    id: "about",
    labelKey: "settings.sections.about",
    descKey: "settings.sections.aboutDesc",
    icon: Info,
    rows: [],
  },
];

/** Deep-link whitelist for ChatApp's ?settings=<section>. */
export const SETTINGS_SECTION_IDS: string[] = SECTIONS.map((s) => s.id);

export const THEME_OPTIONS: { id: ThemeSetting; labelKey: "settings.values.light" | "settings.values.dark" | "settings.values.system" }[] = [
  { id: "light", labelKey: "settings.values.light" },
  { id: "dark", labelKey: "settings.values.dark" },
  { id: "system", labelKey: "settings.values.system" },
];

const CLOSE_ACTION_OPTIONS: { id: CloseActionSetting; labelKey: "settings.values.closeActionTray" | "settings.values.closeActionExit" }[] = [
  { id: "tray", labelKey: "settings.values.closeActionTray" },
  { id: "exit", labelKey: "settings.values.closeActionExit" },
];

interface NavProps {
  activeId: string;
  onSelect: (id: string) => void;
  width: number;
  collapsed: boolean;
  closing: boolean;
}

export function SettingsSidebar({ activeId, onSelect, width, collapsed, closing }: NavProps) {
  const { t } = useTranslation();

  return (
    <aside
      className="chat-sidebar"
      style={{ width: collapsed ? 0 : width }}
      data-testid="chat-settings-sidebar"
      data-width={Math.round(collapsed ? 0 : width)}
    >
      <div className="chat-sidebar-inner" inert={closing ? true : undefined} aria-hidden={closing}>
        <div className="sb-dragzone" data-tauri-drag-region aria-hidden="true" />
        <nav className="st-nav" aria-label={t("settings.nav")}>
          {SECTIONS.map((s, i) => {
            const Icon = s.icon;
            const isActive = s.id === activeId;
            return (
              <button
                key={s.id}
                type="button"
                className={`st-nav-item${isActive ? " active" : ""}`}
                data-testid="chat-settings-nav-item"
                data-section={s.id}
                data-active={isActive}
                aria-current={isActive ? "true" : undefined}
                style={{ animationDelay: `${i * 24}ms` }}
                onClick={() => onSelect(s.id)}
              >
                <Icon size={15} />
                {t(s.labelKey)}
              </button>
            );
          })}
        </nav>

        {/* Spacing for the floating gear (ChatApp). */}
        <div className="sb-footer" />
      </div>
    </aside>
  );
}

function ArchivePanel({
  archived,
  onRestore,
  onDeleteForever,
}: {
  archived: Session[];
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  if (archived.length === 0) {
    return (
      <div className="st-empty" data-testid="chat-settings-archive-empty">
        {t("sidebar.archivedEmpty")}
      </div>
    );
  }
  return (
    <div className="archived-list" data-testid="chat-settings-archive" data-count={archived.length}>
      {archived.map((s) => (
        <div key={s.id} className="archived-row" data-testid="task-archived-row" data-id={s.id}>
          <span className="t-title" title={s.title}>
            {s.title}
          </span>
          <span className="t-meta">{relTime(s.updatedAtMs, lang)}</span>
          <button type="button" className="archived-act" data-testid="task-restore" onClick={() => onRestore(s.id)}>
            {t("common.restore")}
          </button>
          <button
            type="button"
            className="archived-act archived-act-danger"
            data-testid="task-delete-forever"
            data-confirming={confirmingId === s.id || undefined}
            onClick={() => {
              if (confirmingId === s.id) {
                onDeleteForever(s.id);
                return;
              }
              setConfirmingId(s.id);
            }}
          >
            {confirmingId === s.id ? t("common.clickAgainToDelete") : t("sidebar.deleteForever")}
          </button>
        </div>
      ))}
    </div>
  );
}

/* Rows read Rust-side state: the count is the backend's greet history length. */
function GreetingPanel() {
  const { t } = useTranslation();
  const { greeting, history, error, busy, send } = useGreet();

  return (
    <div className="st-rows" data-testid="chat-settings-greet">
      <div className="st-row">
        <span className="st-row-label">{t("settings.rows.greetCount")}</span>
        <span className="chip" data-testid="chat-settings-greet-count">
          {t("settings.greetTimes", { count: history.length })}
        </span>
      </div>
      {greeting && !error && (
        <div className="st-row">
          <span className="st-row-label">{t("settings.rows.latestGreeting")}</span>
          <span className="chip" data-testid="chat-settings-greet-result">
            {greeting}
          </span>
        </div>
      )}
      {error && (
        <p className="st-greet-error" data-testid="chat-settings-greet-error" role="alert">
          {error}
        </p>
      )}
      <div className="st-greet-actions">
        <button
          type="button"
          className="lang-option st-greet-submit"
          data-testid="chat-settings-greet-submit"
          disabled={busy}
          onClick={() => void send("khala")}
        >
          {t("settings.greetSubmit")}
        </button>
      </div>
    </div>
  );
}

/* Polls khala-server while mounted (About section only); offline honestly
 * reflects a backend-less mock run. Polling lives in state/aboutInfoStore. */

function AboutPanel() {
  const { t } = useTranslation();
  const { info, rttMs, online } = useAboutInfo();

  const status = online === null ? "checking" : online ? "online" : "offline";
  return (
    <div className="st-rows" data-testid="chat-settings-about">
      <div className="st-row">
        <span className="st-row-label">{t("settings.rows.status")}</span>
        <span
          className="chip"
          data-testid="chat-settings-about-status"
          data-state={status}
        >
          <span className={`st-dot st-dot-${status}`} />
          {t(status === "online" ? "settings.values.online" : status === "offline" ? "settings.values.offline" : "settings.values.checking")}
        </span>
      </div>
      <div className="st-row">
        <span className="st-row-label">{t("settings.rows.version")}</span>
        <span className="chip" data-testid="chat-settings-about-version">
          {info ? `v${info.version}(${info.gitHash})` : "v?"}
        </span>
      </div>
      <div className="st-row">
        <span className="st-row-label">{t("settings.rows.transport")}</span>
        <span className="chip" data-testid="chat-settings-about-transport">
          {transport()}
        </span>
      </div>
      <div className="st-row">
        <span className="st-row-label">{t("settings.rows.rtt")}</span>
        <span className="chip" data-testid="chat-settings-about-rtt">
          {online ? `${rttMs ?? "?"}ms` : "--"}
        </span>
      </div>
    </div>
  );
}

export function SettingsPanel({
  activeId,
  archived,
  closing,
  theme,
  onRestoreArchive,
  onDeleteArchive,
}: {
  activeId: string;
  archived: Session[];
  closing: boolean;
  theme: { setting: ThemeSetting; setSetting: (s: ThemeSetting) => void };
  onRestoreArchive: (id: string) => void;
  onDeleteArchive: (id: string) => void;
}) {
  const { t } = useTranslation();
  const langSetting = getLangSetting();
  const [closeAction, setCloseAction] = useCloseAction();
  const active = SECTIONS.find((s) => s.id === activeId) ?? SECTIONS[0];
  const langOptions: { id: LangSetting; label: string }[] = [
    { id: "auto", label: t("settings.langAuto") },
    ...LOCALES.map((l) => ({ id: l.id as LangSetting, label: l.nativeLabel })),
  ];

  return (
    <main className="st-main" inert={closing ? true : undefined} aria-hidden={closing}>
      <div key={active.id} className="st-panel" data-testid="chat-settings-panel" data-section={active.id}>
        <h2 className="st-title">{t(active.labelKey)}</h2>
        <p className="st-desc">{t(active.descKey)}</p>
        {active.id === "archive" && (
          <ArchivePanel archived={archived} onRestore={onRestoreArchive} onDeleteForever={onDeleteArchive} />
        )}
        {active.id === "greeting" && <GreetingPanel />}
        {active.id === "about" && <AboutPanel />}
        <div className="st-rows">
          {active.id === "general" && (
            <>
              <div className="st-row" data-testid="chat-settings-language-row">
                <span className="st-row-label">{t("settings.rows.language")}</span>
                <span className="lang-options">
                  {langOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`lang-option${langSetting === opt.id ? " active" : ""}`}
                      data-testid="chat-settings-lang-option"
                      data-lang={opt.id}
                      data-active={langSetting === opt.id}
                      aria-pressed={langSetting === opt.id}
                      onClick={() => setLangSetting(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </span>
              </div>
              <div className="st-row" data-testid="chat-settings-close-action-row">
                <span className="st-row-label">{t("settings.rows.closeAction")}</span>
                <span className="lang-options">
                  {CLOSE_ACTION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`lang-option${closeAction === opt.id ? " active" : ""}`}
                      data-testid="chat-settings-close-action-option"
                      data-opt={opt.id}
                      data-active={closeAction === opt.id}
                      aria-pressed={closeAction === opt.id}
                      onClick={() => setCloseAction(opt.id)}
                    >
                      {t(opt.labelKey)}
                    </button>
                  ))}
                </span>
              </div>
            </>
          )}
          {active.id === "appearance" && (
            <div className="st-row" data-testid="chat-settings-theme-row">
              <span className="st-row-label">{t("settings.rows.theme")}</span>
              <span className="lang-options">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`lang-option${theme.setting === opt.id ? " active" : ""}`}
                    data-testid="chat-settings-theme-option"
                    data-opt={opt.id}
                    data-active={theme.setting === opt.id}
                    aria-pressed={theme.setting === opt.id}
                    onClick={() => theme.setSetting(opt.id)}
                  >
                    {t(opt.labelKey)}
                  </button>
                ))}
              </span>
            </div>
          )}
          {active.rows.map(([k, v]) => (
            <div key={k} className="st-row">
              <span className="st-row-label">{t(k)}</span>
              <span className="chip">
                {"key" in v ? (v.count === undefined ? t(v.key) : t(v.key, { count: v.count })) : v.raw}
              </span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
