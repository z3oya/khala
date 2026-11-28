// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import i18next from "i18next";
import { daysAgo, initI18n, localeOf, relTime } from "./index";

beforeEach(() => {
  localStorage.clear();
  initI18n();
});

afterEach(() => {
  void i18next.changeLanguage("zh");
});

describe("initI18n", () => {
  it("is idempotent and leaves the instance usable", () => {
    initI18n();
    initI18n();
    expect(i18next.isInitialized).toBe(true);
    expect(["zh", "en"]).toContain(i18next.language);
  });

  it("resolves zh-CN / en-US locales", () => {
    expect(localeOf("zh")).toBe("zh-CN");
    expect(localeOf("en")).toBe("en-US");
  });

  it("updates <html lang> on languageChanged", async () => {
    await i18next.changeLanguage("en");
    expect(document.documentElement.lang).toBe("en");
    await i18next.changeLanguage("zh");
    expect(document.documentElement.lang).toBe("zh-CN");
  });
});

describe("t() interpolation and plurals", () => {
  it("interpolates named options", async () => {
    await i18next.changeLanguage("zh");
    expect(i18next.t("common.contextUsage", { n: 38 })).toBe("上下文用量 38%");
    await i18next.changeLanguage("en");
    expect(i18next.t("common.contextUsage", { n: 12 })).toBe("Context usage 12%");
  });

  it("picks the English plural category from {{count}}", async () => {
    await i18next.changeLanguage("en");
    expect(i18next.t("blocks.matches", { count: 1 })).toBe("1 match");
    expect(i18next.t("blocks.matches", { count: 3 })).toBe("3 matches");
    expect(i18next.t("blocks.moreLines", { count: 1 })).toBe("1 more line");
    expect(i18next.t("blocks.moreLines", { count: 9 })).toBe("9 more lines");
    expect(i18next.t("settings.values.records", { count: 3 })).toBe("3 records");
    expect(i18next.t("settings.greetTimes", { count: 5 })).toBe("5 times");
  });

  it("uses the single zh (other) form for any count", async () => {
    await i18next.changeLanguage("zh");
    expect(i18next.t("blocks.matches", { count: 1 })).toBe("1 个匹配");
    expect(i18next.t("blocks.matches", { count: 9 })).toBe("9 个匹配");
    expect(i18next.t("settings.values.records", { count: 3 })).toBe("3 条");
  });
});

describe("relTime", () => {
  it("falls back to justNow under a minute", async () => {
    await i18next.changeLanguage("zh");
    expect(relTime(Date.now() - 30_000, "zh")).toBe("刚刚");
    await i18next.changeLanguage("en");
    expect(relTime(Date.now() - 30_000, "en")).toBe("just now");
  });

  it("formats minutes / hours / days via RelativeTimeFormat", async () => {
    await i18next.changeLanguage("en");
    expect(relTime(Date.now() - 5 * 60_000, "en")).toBe("5 minutes ago");
    expect(relTime(Date.now() - 2 * 3_600_000, "en")).toBe("2 hours ago");
    expect(relTime(Date.now() - 3 * 86_400_000, "en")).toBe("3 days ago");
    await i18next.changeLanguage("zh");
    expect(relTime(Date.now() - 5 * 60_000, "zh")).toBe("5分钟前");
    expect(relTime(Date.now() - 3 * 86_400_000, "zh")).toBe("3天前");
  });

  it("renders timeline buckets with daysAgo", () => {
    expect(daysAgo(7, "en")).toBe("7 days ago");
    expect(daysAgo(7, "zh")).toBe("7天前");
  });
});
