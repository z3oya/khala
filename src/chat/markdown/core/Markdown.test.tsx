// @vitest-environment happy-dom
/* Rendering smoke tests for the table branch: DOM shape, alignment, and the
 * streaming pin — a header row without its delimiter row stays a paragraph.
 * The characterization suite pins the whole pipeline's DOM output across
 * core and plugin layers. */
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRoot } from "react-dom/client";
import { Markdown } from "./Markdown";
import { initI18n } from "../../i18n";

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

describe("Markdown pipeline characterization", () => {
  it("renders a full mixed document into the pinned DOM shape", () => {
    const container = render(
      [
        "## 计划",
        "",
        "含 **粗体**、`代码` 与 [链接](https://example.com) 的段落。",
        "",
        "- 甲",
        "- 乙",
        "",
        "1. 一",
        "2. 二",
        "",
        "| 左 | 右 |",
        "| :-- | --: |",
        "| a | b |",
        "",
        "尾段。",
      ].join("\n"),
    );
    expect(q(container, "h2.md-h2")).toHaveLength(1);
    expect(q(container, "h2.md-h2")[0].textContent).toBe("计划");
    expect(q(container, "p.md-p")).toHaveLength(2);
    const para = q(container, "p.md-p")[0];
    expect(para.querySelector("strong")?.textContent).toBe("粗体");
    expect(para.querySelector("code.md-code-inline")?.textContent).toBe("代码");
    const anchor = para.querySelector("a.md-link");
    expect(anchor?.getAttribute("href")).toBe("https://example.com");
    expect(q(container, "ul.md-ul li")).toHaveLength(2);
    expect(q(container, "ol.md-ol li")).toHaveLength(2);
    expect(q(container, "table.md-table tbody td")).toHaveLength(2);
    expect(q(container, "p.md-p")[1].textContent).toBe("尾段。");
  });

  it("renders an unclosed fence as a plain code block", () => {
    const container = render("```text\nconst x = 1");
    const block = container.querySelector('[data-testid="chat-code-block"]');
    expect(block).not.toBeNull();
    expect(block!.querySelector("code")?.textContent).toBe("const x = 1");
    expect(container.querySelector('[data-testid="chat-diagram-block"]')).toBeNull();
  });

  it("renders a closed plain fence with the copy chrome", () => {
    const container = render("```text\nconst x = 1\n```\n后文");
    expect(container.querySelector('[data-testid="chat-code-block"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="chat-code-copy"]')).not.toBeNull();
    expect(q(container, "p.md-p")).toHaveLength(1);
  });

  it("keeps an unclosed $$ run as plain paragraph text", () => {
    const container = render("前文\n$$\nx = 1");
    expect(container.querySelector(".md-math")).toBeNull();
    const paras = container.querySelectorAll("p.md-p");
    expect(paras).toHaveLength(1);
    expect(paras[0].textContent).toBe("前文\n$$\nx = 1");
  });

  it("hands a closed $$ block to the math host in its loading state", () => {
    const container = render("$$\nx = 1\n$$");
    expect(container.querySelector(".md-math")).not.toBeNull();
  });

  it("keeps inline math pending as the raw $...$ text", () => {
    const container = render("值 $x$ 与 $5 to $10 的价格。");
    expect(container.querySelector("p.md-p")?.textContent).toBe("值 $x$ 与 $5 to $10 的价格。");
    expect(container.querySelector(".md-math-inline")).toBeNull();
  });
});

function q(container: HTMLElement, sel: string) {
  return container.querySelectorAll(sel);
}
