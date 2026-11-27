// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { getViewport, store } from "./viewportStore";

interface TestWindow {
  happyDOM: { setViewport(size: { width: number; height: number }): void };
}

const setViewport = (width: number, height: number) =>
  (window as unknown as TestWindow).happyDOM.setViewport({ width, height });

describe("viewportStore", () => {
  it("snapshot identity is stable while the size is unchanged", () => {
    expect(getViewport()).toBe(getViewport());
  });

  it("notifies subscribers on size change and updates the snapshot", () => {
    setViewport(1000, 800);
    let notified = 0;
    let seen = getViewport();
    const off = store.subscribe(() => {
      notified += 1;
      seen = getViewport();
    });
    setViewport(800, 600);
    expect(notified).toBe(1);
    expect(seen.width).toBe(800);
    expect(seen.height).toBe(600);
    off();
  });

  it("stops notifying after the last unsubscribe", () => {
    let notified = 0;
    const off = store.subscribe(() => {
      notified += 1;
    });
    off();
    setViewport(500, 400);
    expect(notified).toBe(0);
  });
});
