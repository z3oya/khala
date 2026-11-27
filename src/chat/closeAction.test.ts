// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const invokeMock = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

beforeEach(() => {
  localStorage.clear();
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(undefined);
  vi.resetModules();
});

describe("closeAction store", () => {
  it("defaults to tray and announces exitOnClose=false on load", async () => {
    const mod = await import("./closeAction");
    expect(mod.getCloseAction()).toBe("tray");
    expect(invokeMock).toHaveBeenCalledWith("set_close_action", { exitOnClose: false });
  });

  it("restores a persisted exit setting and announces it on load", async () => {
    localStorage.setItem("khala-close-action", "exit");
    const mod = await import("./closeAction");
    expect(mod.getCloseAction()).toBe("exit");
    expect(invokeMock).toHaveBeenCalledWith("set_close_action", { exitOnClose: true });
  });

  it("falls back to tray on a bogus persisted value", async () => {
    localStorage.setItem("khala-close-action", "bogus");
    const mod = await import("./closeAction");
    expect(mod.getCloseAction()).toBe("tray");
  });

  it("setCloseAction persists and mirrors to the shell", async () => {
    const mod = await import("./closeAction");
    mod.setCloseAction("exit");
    expect(mod.getCloseAction()).toBe("exit");
    expect(localStorage.getItem("khala-close-action")).toBe("exit");
    expect(invokeMock).toHaveBeenCalledWith("set_close_action", { exitOnClose: true });
  });
});
