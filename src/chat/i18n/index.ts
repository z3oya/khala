import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { zh } from "./locales/zh";
import { en } from "./locales/en";

export type Lang = "zh" | "en";
export type LangSetting = "auto" | Lang;

export const LOCALES: { id: Lang; nativeLabel: string }[] = [
  { id: "zh", nativeLabel: "简体中文" },
  { id: "en", nativeLabel: "English" },
];

const STORAGE_KEY = "khala-lang";
/* Same-document echo: storage events never fire in the window that wrote. */
const LANG_EVENT = "khala-lang-changed";

function isLang(v: unknown): v is Lang {
  return v === "zh" || v === "en";
}

function isSetting(v: unknown): v is LangSetting {
  return v === "auto" || isLang(v);
}

function readSetting(): LangSetting {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isSetting(raw) ? raw : "auto";
  } catch {
    return "auto";
  }
}

export function getLangSetting(): LangSetting {
  return readSetting();
}

function navigatorLang(): Lang {
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

function resolve(setting: LangSetting): Lang {
  return setting === "auto" ? navigatorLang() : setting;
}

/** Dotted leaf-key union of the zh resources, for static tables holding keys.
 * A `_other` plural leaf also emits its base key ("records_other" → "records"):
 * passing the base key with {{count}} lets i18next pick the plural category. */
type Leaves<T> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? `${K}.${Leaves<T[K]>}`
        : K | (K extends `${infer Base}_other` ? Base : never);
    }[keyof T & string]
  : never;
export type MsgKey = Leaves<typeof zh>;

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof zh };
  }
}

function applyDocumentLang(lng: string): void {
  document.documentElement.lang = lng === "zh" ? "zh-CN" : "en";
}

function applyFromStorage(): void {
  const target = resolve(readSetting());
  if (i18next.isInitialized && i18next.language !== target) void i18next.changeLanguage(target);
}

function onStorage(e: StorageEvent): void {
  if (e.key === STORAGE_KEY) applyFromStorage();
}

function onLanguageChange(): void {
  if (readSetting() === "auto") applyFromStorage();
}

function onLanguageChanged(lng: string): void {
  applyDocumentLang(lng);
}

let listenersAttached = false;

/** Synchronous i18next init + language listeners; call once before the React root mounts.
 * Re-calling after init is a no-op except for re-syncing to the persisted setting. */
export function initI18n(): void {
  if (!i18next.isInitialized) {
    i18next.use(initReactI18next).init({
      resources: { zh: { translation: zh }, en: { translation: en } },
      lng: resolve(readSetting()),
      fallbackLng: "en",
      supportedLngs: ["zh", "en"],
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });
    applyDocumentLang(i18next.language ?? "en");
  } else {
    applyFromStorage();
  }
  if (!listenersAttached) {
    listenersAttached = true;
    window.addEventListener("storage", onStorage);
    window.addEventListener(LANG_EVENT, applyFromStorage);
    window.addEventListener("languagechange", onLanguageChange);
    i18next.on("languageChanged", onLanguageChanged);
  }
}

/** Persist the setting, echo to same-document listeners, switch the live language.
 * changeLanguage always fires languageChanged (even for the same resolved
 * language, e.g. zh → auto on a zh OS) so active-option highlights refresh. */
export function setLangSetting(next: LangSetting): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(LANG_EVENT));
  } catch {
    // storage full/blocked: fall through and apply for this session only
  }
  if (i18next.isInitialized) void i18next.changeLanguage(resolve(next));
}

export function localeOf(lang: Lang): string {
  return lang === "zh" ? "zh-CN" : "en-US";
}

export function relTime(ms: number, lang: Lang): string {
  const diff = Date.now() - ms;
  if (diff < 60_000) return i18next.getFixedT(lang)("common.justNow");
  const rtf = new Intl.RelativeTimeFormat(localeOf(lang), { numeric: "auto" });
  if (diff < 3_600_000) return rtf.format(-Math.floor(diff / 60_000), "minute");
  if (diff < 86_400_000) return rtf.format(-Math.floor(diff / 3_600_000), "hour");
  return rtf.format(-Math.floor(diff / 86_400_000), "day");
}

export function daysAgo(days: number, lang: Lang): string {
  return new Intl.RelativeTimeFormat(localeOf(lang), { numeric: "auto" }).format(-days, "day");
}
