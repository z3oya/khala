/* Independent blank placeholder pages (automation / plugins / assistant):
 * centered mark + title + hint, no interactions. */
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PlaceholderPage } from "./types";

interface Props {
  page: PlaceholderPage;
  icon: LucideIcon;
  title: string;
}

export function PlaceholderView({ page, icon: Icon, title }: Props) {
  const { t } = useTranslation();
  return (
    <main className="page-placeholder" data-testid="chat-placeholder-page" data-page={page}>
      <span className="ph-mark" aria-hidden>
        <Icon size={22} />
      </span>
      <h2 className="ph-title">{title}</h2>
      <p className="ph-hint">{t("common.comingSoon")}</p>
    </main>
  );
}
