// @vitest-environment happy-dom
/* Rendering smoke tests for the table branch: DOM shape, alignment, and the
 * streaming pin — a header row without its delimiter row stays a paragraph. */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRoot } from "react-dom/client";
import { Markdown } from "./Markdown";
import { initI18n } from "../i18n";

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let harness: { container: HTMLElement; root: ReturnType<typeof createRoot> } | null = null;

function render(markdown: string): HTMLElement {
  initI18n();
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<Markdown markdown={markdown} />);
  });
  harness = { container, root };
  return container;
}

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  const current = harness;
  if (current) {
    act(() => current.root.unmount());
    current.container.remove();
    harness = null;
  }
});

describe("Markdown tables", () => {
  it("renders a fenced table with header, body and alignment", () => {
    const container = render("| left | right |\n| :--- | ---: |\n| a | **b** |");
    const table = container.querySelector("table.md-table");
    expect(table).not.toBeNull();
    const heads = table!.querySelectorAll<HTMLElement>("thead th");
    expect(heads).toHaveLength(2);
    expect(heads[0].textContent).toBe("left");
    expect(heads[0].style.textAlign).toBe("left");
    expect(heads[1].style.textAlign).toBe("right");
    expect(heads[0].getAttribute("scope")).toBe("col");
    const cells = table!.querySelectorAll("tbody td");
    expect(cells).toHaveLength(2);
    expect(cells[0].textContent).toBe("a");
    expect(cells[1].querySelector("strong")?.textContent).toBe("b");
  });

  it("keeps a half-received table as a plain paragraph", () => {
    const container = render("| a | b |");
    expect(container.querySelector("table.md-table")).toBeNull();
    expect(container.querySelector("p.md-p")?.textContent).toBe("| a | b |");
  });

  it("keeps inline code working inside cells", () => {
    const container = render("| h |\n| --- |\n| `x` |");
    expect(container.querySelector("tbody td code")?.textContent).toBe("x");
  });
});
