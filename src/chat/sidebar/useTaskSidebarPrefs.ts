/* Task sidebar prefs in localStorage("khala-task-sidebar-prefs"), cross-window synced. */
import { useSyncExternalStore } from "react";
import { createRefcountedStore } from "../state/createRefcountedStore";

export type SidebarView = "projects" | "grouped" | "timeline";

export interface TaskSidebarPrefs {
  view: SidebarView;
  expanded: Record<string, boolean>;
  collapsedGroups: string[];
  /** Collapsible zone ids in the projects view: "pinned" | "projects" | "unfiled". */
  collapsedZones: string[];
  /** Per-scope manual task order; key = `p:{projectId}` | "unfiled" (ordering.ts). */
  taskOrder: Record<string, string[]>;
}

const KEY = "khala-task-sidebar-prefs";
const LEGACY_KEY = "khala-sidebar-prefs";
const DEFAULTS: TaskSidebarPrefs = {
  view: "projects",
  expanded: {},
  collapsedGroups: [],
  collapsedZones: [],
  taskOrder: {},
};

function isView(v: unknown): v is SidebarView {
  return v === "projects" || v === "grouped" || v === "timeline";
}

function isTaskOrder(v: unknown): v is Record<string, string[]> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.values(v).every(
    (list) => Array.isArray(list) && list.every((id): id is string => typeof id === "string"),
  );
}

/* Legacy key best-effort: only chatView maps (daily → timeline). */
function migrateLegacy(): TaskSidebarPrefs {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return DEFAULTS;
    const legacy = JSON.parse(raw) as { chatView?: unknown };
    return { ...DEFAULTS, view: legacy.chatView === "daily" ? "timeline" : "projects" };
  } catch {
    return DEFAULTS;
  }
}

function read(): TaskSidebarPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return migrateLegacy();
    const p = JSON.parse(raw) as Partial<TaskSidebarPrefs>;
    return {
      view: isView(p.view) ? p.view : "projects",
      expanded: p.expanded && typeof p.expanded === "object" ? p.expanded : {},
      collapsedGroups: Array.isArray(p.collapsedGroups)
        ? p.collapsedGroups.filter((v): v is string => typeof v === "string")
        : [],
      collapsedZones: Array.isArray(p.collapsedZones)
        ? p.collapsedZones.filter((v): v is string => typeof v === "string")
        : [],
      taskOrder: isTaskOrder(p.taskOrder) ? p.taskOrder : {},
    };
  } catch {
    return DEFAULTS;
  }
}

let prefs = read();

function onStorage(e: StorageEvent) {
  if (e.key !== KEY) return;
  prefs = read();
  store.emit();
}

const store = createRefcountedStore(
  () => window.addEventListener("storage", onStorage),
  () => window.removeEventListener("storage", onStorage),
);

function getSnapshot(): TaskSidebarPrefs {
  return prefs;
}

function update(patch: Partial<TaskSidebarPrefs>): void {
  write({ ...prefs, ...patch });
}

function write(next: TaskSidebarPrefs): void {
  prefs = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full/blocked: keep in-memory prefs for the session
  }
  store.emit();
}

export function setSidebarView(view: SidebarView): void {
  update({ view });
}

export function setSessionExpanded(projectId: string, open: boolean): void {
  if (prefs.expanded[projectId] === open) return;
  write({ ...prefs, expanded: { ...prefs.expanded, [projectId]: open } });
}

export function toggleGroupCollapsed(groupId: string): void {
  const collapsed = prefs.collapsedGroups.includes(groupId)
    ? prefs.collapsedGroups.filter((g) => g !== groupId)
    : [...prefs.collapsedGroups, groupId];
  write({ ...prefs, collapsedGroups: collapsed });
}

export function toggleZoneCollapsed(zone: string): void {
  const collapsed = prefs.collapsedZones.includes(zone)
    ? prefs.collapsedZones.filter((z) => z !== zone)
    : [...prefs.collapsedZones, zone];
  write({ ...prefs, collapsedZones: collapsed });
}

export function useTaskSidebarPrefs() {
  useSyncExternalStore(store.subscribe, getSnapshot);
  return { prefs, update, setView: setSidebarView, setExpanded: setSessionExpanded, toggleGroupCollapsed, toggleZoneCollapsed };
}
