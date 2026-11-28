/* Gear right-click menu: anchored above the button; theme/language side flyouts. */
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ChatContextMenu, type CtxItem } from "./ChatContextMenu";
import { THEME_OPTIONS } from "./SettingsView";
import { getLangSetting, LOCALES, setLangSetting, type LangSetting } from "./i18n";
import { useTheme } from "./useTheme";

interface Props {
  x: number;
  y: number;
  theme: ReturnType<typeof useTheme>;
  onClose: () => void;
}

export function SettingsGearMenu({ x, y, theme, onClose }: Props) {
  const { t } = useTranslation();
  const setting = getLangSetting();

  const items: CtxItem[] = useMemo(
    () => [
      {
        key: "theme",
        label: t("settings.rows.theme"),
        submenu: THEME_OPTIONS.map((opt) => ({
          key: `theme-${opt.id}`,
          label: t(opt.labelKey),
          checked: theme.setting === opt.id,
          action: () => theme.setSetting(opt.id),
        })),
      },
      {
        key: "language",
        label: t("settings.rows.language"),
        submenu: [
          {
            key: "lang-auto",
            label: t("settings.langAuto"),
            checked: setting === "auto",
            action: () => setLangSetting("auto"),
          },
          ...LOCALES.map((opt) => ({
            key: `lang-${opt.id}`,
            label: opt.nativeLabel,
            checked: setting === opt.id,
            action: () => setLangSetting(opt.id as LangSetting),
          })),
        ],
      },
    ],
    [t, setting, theme.setting, theme.setSetting],
  );

  return <ChatContextMenu x={x} y={y} openUp items={items} onClose={onClose} />;
}
