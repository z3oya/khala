/* Task-list ordering + timeline date buckets. */
import type { Session } from "../types";

export const DAY = 86_400_000;

export function compareTasks(a: Session, b: Session): number {
  const aRun = a.status === "streaming";
  const bRun = b.status === "streaming";
  if (aRun !== bRun) return aRun ? -1 : 1;
  if (aRun && bRun) return b.createdAtMs - a.createdAtMs;
  return b.updatedAtMs - a.updatedAtMs;
}

export function compareRecent(a: Session, b: Session): number {
  return b.updatedAtMs - a.updatedAtMs;
}

export function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function startOfWeek(today: number): number {
  const d = new Date(today);
  const dow = (d.getDay() + 6) % 7;
  return today - dow * DAY;
}

export type TimelineKey =
  | "today"
  | "yesterday"
  | `d${number}`
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "earlier";

export function timelineKey(ms: number, today: number): TimelineKey {
  const day = startOfDay(ms);
  if (day === today) return "today";
  if (day === today - DAY) return "yesterday";
  if (day > today - 7 * DAY) return `d${Math.round((today - day) / DAY)}`;
  const weekStart = startOfWeek(today);
  if (day >= weekStart) return "thisWeek";
  if (day >= weekStart - 7 * DAY) return "lastWeek";
  const monthStart = new Date(today);
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  if (day >= monthStart.getTime()) return "thisMonth";
  const prevMonth = new Date(monthStart);
  prevMonth.setMonth(prevMonth.getMonth() - 1);
  if (day >= prevMonth.getTime()) return "lastMonth";
  return "earlier";
}

/** Sidebar scope keys: `p:{projectId}` for a project's children, "unfiled" for the footer zone. */
export const UNFILED_SCOPE = "unfiled";
export function projectScope(projectId: string): string {
  return `p:${projectId}`;
}

/**
 * Manual-order merge for one drag scope: sessions absent from the saved order
 * keep recency order (compareTasks, running-first) on top; the manual segment
 * follows the saved sequence verbatim — inside it manual order wins over
 * running-state so a dragged list stays put.
 */
export function mergeScopeOrder(sessions: Session[], savedOrder: string[]): Session[] {
  const ids = new Set(sessions.map((s) => s.id));
  const manual = [...new Set(savedOrder)].filter((id) => ids.has(id));
  if (manual.length === 0) return sessions.slice().sort(compareTasks);
  const manualSet = new Set(manual);
  const rest = sessions.filter((s) => !manualSet.has(s.id)).sort(compareTasks);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  return [...rest, ...manual.map((id) => byId.get(id)!)];
}

export function dropPosOf(activeIndex: number, overIndex: number): "before" | "after" {
  return activeIndex > overIndex ? "before" : "after";
}
