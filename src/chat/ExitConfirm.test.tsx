// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { ExitConfirm } from "./ExitConfirm";
import { I18nProvider } from "./i18n";

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const tauriWindow = vi.hoisted(() => ({
  label: "main",
  listen: vi.fn(),
}));
const invokeMock = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => tauriWindow }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

let harness: { container: HTMLElement; root: ReturnType<typeof createRoot> } | null = null;

function mount(): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <I18nProvider>
        <ExitConfirm />
      </I18nProvider>,
    );
  });
  harness = { container, root };
  return container;
}

const q = (container: HTMLElement, testid: string) =>
  container.querySelector(`[data-testid="${testid}"]`);

function fireTrayEvent(): void {
  const handler = tauriWindow.listen.mock.calls[0][1] as () => void;
  act(() => handler());
}

function click(container: HTMLElement, testid: string): void {
  act(() => {
    q(container, testid)!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

beforeEach(() => {
  document.body.innerHTML = "";
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
  tauriWindow.label = "main";
  tauriWindow.listen.mockReset();
  tauriWindow.listen.mockResolvedValue(() => {});
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(undefined);
});

afterEach(() => {
  const current = harness;
  if (current) {
    act(() => current.root.unmount());
    harness = null;
  }
});

describe("ExitConfirm", () => {
  it("subscribes in the main window and renders nothing while closed", () => {
    const container = mount();
    expect(tauriWindow.listen).toHaveBeenCalledTimes(1);
    expect(q(container, "exit-confirm-dialog")).toBeNull();
  });

  it("stays inert in child windows", () => {
    tauriWindow.label = "app-clock";
    const container = mount();
    expect(tauriWindow.listen).not.toHaveBeenCalled();
    expect(q(container, "exit-confirm-dialog")).toBeNull();
  });

  it("opens on the tray event and confirms via the exit_app command", () => {
    const container = mount();
    fireTrayEvent();
    expect(q(container, "exit-confirm-dialog")).not.toBeNull();
    click(container, "exit-confirm-ok");
    expect(invokeMock).toHaveBeenCalledWith("exit_app");
  });

  it("cancel closes without invoking exit", () => {
    const container = mount();
    fireTrayEvent();
    click(container, "exit-confirm-cancel");
    expect(q(container, "exit-confirm-dialog")).toBeNull();
    expect(invokeMock.mock.calls.filter(([cmd]) => cmd === "exit_app")).toHaveLength(0);
  });

  it("Escape closes the dialog", () => {
    const container = mount();
    fireTrayEvent();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(q(container, "exit-confirm-dialog")).toBeNull();
  });
});
