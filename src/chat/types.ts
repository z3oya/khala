/*
 * Mock domain types. camelCase mirrors the khala-core DTO conventions
 * (AGENTS.md) so these shapes can become real Rust DTOs; contentBlocks
 * follows claudian's StreamChunk contract.
 */

export type ToolStatus = "running" | "done" | "error";
/** Runtime stream state; "unread" moved to Session.unreadAtMs (timestamp). */
export type SessionStatus = "idle" | "streaming" | "error";
export type PermissionDecision = "allowOnce" | "alwaysAllow" | "deny";

/** Blank placeholder pages reachable from the sidebar nav. */
export type PlaceholderPage = "automation" | "plugins" | "assistant";

/** Main-frame views switched by the shell (chat-root[data-view]). */
export type View = "chat" | "settings" | "apps" | PlaceholderPage;

/** Virtual project grouping tasks (mirrors khala-core's future project DTO). */
export interface Project {
  id: string;
  name: string;
  path?: string;
  /** Present = the project is a git repo; branches includes currentBranch. */
  git?: ProjectGit;
  group?: string;
  pinned: boolean;
  createdAtMs: number;
}

export interface ProjectGit {
  currentBranch: string;
  branches: string[];
}

export type GroupColor = "gray" | "red" | "orange" | "yellow" | "green" | "blue" | "purple";

export interface TaskGroup {
  id: string;
  name: string;
  color: GroupColor;
}

export interface ChangeSummary {
  fileCount: number;
  added: number;
  removed: number;
}

export interface DiffLine {
  kind: "equal" | "add" | "del";
  oldLine?: number;
  newLine?: number;
  text: string;
}

export interface DiffHunk {
  header: string; // e.g. "@@ -12,7 +12,9 @@"
  lines: DiffLine[];
}

export interface TodoItem {
  text: string;
  state: "done" | "inProgress" | "pending";
}

export type ToolDetail =
  | { tool: "bash"; command: string; outputLines: string[]; exitCode?: number; hiddenLines?: number }
  | { tool: "read"; path: string; lineCount: number; preview?: string[] }
  | { tool: "grep"; pattern: string; matchCount: number; files: string[] }
  | { tool: "glob"; pattern: string; matchCount: number; files: string[] }
  | { tool: "write"; path: string; hunks: DiffHunk[] }
  | { tool: "edit"; path: string; hunks: DiffHunk[] }
  | { tool: "todo"; items: TodoItem[] }
  | { tool: "webFetch"; url: string; title: string };

export interface ToolCallBlock {
  kind: "tool";
  id: string;
  name: string; // display name, e.g. "Bash"
  status: ToolStatus;
  summary: string;
  detail: ToolDetail;
}

export interface ThinkingBlock {
  kind: "thinking";
  id: string;
  startedAtMs: number;
  durationMs?: number; // undefined → live, timer still counting
  text: string;
}

export interface TextBlock {
  kind: "text";
  id: string;
  markdown: string;
}

export interface PermissionBlock {
  kind: "permission";
  id: string;
  toolName: string;
  summary: string;
  command?: string;
  decision?: PermissionDecision; // undefined → pending
}

export type ContentBlock = TextBlock | ThinkingBlock | ToolCallBlock | PermissionBlock;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  atMs: number;
  blocks: ContentBlock[];
  streaming?: boolean;
}

/** Persistable session attributes — the DTO line; drop status/messages to serialize. */
export interface SessionMeta {
  id: string;
  title: string;
  /** Set by manual rename so an auto-title never clobbers it. */
  titleOverridden: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  projectId?: string;
  groupId?: string;
  pinned: boolean;
  archived: boolean;
  /** Unread marker; cleared on select via expected-value compare. */
  unreadAtMs?: number;
  changeSummary?: ChangeSummary;
}

/** Full in-memory session: meta + display status + transcript. */
export interface Session extends SessionMeta {
  status: SessionStatus;
  messages: ChatMessage[];
}

export interface Draft {
  projectId?: string;
  groupId?: string;
  text: string;
}

export function diffStats(hunks: DiffHunk[]): { add: number; del: number } {
  let add = 0;
  let del = 0;
  for (const h of hunks) {
    for (const l of h.lines) {
      if (l.kind === "add") add += 1;
      else if (l.kind === "del") del += 1;
    }
  }
  return { add, del };
}
