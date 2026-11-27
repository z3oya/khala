// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { addSignalListener } from "./documentSignals";

function fire(type: string): void {
  document.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
}

describe("documentSignals", () => {
  it("delivers while subscribed and stops after detach", () => {
    let calls = 0;
    const off = addSignalListener("mousedown", () => {
      calls += 1;
    });
    fire("mousedown");
    expect(calls).toBe(1);
    off();
    fire("mousedown");
    expect(calls).toBe(1);
  });

  it("keeps the channel alive while another listener remains", () => {
    let a = 0;
    let b = 0;
    const offA = addSignalListener("keydown", () => {
      a += 1;
    });
    const offB = addSignalListener("keydown", () => {
      b += 1;
    });
    offA();
    fire("keydown");
    expect(a).toBe(0);
    expect(b).toBe(1);
    offB();
    fire("keydown");
    expect(b).toBe(1);
  });

  it("serves the wheel channel", () => {
    let calls = 0;
    const off = addSignalListener("wheel", () => {
      calls += 1;
    });
    fire("wheel");
    expect(calls).toBe(1);
    off();
  });
});
