import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { daysAgo, type Lang } from "../i18n";
import type { Session } from "../types";
import type { TaskRowOps } from "./TaskRow";
import { MemoTaskRow } from "./TaskRow";
import { compareRecent, startOfDay, timelineKey, type TimelineKey } from "./ordering";

interface Props {
  sessions: Session[];
  ops: TaskRowOps;
}

export function TimelineView({ sessions, ops }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const today = startOfDay(Date.now());

  const sorted = useMemo(() => sessions.slice().sort(compareRecent), [sessions]);

  const buckets = useMemo(() => {
    const groups: [TimelineKey, Session[]][] = [];
    const map = new Map<TimelineKey, Session[]>();
    for (const s of sorted) {
      const key = timelineKey(s.updatedAtMs, today);
      const list = map.get(key);
      if (list) list.push(s);
      else {
        const fresh = [s];
        map.set(key, fresh);
        groups.push([key, fresh]);
      }
    }
    return groups;
  }, [sorted, today]);

  const heading = (key: TimelineKey): string => {
    if (key === "today") return t("common.today");
    if (key === "yesterday") return t("common.yesterday");
    if (key === "thisWeek") return t("common.thisWeek");
    if (key === "lastWeek") return t("common.lastWeek");
    if (key === "thisMonth") return t("common.thisMonth");
    if (key === "lastMonth") return t("common.lastMonth");
    if (key === "earlier") return t("common.earlier");
    return daysAgo(Number(key.slice(1)), lang);
  };

  return (
    <>
      {buckets.map(([key, items]) => (
        <div key={key} className="sb-zone" data-testid="task-timeline-group" data-key={key}>
          <div className="sb-zone-label static" data-testid="task-date-heading" data-key={key}>
            <span className="sb-zone-name">{heading(key)}</span>
          </div>
          <div className="sb-zone-body">
            {items.map((s) => (
              <MemoTaskRow key={s.id} session={s} ops={ops} testid="task-item-timeline" />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
