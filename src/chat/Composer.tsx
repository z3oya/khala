import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import {
  ArrowUp,
  ChevronDown,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Paperclip,
  Play,
  Shield,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { PlainTextPlugin } from "@lexical/react/LexicalPlainTextPlugin";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLifecycle } from "../react/useLifecycle";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  CLEAR_HISTORY_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  type LexicalEditor,
} from "lexical";
import { useTranslation } from "react-i18next";
import { useSignalHandler } from "./state/documentSignals";
import { MentionPlugin } from "./mentions/MentionPlugin";
import { PromptClipboardPlugin } from "./mentions/PromptClipboardPlugin";
import { $getPromptMarkdown } from "./mentions/promptSerialization";
import { INLINE_MENTION_TOKEN_PATTERN } from "./mentions/mentionMarkdown";
import {
  $createPromptMentionNode,
  PromptMentionNode,
} from "./mentions/nodes/PromptMentionNode";
import { PROGRAMMATIC_UPDATE_TAG } from "./mentions/editorUpdateTags";
import type { SessionRef } from "./mentions/mentionCatalog";
import type { Project, ProjectGit } from "./types";

const HISTORY_KEY = "khala-composer-history";
const HISTORY_MAX = 50;

export const MODELS = ["GLM-5.3", "GLM-5.3-Air", "GLM-5.3-Flash"] as const;
export type ModelId = (typeof MODELS)[number];

export type ProjectRef = Pick<Project, "id" | "name" | "git">;

function loadHistory(key: string): string[] {
  try {
    const map = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "{}") as Record<string, string[]>;
    return map[key] ?? [];
  } catch {
    return [];
  }
}

/** Panels are detectable in the document, independent of Lexical command registration order. */
const OPEN_PANEL_SELECTOR =
  '[data-testid="chat-mention-panel"], [data-testid="chat-context-menu"], [data-testid="chat-model-menu"], [data-testid="chat-project-menu"], [data-testid="chat-project-branch-menu"]';

interface Props {
  /** Seed content, read once at mount (the host remounts per session via key). */
  initialValue: string;
  onChange: (value: string) => void;
  /** Imperative surface for external writes (suggestions, build-in-chat). */
  apiRef?: RefObject<ComposerApi | null>;
  onSend: () => void;
  onStop: () => void;
  streaming: boolean;
  centered?: boolean; // rendered inside the empty state
  historyKey: string; // session id
  sessions?: SessionRef[]; // # panel candidates
  queue?: string[];
  onRemoveQueued?: (index: number) => void;
  queuePaused?: boolean;
  onResumeQueue?: () => void;
  /** Shell selections held by the host so composer remounts (draft ↔ session) keep them. */
  model: ModelId;
  onModelChange: (model: ModelId) => void;
  autoApprove: boolean;
  onToggleAutoApprove: () => void;
  projects: ProjectRef[];
  projectId?: string;
  /** Draft-only row: selects the next task's project (and branch) before it exists. */
  showProjectRow: boolean;
  onSelectProject: (projectId: string | undefined) => void;
  onSwitchBranch: (projectId: string, branch: string) => void;
  onNewProject: () => void;
}

/** Host-side handle into the editor; populated after mount, null when the
 * composer is not mounted. */
export interface ComposerApi {
  /** External write: rebuilds the editor content and syncs onChange. */
  setText(text: string): void;
  focus(): void;
}

/* Backfill revives inline tokens only ($skill, /command); link paths don't rebuild
 * reliably from plain text. */
function replaceEditorText(editor: LexicalEditor, text: string) {
  editor.update(
    () => {
      const root = $getRoot();
      root.clear();

      // $getPromptMarkdown separates paragraphs with \n\n; split symmetrically.
      for (const line of text.split("\n\n")) {
        const paragraph = $createParagraphNode();
        let cursor = 0;
        INLINE_MENTION_TOKEN_PATTERN.lastIndex = 0;
        for (const match of line.matchAll(INLINE_MENTION_TOKEN_PATTERN)) {
          const prefix = match[1] ?? "";
          const token = match[2] ?? "";
          if (!token) continue;
          const start = (match.index ?? 0) + prefix.length;
          if (start > cursor) paragraph.append($createTextNode(line.slice(cursor, start)));
          const category = token.startsWith("$") ? "skills" : "commands";
          paragraph.append(
            $createPromptMentionNode({
              id: `${category}:${token.slice(1)}`,
              category,
              label: token.slice(1),
              value: token.slice(1),
              markdown: token,
            }),
          );
          cursor = start + token.length;
        }
        if (cursor < line.length || paragraph.getChildrenSize() === 0) {
          paragraph.append($createTextNode(line.slice(cursor)));
        }
        root.append(paragraph);
      }

      root.getLastChild()?.selectEnd();
    },
    { tag: PROGRAMMATIC_UPDATE_TAG },
  );
}

/** One-way editor → parent emission. */
function MarkdownSyncPlugin({
  onMarkdownChange,
}: {
  onMarkdownChange: (markdown: string) => void;
}) {
  const [editor] = useLexicalComposerContext();
  const changeRef = useRef(onMarkdownChange);
  changeRef.current = onMarkdownChange;

  useLifecycle(() =>
    editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
      if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return;
      let markdown = "";
      editorState.read(() => {
        markdown = $getPromptMarkdown();
      });
      changeRef.current(markdown);
    }),
  );
  return null;
}

interface KeyboardHandlers {
  onSubmit: () => void;
  onStop: () => void;
  onHistory: (dir: -1 | 1) => void;
  canBrowseHistory: () => boolean;
  isBrowsing: () => boolean;
  streaming: () => boolean;
}

/** Keyboard dispatch; yields to the mention panel while it is open (see OPEN_PANEL_SELECTOR). */
function ComposerKeyboardPlugin({
  handlers,
  compositionEndedAtRef,
}: {
  handlers: KeyboardHandlers;
  compositionEndedAtRef: React.RefObject<number>;
}) {
  const [editor] = useLexicalComposerContext();
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useLifecycle(() => {
    const unregisterEnter = editor.registerCommand(
      KEY_ENTER_COMMAND,
      (event) => {
        if (event?.shiftKey) return false; // Shift+Enter falls through to a newline
        if (document.querySelector(OPEN_PANEL_SELECTOR)) return false;
        if (event?.isComposing) return false;
        if (event?.keyCode === 229) return false;
        // Safari: the committing Enter's keydown arrives after compositionend with
        // isComposing already false; the 30ms window closes that gap.
        if (Date.now() - compositionEndedAtRef.current < 30) return false;
        event?.preventDefault();
        handlersRef.current.onSubmit();
        return true;
      },
      COMMAND_PRIORITY_CRITICAL,
    );

    const unregisterEscape = editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      (event) => {
        if (document.querySelector(OPEN_PANEL_SELECTOR)) return false;
        if (!handlersRef.current.streaming()) return false;
        event?.preventDefault();
        handlersRef.current.onStop();
        return true;
      },
      COMMAND_PRIORITY_CRITICAL,
    );

    const unregisterUp = editor.registerCommand(
      KEY_ARROW_UP_COMMAND,
      (event) => {
        if (document.querySelector(OPEN_PANEL_SELECTOR)) return false;
        if (event?.shiftKey || event?.altKey || event?.ctrlKey || event?.metaKey) return false;
        if (!handlersRef.current.canBrowseHistory()) return false;
        event?.preventDefault();
        handlersRef.current.onHistory(-1);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL,
    );

    const unregisterDown = editor.registerCommand(
      KEY_ARROW_DOWN_COMMAND,
      (event) => {
        if (document.querySelector(OPEN_PANEL_SELECTOR)) return false;
        if (event?.shiftKey || event?.altKey || event?.ctrlKey || event?.metaKey) return false;
        if (!handlersRef.current.isBrowsing()) return false;
        event?.preventDefault();
        handlersRef.current.onHistory(1);
        return true;
      },
      COMMAND_PRIORITY_CRITICAL,
    );

    return () => {
      unregisterEnter();
      unregisterEscape();
      unregisterUp();
      unregisterDown();
    };
  });
  return null;
}

/** Exposes the editor instance to the Composer host (backfill, trigger insert, focus). */
function EditorHandlePlugin({ editorRef }: { editorRef: React.RefObject<LexicalEditor | null> }) {
  const [editor] = useLexicalComposerContext();
  useLifecycle(() => {
    editorRef.current = editor;
    return () => {
      editorRef.current = null;
    };
  });
  return null;
}

/** Stable reference: PlainTextPlugin's ErrorBoundary is a component type. */
function ComposerErrorBoundary({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function BranchSwitcher({
  git,
  projectId,
  open,
  menuRef,
  onToggle,
  onSelectBranch,
}: {
  git: ProjectGit;
  projectId: string;
  open: boolean;
  menuRef: RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onSelectBranch: (branch: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <span className="project-branch-wrap" ref={menuRef}>
      <button
        type="button"
        className="project-branch"
        data-testid="chat-project-branch"
        data-project={projectId}
        data-branch={git.currentBranch}
        onClick={onToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={t("composer.projectBranch")}
      >
        <GitBranch size={12} />
        <span className="project-branch-name">{git.currentBranch}</span>
        <ChevronDown size={11} />
      </button>
      {open && (
        <div className="chip-menu up left" data-testid="chat-project-branch-menu" role="listbox">
          {git.branches.map((b) => (
            <button
              key={b}
              type="button"
              className={`chip-menu-item${b === git.currentBranch ? " active" : ""}`}
              data-testid="chat-project-branch-option"
              data-branch={b}
              role="option"
              aria-selected={b === git.currentBranch}
              onClick={() => onSelectBranch(b)}
            >
              {b}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

export function Composer({
  initialValue,
  onChange,
  apiRef,
  onSend,
  onStop,
  streaming,
  centered = false,
  historyKey,
  sessions = [],
  queue = [],
  onRemoveQueued,
  queuePaused = false,
  onResumeQueue,
  model,
  onModelChange,
  autoApprove,
  onToggleAutoApprove,
  projects,
  projectId,
  showProjectRow,
  onSelectProject,
  onSwitchBranch,
  onNewProject,
}: Props) {
  const { t } = useTranslation();
  const editorRef = useRef<LexicalEditor | null>(null);
  /* One-way flow guard: latest editor-emitted markdown; a differing value = external write. */
  const lastEmittedMarkdownRef = useRef<string | null>(null);
  const compositionEndedAtRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [liveText, setLiveText] = useState(initialValue);
  const [modelOpen, setModelOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [branchOpen, setBranchOpen] = useState(false);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const branchMenuRef = useRef<HTMLDivElement | null>(null);
  const currentProject = projects.find((p) => p.id === projectId);
  const closeAllMenus = () => {
    setModelOpen(false);
    setProjectOpen(false);
    setBranchOpen(false);
  };

  const historyRef = useRef<string[]>(loadHistory(historyKey));
  const historyDraftRef = useRef("");
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const historyIndexRef = useRef(historyIndex);
  historyIndexRef.current = historyIndex;

  const recordHistory = useCallback(
    (text: string) => {
      const list = historyRef.current;
      setHistoryIndex(null);
      if (list[list.length - 1] === text) return;
      const next = [...list, text].slice(-HISTORY_MAX);
      historyRef.current = next;
      try {
        const raw = localStorage.getItem(HISTORY_KEY);
        const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
        map[historyKey] = next;
        localStorage.setItem(HISTORY_KEY, JSON.stringify(map));
      } catch {
        /* storage unavailable */
      }
    },
    [historyKey],
  );

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  /** The one place that stamps the emission guard and rebuilds editor content. */
  const writeEditor = useCallback((text: string) => {
    lastEmittedMarkdownRef.current = text;
    const editor = editorRef.current;
    if (editor) replaceEditorText(editor, text);
  }, []);

  const applyExternalText = useCallback(
    (text: string) => {
      writeEditor(text);
      onChangeRef.current(text);
    },
    [writeEditor],
  );

  const browseHistory = useCallback(
    (dir: -1 | 1) => {
      const list = historyRef.current;
      if (list.length === 0) return;
      const current = historyIndexRef.current;
      if (current === null && dir === -1) {
        historyDraftRef.current = lastEmittedMarkdownRef.current ?? "";
      }
      let next: number;
      if (dir === -1) {
        // Entering browse starts at the newest entry, not one past it.
        next = current === null ? list.length - 1 : current - 1;
      } else {
        next = current === null ? 0 : current + 1;
        if (next >= list.length) {
          setHistoryIndex(null);
          applyExternalText(historyDraftRef.current);
          return;
        }
      }
      if (next < 0) {
        setHistoryIndex(null);
        applyExternalText(historyDraftRef.current);
        return;
      }
      setHistoryIndex(next);
      applyExternalText(list[next]!);
    },
    [applyExternalText],
  );

  const handleMarkdownChange = useCallback(
    (markdown: string) => {
      setLiveText(markdown);
      if (markdown === lastEmittedMarkdownRef.current) return;
      lastEmittedMarkdownRef.current = markdown;
      if (historyIndexRef.current !== null) setHistoryIndex(null);
      onChangeRef.current(markdown);
    },
    [],
  );

  /* Streaming routes submit into the send queue (useMockChat.send). */
  const submit = useCallback(() => {
    const text = (lastEmittedMarkdownRef.current ?? "").trim();
    if (text === "") return;
    recordHistory(text);
    setAttachments([]);
    onSend();
    // The post-send clear must not be undoable: Ctrl+Z would resurrect the sent text
    // into parent state and re-arm the send button.
    writeEditor("");
    requestAnimationFrame(() => {
      editorRef.current?.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
    });
  }, [onSend, recordHistory, writeEditor]);

  const pickFiles = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  /* value reset lets re-picking the same file fire change again. */
  const handleFilesPicked = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAttachments((prev) => [...prev, ...files]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const removeAttachment = useCallback((index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const anyMenuOpen = modelOpen || projectOpen || branchOpen;
  useSignalHandler(
    "mousedown",
    (e) => {
      const target = e.target instanceof Node ? e.target : null;
      if (modelOpen && modelMenuRef.current && !modelMenuRef.current.contains(target)) setModelOpen(false);
      if (projectOpen && projectMenuRef.current && !projectMenuRef.current.contains(target)) setProjectOpen(false);
      if (branchOpen && branchMenuRef.current && !branchMenuRef.current.contains(target)) setBranchOpen(false);
    },
    anyMenuOpen,
  );
  useSignalHandler("wheel", closeAllMenus, anyMenuOpen);
  useSignalHandler(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        closeAllMenus();
        return;
      }
      if (!modelOpen || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : MODELS.length - 1;
      onModelChange(MODELS[(MODELS.indexOf(model) + step) % MODELS.length]);
    },
    anyMenuOpen,
  );

  /* Mount: seed content + host API. Child plugin registrations run first
   * (children before parents in the passive flush), so editorRef is live. */
  useLifecycle(() => {
    if (initialValue !== "") writeEditor(initialValue);
    if (apiRef) {
      apiRef.current = {
        setText: applyExternalText,
        focus: () => editorRef.current?.focus(),
      };
    }
    return () => {
      if (apiRef) apiRef.current = null;
    };
  });

  const keyboardHandlers = useMemo<KeyboardHandlers>(
    () => ({
      onSubmit: submit,
      onStop,
      onHistory: browseHistory,
      canBrowseHistory: () =>
        (lastEmittedMarkdownRef.current ?? "") === "" || historyIndexRef.current !== null,
      isBrowsing: () => historyIndexRef.current !== null,
      streaming: () => streaming,
    }),
    [browseHistory, streaming, submit, onStop],
  );

  const initialConfig = useMemo(
    () => ({
      namespace: "KhalaComposer",
      theme: { paragraph: "composer-paragraph" },
      nodes: [PromptMentionNode],
      onError: (error: Error) => {
        console.error("[Composer] editor error:", error);
      },
    }),
    [],
  );

  const [panelContainer, setPanelContainer] = useState<HTMLDivElement | null>(null);

  const placeholder = streaming
    ? t("composer.placeholderStreaming")
    : centered
      ? t("composer.placeholder")
      : t("composer.placeholderFollowUp");

  return (
    <div className={`composer-wrap${centered ? " centered" : ""}`}>
      {queue.length > 0 && onRemoveQueued && (
        <div className="composer-queue" data-testid="chat-queue" data-count={queue.length}>
          {queue.map((q, i) => (
            <span
              key={`${i}-${q}`}
              className="queue-chip"
              data-testid="chat-queue-item"
              data-index={i}
              title={q}
            >
              <span className="queue-chip-text">{q}</span>
              <button
                type="button"
                className="queue-chip-x"
                data-testid="chat-queue-remove"
                data-index={i}
                aria-label={t("composer.queueRemove")}
                title={t("composer.queueRemove")}
                onClick={() => onRemoveQueued(i)}
              >
                <X size={11} />
              </button>
            </span>
          ))}
          {queuePaused && !streaming && onResumeQueue && (
            <button
              type="button"
              className="chip chip-btn queue-resume"
              data-testid="chat-queue-resume"
              title={t("composer.queueResume")}
              onClick={onResumeQueue}
            >
              <Play size={11} />
              {t("composer.queueResume")}
            </button>
          )}
        </div>
      )}
      <div className="composer" data-testid="chat-composer">
        <input
          ref={fileInputRef}
          type="file"
          className="attach-input"
          multiple
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => handleFilesPicked(e.target.files)}
        />
        {showProjectRow && (
          <div className="composer-project">
            <span className="project-chip-wrap" ref={projectMenuRef}>
              {currentProject && (
                <button
                  type="button"
                  className="project-chip-x"
                  data-testid="chat-project-detach"
                  aria-label={t("composer.projectDetach")}
                  title={t("composer.projectDetach")}
                  onClick={() => {
                    onSelectProject(undefined);
                    setProjectOpen(false);
                  }}
                >
                  <X size={11} />
                </button>
              )}
              <button
                type="button"
                className="project-chip"
                data-testid="chat-project-chip"
                data-project={projectId ?? ""}
                onClick={() => {
                  setProjectOpen((o) => !o);
                  setBranchOpen(false);
                  setModelOpen(false);
                }}
                aria-haspopup="listbox"
                aria-expanded={projectOpen}
                title={t("composer.projectTitle")}
              >
                {currentProject ? <Folder size={12} /> : <FolderOpen size={12} />}
                <span className="project-chip-name">{currentProject?.name ?? t("composer.projectNone")}</span>
                <ChevronDown size={12} />
              </button>
              {projectOpen && (
                <div className="chip-menu left" data-testid="chat-project-menu" role="listbox">
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip-menu-item project-menu-item${p.id === projectId ? " active" : ""}`}
                      data-testid="chat-project-option"
                      data-project={p.id}
                      data-branch={p.git?.currentBranch ?? ""}
                      role="option"
                      aria-selected={p.id === projectId}
                      onClick={() => {
                        onSelectProject(p.id);
                        setProjectOpen(false);
                      }}
                    >
                      <Folder size={12} />
                      {p.name}
                    </button>
                  ))}
                  <div className="chip-menu-separator" />
                  <button
                    type="button"
                    className="chip-menu-item project-menu-item"
                    data-testid="chat-project-new"
                    onClick={() => {
                      setProjectOpen(false);
                      onNewProject();
                    }}
                  >
                    <FolderPlus size={12} />
                    {t("sidebar.newProject")}
                  </button>
                  <button
                    type="button"
                    className={`chip-menu-item project-menu-item${projectId === undefined ? " active" : ""}`}
                    data-testid="chat-project-option"
                    data-project="none"
                    role="option"
                    aria-selected={projectId === undefined}
                    onClick={() => {
                      onSelectProject(undefined);
                      setProjectOpen(false);
                    }}
                  >
                    <FolderOpen size={12} />
                    {t("composer.projectNone")}
                  </button>
                </div>
              )}
            </span>
            {currentProject?.git && (
              <BranchSwitcher
                git={currentProject.git}
                projectId={currentProject.id}
                open={branchOpen}
                menuRef={branchMenuRef}
                onToggle={() => {
                  setBranchOpen((o) => !o);
                  setProjectOpen(false);
                  setModelOpen(false);
                }}
                onSelectBranch={(branch) => {
                  onSwitchBranch(currentProject.id, branch);
                  setBranchOpen(false);
                }}
              />
            )}
          </div>
        )}
        {attachments.length > 0 && (
          <div className="composer-attachments" data-testid="chat-attachments" data-count={attachments.length}>
            {attachments.map((file, i) => (
              <span
                key={`${file.name}-${file.size}-${i}`}
                className="chip chip-btn attach-chip"
                data-testid="chat-attach-chip"
                data-index={i}
                title={file.name}
              >
                <FileText size={12} />
                <span className="attach-chip-name">{file.name}</span>
                <button
                  type="button"
                  className="queue-chip-x"
                  data-testid="chat-attach-remove"
                  data-index={i}
                  aria-label={t("composer.attachRemove")}
                  title={t("composer.attachRemove")}
                  onClick={() => removeAttachment(i)}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="composer-editor-wrap">
          <LexicalComposer initialConfig={initialConfig}>
            <EditorHandlePlugin editorRef={editorRef} />
            <PlainTextPlugin
              contentEditable={
                <ContentEditable
                  className="composer-input"
                  data-testid="chat-input"
                  aria-label={t("composer.messageInput")}
                  aria-placeholder={placeholder}
                  placeholder={<div className="composer-placeholder">{placeholder}</div>}
                  onCompositionEnd={() => {
                    compositionEndedAtRef.current = Date.now();
                  }}
                />
              }
              placeholder={null}
              ErrorBoundary={ComposerErrorBoundary}
            />
            <HistoryPlugin />
            <PromptClipboardPlugin />
            <MarkdownSyncPlugin onMarkdownChange={handleMarkdownChange} />
            <ComposerKeyboardPlugin
              handlers={keyboardHandlers}
              compositionEndedAtRef={compositionEndedAtRef}
            />
            <MentionPlugin sessions={sessions} container={panelContainer} />
          </LexicalComposer>
          <div
            ref={setPanelContainer}
            className="mention-panel-anchor"
            data-testid="chat-mention-anchor"
          />
        </div>
        <div className="composer-bar">
          <div className="composer-hints">
            <button
              type="button"
              className="icon-btn"
              data-testid="chat-attach"
              title={t("composer.attachTitle")}
              aria-label={t("composer.attachTitle")}
              onClick={pickFiles}
            >
              <Paperclip size={14} />
            </button>
            <button
              type="button"
              className="chip chip-btn"
              data-testid="chat-perm-mode"
              data-mode={autoApprove ? "auto" : "ask"}
              onClick={onToggleAutoApprove}
              title={t("blocks.permModeTitle")}
            >
              {autoApprove ? <ShieldCheck size={12} /> : <Shield size={12} />}
              {autoApprove ? t("blocks.permModeAuto") : t("blocks.permModeAsk")}
            </button>
          </div>
          <div className="composer-actions">
            <div className="model-select" ref={modelMenuRef}>
              <button
                type="button"
                className="chip chip-btn"
                data-testid="chat-model-chip"
                data-model={model}
                onClick={() => {
                  setModelOpen((o) => !o);
                  setProjectOpen(false);
                  setBranchOpen(false);
                }}
                aria-haspopup="listbox"
                aria-expanded={modelOpen}
              >
                {model}
                <ChevronDown size={12} />
              </button>
              {modelOpen && (
                <div className="chip-menu up" data-testid="chat-model-menu" role="listbox">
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
                        onModelChange(m);
                        setModelOpen(false);
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {streaming && liveText.trim() === "" ? (
              <button
                type="button"
                className="send-btn"
                data-testid="chat-stop"
                onClick={onStop}
                aria-label={t("composer.stop")}
                title={t("composer.stop")}
              >
                <span key="stop" className="send-icon">
                  <Square size={12} fill="currentColor" />
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="send-btn"
                data-testid="chat-send"
                onClick={submit}
                disabled={liveText.trim() === ""}
                aria-label={streaming ? t("composer.queueSend") : t("composer.send")}
                title={streaming ? t("composer.queueSend") : t("composer.send")}
              >
                <span key={streaming ? "queue" : "send"} className="send-icon">
                  <ArrowUp size={14} />
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
