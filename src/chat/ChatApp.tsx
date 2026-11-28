/* Chat shell; root data-* attributes are agent assertion anchors. */
import { useMemo, useRef, useState } from "react";
import { Bot, Puzzle, Settings, Workflow } from "lucide-react";
import { useMockChat } from "./useMockChat";
import { useI18n } from "./i18n";
import { TaskSidebar } from "./sidebar/TaskSidebar";
import { useTaskSidebarPrefs } from "./sidebar/useTaskSidebarPrefs";
import { clampSidebarWidth } from "./useSidebarResize";
import { useTheme } from "./useTheme";
import { useSignalHandler } from "./state/documentSignals";
import { useViewportSize } from "./state/viewportStore";
import { TopBar } from "./TopBar";
import { SETTINGS_SECTION_IDS, SettingsSidebar, SettingsPanel } from "./SettingsView";
import { SettingsGearMenu } from "./SettingsGearMenu";
import { AppsView } from "./apps/AppsView";
import { LogoToggle } from "./LogoToggle";
import { MessageList } from "./MessageList";
import { Composer, type ComposerApi } from "./Composer";
import { EmptyState } from "./EmptyState";
import { PlaceholderView } from "./PlaceholderView";
import { StatusBar } from "./StatusBar";
import type { PlaceholderPage, View } from "./types";
import "./tokens.css";
import "./chat.css";

/* URL params, read once at module load
 * (?shot=1 static mode, ?settings=<section> deep link). */
const PARAMS = new URLSearchParams(window.location.search);
const SHOT = PARAMS.get("shot") === "1";
const SETTINGS_DEEPLINK = PARAMS.get("settings");
const INITIAL_VIEW: View = SETTINGS_DEEPLINK ? "settings" : "chat";
const INITIAL_SECTION =
  SETTINGS_DEEPLINK && SETTINGS_SECTION_IDS.includes(SETTINGS_DEEPLINK) ? SETTINGS_DEEPLINK : "general";

const DEFAULT_SIDEBAR_WIDTH = 396;
/* Holds must outlast the st-*-out / st-return-in durations in chat.css. */
const SETTINGS_EXIT_MS = 180;
const CHAT_RETURN_MS = 240;

const PLACEHOLDERS: Record<PlaceholderPage, { icon: typeof Workflow; key: "automation" | "plugins" | "assistant" }> = {
  automation: { icon: Workflow, key: "automation" },
  plugins: { icon: Puzzle, key: "plugins" },
  assistant: { icon: Bot, key: "assistant" },
};

export function ChatApp() {
  const { t } = useI18n();
  const {
    sessions,
    projects,
    groups,
    archivedSessions,
    draft,
    activeSession,
    streaming,
    queued,
    queuePaused,
    send,
    stop,
    removeQueued,
    resumeQueue,
    newTask,
    updateDraftText,
    deleteSession,
    selectSession,
    resolvePermission,
    togglePin,
    setArchived,
    renameSession,
    markUnread,
    saveProject,
    deleteProject,
    toggleProjectPin,
  } = useMockChat();
  const { prefs, update, setView: setSidebarView, setExpanded, toggleGroupCollapsed, toggleZoneCollapsed } =
    useTaskSidebarPrefs();
  const theme = useTheme();
  const [view, setView] = useState<View>(INITIAL_VIEW);
  const [settingsSection, setSettingsSection] = useState(INITIAL_SECTION);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [sidebarDragging, setSidebarDragging] = useState(false);
  const [input, setInput] = useState("");

  const { width: viewportWidth } = useViewportSize();
  const effectiveSidebarWidth = clampSidebarWidth(sidebarWidth, viewportWidth);

  const isDraft = activeSession === null;
  const suggestions = t("suggestions");

  const composerValue = isDraft ? (draft?.text ?? "") : input;
  const setComposerValue = (v: string) => (isDraft ? updateDraftText(v) : setInput(v));
  const composerApi = useRef<ComposerApi | null>(null);
  const applyComposerText = (v: string) => {
    if (composerApi.current) composerApi.current.setText(v);
    else setComposerValue(v);
  };

  /* # panel candidates: lightweight projection keeps the array reference stable. */
  const sessionRefs = useMemo(
    () => sessions.map((s) => ({ id: s.id, title: s.title })),
    [sessions],
  );

  const doSend = () => {
    send(composerValue);
    setInput("");
  };

  const pickSuggestion = (text: string) => {
    applyComposerText(text);
  };

  const [settingsJustClosed, setSettingsJustClosed] = useState(false);
  const [settingsClosing, setSettingsClosing] = useState(false);
  /* null = no spin on first render */
  const [gearSpin, setGearSpin] = useState<"on" | "off" | null>(null);
  const [gearCtx, setGearCtx] = useState<{ x: number; y: number; seq: number } | null>(null);
  const openSettings = () => {
    setSettingsClosing(false);
    setSettingsJustClosed(false);
    setGearSpin("on");
    setView("settings");
  };
  const closeSettings = () => {
    if (settingsClosing) return;
    setGearSpin("off");
    if (SHOT || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView("chat");
      return;
    }
    setSettingsClosing(true);
    window.setTimeout(() => {
      setSettingsClosing(false);
      setSettingsJustClosed(true);
      setView("chat");
      window.setTimeout(() => setSettingsJustClosed(false), CHAT_RETURN_MS);
    }, SETTINGS_EXIT_MS);
  };
  const buildInChat = () => {
    setView("chat");
    applyComposerText(t("appsBuildPrompt"));
  };

  /* Ctrl/Cmd+N starts (or returns to) the draft. */
  useSignalHandler("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "n") {
      e.preventDefault();
      newTask();
      setView("chat");
    }
  });

  const sidebarProps = {
    sessions,
    projects,
    groups,
    draft,
    activeId: activeSession?.id ?? null,
    prefs,
    onPrefsChange: update,
    setView: setSidebarView,
    setExpanded,
    toggleGroupCollapsed,
    toggleZoneCollapsed,
    onSelect: (id: string, unreadAtMs?: number) => {
      selectSession(id, unreadAtMs);
      setView("chat");
    },
    onSelectDraft: () => setView("chat"),
    onNewTask: (projectId?: string, groupId?: string) => {
      newTask(projectId, groupId);
      setInput("");
      setView("chat");
    },
    onDeleteSession: deleteSession,
    onTogglePin: togglePin,
    onArchive: (id: string) => setArchived(id, true),
    onRenameSession: renameSession,
    onMarkUnread: markUnread,
    onSaveProject: saveProject,
    onDeleteProject: deleteProject,
    onToggleProjectPin: toggleProjectPin,
    onOpenApps: () => setView("apps"),
    onOpenPage: (page: PlaceholderPage) => setView(page),
    page: view,
    width: effectiveSidebarWidth,
    collapsed: sidebarCollapsed,
    dragging: sidebarDragging,
    onWidth: setSidebarWidth,
    onDragging: setSidebarDragging,
  };

  const placeholderPage = view in PLACEHOLDERS ? (view as PlaceholderPage) : null;

  const headerTitle =
    view === "apps"
      ? t("apps")
      : view === "settings"
        ? t("stTitle")
        : placeholderPage
          ? t(PLACEHOLDERS[placeholderPage].key)
          : isDraft
            ? t("newTask")
            : activeSession.title;

  return (
    <div
      className={`chat-app${sidebarCollapsed ? " sidebar-collapsed" : ""}`}
      data-testid="chat-root"
      data-tauri-drag-region
      data-theme={theme.resolved}
      data-shot={SHOT || undefined}
      data-view={view}
      data-settings-closing={settingsClosing || undefined}
      data-just-closed={settingsJustClosed || undefined}
      data-sidebar={sidebarCollapsed ? "collapsed" : "open"}
      data-sidebar-width={sidebarCollapsed ? 0 : Math.round(effectiveSidebarWidth)}
      data-sidebar-view={prefs.view}
      data-streaming={streaming ? "true" : "false"}
      data-active-session={activeSession?.id ?? ""}
      data-message-count={activeSession?.messages.length ?? 0}
      data-queue-count={queued.length}
      /* Desktop-app behavior: no native context menu; custom-menu entities
       * stopPropagation before this handler runs. */
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* DOM order matches visual position (top-left). */}
      <div className="top-overlay">
        <LogoToggle sidebarCollapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((v) => !v)} />
      </div>

      {/* Persistent gear: must stay mounted across view switches. */}
      <button
        type="button"
        className="sb-settings sb-settings-floating"
        data-testid="chat-settings"
        data-open={view === "settings" || undefined}
        data-spin={gearSpin ?? undefined}
        title={view === "settings" ? t("backToWorkspace") : t("openSettings")}
        aria-label={view === "settings" ? t("backToWorkspace") : t("openSettings")}
        onClick={() => (view === "settings" ? closeSettings() : openSettings())}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          /* Menu anchors to the button rect, independent of the pointer. */
          const r = e.currentTarget.getBoundingClientRect();
          setGearCtx((prev) => ({ x: r.left, y: r.top, seq: (prev?.seq ?? 0) + 1 }));
        }}
      >
        <Settings size={16} />
      </button>

      {/* Keyed by open seq: a second right-click while open remounts, flyout state resets. */}
      {gearCtx && (
        <SettingsGearMenu
          key={gearCtx.seq}
          x={gearCtx.x}
          y={gearCtx.y}
          theme={theme}
          onClose={() => setGearCtx(null)}
        />
      )}

      {view === "settings" ? (
        <SettingsSidebar
          activeId={settingsSection}
          onSelect={setSettingsSection}
          width={effectiveSidebarWidth}
          collapsed={sidebarCollapsed}
          closing={settingsClosing}
        />
      ) : (
        <TaskSidebar {...sidebarProps} />
      )}

      <div className="main-column">
        <div className="main-card">
          <TopBar view={view} title={headerTitle} />
          <div className="card-body">
            {view === "settings" ? (
              <SettingsPanel
                activeId={settingsSection}
                closing={settingsClosing}
                theme={theme}
                archived={archivedSessions}
                onRestoreArchive={(id) => setArchived(id, false)}
                onDeleteArchive={deleteSession}
              />
            ) : view === "apps" ? (
              <AppsView onBuildInChat={buildInChat} />
            ) : placeholderPage ? (
              <PlaceholderView
                page={placeholderPage}
                icon={PLACEHOLDERS[placeholderPage].icon}
                title={t(PLACEHOLDERS[placeholderPage].key)}
              />
            ) : (
              <main className="chat-main">
                {isDraft ? (
                  <div className="chat-empty-region">
                    <EmptyState
                      composer={
                        <Composer
                          key="draft"
                          initialValue={composerValue}
                          apiRef={composerApi}
                          onChange={setComposerValue}
                          onSend={doSend}
                          onStop={stop}
                          streaming={streaming}
                          centered
                          historyKey="draft"
                          sessions={sessionRefs}
                        />
                      }
                      onPick={pickSuggestion}
                      suggestions={suggestions}
                    />
                  </div>
                ) : (
                  activeSession !== null && (
                    <>
                      <MessageList
                        session={activeSession}
                        onResolvePermission={(messageId, blockId, decision) =>
                          resolvePermission(activeSession.id, messageId, blockId, decision)
                        }
                      />
                      <div className="chat-footer">
                        <Composer
                          key={activeSession.id}
                          initialValue={composerValue}
                          apiRef={composerApi}
                          onChange={setComposerValue}
                          onSend={doSend}
                          onStop={stop}
                          streaming={streaming}
                          historyKey={activeSession.id}
                          sessions={sessionRefs}
                          queue={queued}
                          onRemoveQueued={(i) => removeQueued(activeSession.id, i)}
                          queuePaused={queuePaused}
                          onResumeQueue={() => resumeQueue(activeSession.id)}
                        />
                      </div>
                    </>
                  )
                )}
              </main>
            )}
          </div>
        </div>
        <StatusBar />
      </div>

      <span className="visually-hidden" role="status" data-testid="chat-status">
        {streaming ? t("generating") : ""}
      </span>
    </div>
  );
}
