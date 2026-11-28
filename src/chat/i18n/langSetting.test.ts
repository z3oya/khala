// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

/* resetModules rebuilds the i18next singleton, so every dynamic import below
 * re-runs initI18n() against a fresh instance (closeAction.test.ts pattern).
 * The i18next default export must come from the same fresh registry — the
 * statically imported one would be a different, stale instance. */
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

async function fresh() {
  const mod = await import("./index");
  const { default: i18next } = await import("i18next");
  mod.initI18n();
  return { mod, i18next };
}

async function mockNavigatorLanguage(lang: string): Promise<void> {
  vi.spyOn(window.navigator, "language", "get").mockReturnValue(lang);
}

describe("langSetting store", () => {
  it("defaults to auto and resolves to the navigator language", async () => {
    await mockNavigatorLanguage("zh-CN");
    const { mod, i18next } = await fresh();
    expect(mod.getLangSetting()).toBe("auto");
    expect(i18next.language).toBe("zh");
  });

  it("auto resolves to en on an English navigator", async () => {
    await mockNavigatorLanguage("en-US");
    const { i18next } = await fresh();
    expect(i18next.language).toBe("en");
  });

  it("restores a persisted explicit language", async () => {
    localStorage.setItem("khala-lang", "en");
    const { i18next } = await fresh();
    expect(i18next.language).toBe("en");
  });

  it("falls back to auto on a bogus persisted value", async () => {
    localStorage.setItem("khala-lang", "bogus");
    const { mod } = await fresh();
    expect(mod.getLangSetting()).toBe("auto");
  });

  it("setLangSetting persists and switches the live language", async () => {
    const { mod, i18next } = await fresh();
    mod.setLangSetting("en");
    await vi.waitFor(() => expect(i18next.language).toBe("en"));
    expect(mod.getLangSetting()).toBe("en");
    expect(localStorage.getItem("khala-lang")).toBe("en");
    mod.setLangSetting("zh");
    await vi.waitFor(() => expect(i18next.language).toBe("zh"));
  });

  it("auto after explicit falls back to the navigator language", async () => {
    await mockNavigatorLanguage("en-US");
    const { mod, i18next } = await fresh();
    mod.setLangSetting("zh");
    await vi.waitFor(() => expect(i18next.language).toBe("zh"));
    mod.setLangSetting("auto");
    await vi.waitFor(() => expect(i18next.language).toBe("en"));
    expect(mod.getLangSetting()).toBe("auto");
    expect(localStorage.getItem("khala-lang")).toBe("auto");
  });

  it("follows a storage event written by another window", async () => {
    await mockNavigatorLanguage("zh-CN");
    const { i18next } = await fresh();
    expect(i18next.language).toBe("zh");
    localStorage.setItem("khala-lang", "en");
    window.dispatchEvent(new StorageEvent("storage", { key: "khala-lang" }));
    await vi.waitFor(() => expect(i18next.language).toBe("en"));
  });

  it("ignores storage events for other keys", async () => {
    await mockNavigatorLanguage("zh-CN");
    const { i18next } = await fresh();
    localStorage.setItem("khala-theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "khala-theme" }));
    expect(i18next.language).toBe("zh");
  });

  it("re-resolves auto on the OS languagechange event", async () => {
    const spy = vi.spyOn(window.navigator, "language", "get").mockReturnValue("zh-CN");
    const { i18next } = await fresh();
    expect(i18next.language).toBe("zh");
    spy.mockReturnValue("en-US");
    window.dispatchEvent(new Event("languagechange"));
    await vi.waitFor(() => expect(i18next.language).toBe("en"));
  });

  it("same-document echo applies after setLangSetting's own write", async () => {
    const { mod } = await fresh();
    const echo = vi.fn();
    window.addEventListener("khala-lang-changed", echo);
    mod.setLangSetting("en");
    expect(echo).toHaveBeenCalledTimes(1);
    expect(mod.getLangSetting()).toBe("en");
    window.removeEventListener("khala-lang-changed", echo);
  });
});
