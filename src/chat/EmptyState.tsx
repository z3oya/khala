import type { ReactNode } from "react";
import { Feather } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

interface Props {
  composer: ReactNode;
}

function greeting(t: TFunction): string {
  const h = new Date().getHours();
  if (h < 6) return t("common.greeting.lateNight");
  if (h < 12) return t("common.greeting.morning");
  if (h < 18) return t("common.greeting.afternoon");
  return t("common.greeting.evening");
}

export function EmptyState({ composer }: Props) {
  const { t } = useTranslation();
  return (
    <div className="chat-empty" data-testid="chat-empty">
      <span className="empty-mark">
        <Feather size={26} />
      </span>
      <h1 className="empty-title">{greeting(t)}</h1>
      <p className="empty-sub">{t("common.emptySubtitle")}</p>
      {composer}
    </div>
  );
}
