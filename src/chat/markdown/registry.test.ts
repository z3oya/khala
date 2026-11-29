/* Registry + routing tests over fixture plugins; the suite holds with and
 * without plugins/ present because it never imports plugins/*. */
import { describe, expect, it } from "vitest";
import { createFencedRegistry, resolveCodeRoute } from "./registry";
import type { BlockPlugin } from "./core/types";

const fixture = (id: string, langs: string[] = []): BlockPlugin => ({
  id,
  langs,
  load: async () => {
    throw new Error("fixtures are never loaded");
  },
});

const recognizerFixture = (id: string, consume: (i: number) => number | null): BlockPlugin => ({
  id,
  recognize: (_lines, i) => {
    const consumed = consume(i);
    return consumed === null ? null : { block: id, consumed };
  },
  BlockView: () => null,
});

const inlineFixture = (id: string): BlockPlugin => ({
  id,
  matchInline: () => [],
  mathInlineView: () => null,
});

describe("createFencedRegistry", () => {
  it("looks up by any declared lang", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa", "bbb"]));
    expect(reg.lookup("aaa")?.id).toBe("a");
    expect(reg.lookup("bbb")?.id).toBe("a");
  });

  it("normalizes the lookup lang (case + surrounding whitespace)", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(reg.lookup("  AAA ")).toBe(reg.lookup("aaa"));
    expect(reg.lookup("  AAA ")?.id).toBe("a");
  });

  it("misses for unclaimed langs", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(reg.lookup("ts")).toBeUndefined();
    expect(reg.lookup("")).toBeUndefined();
  });

  it("first registration wins on a lang collision", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("first", ["aaa"]));
    reg.register(fixture("second", ["aaa", "ccc"]));
    expect(reg.lookup("aaa")?.id).toBe("first");
    expect(reg.lookup("ccc")?.id).toBe("second");
  });

  it("skips empty normalized langs", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["  "]));
    expect(reg.lookup("")).toBeUndefined();
  });
});

describe("resolveCodeRoute", () => {
  it("routes a closed fence with a claimed lang to the plugin", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(resolveCodeRoute(true, "aaa", reg)?.id).toBe("a");
  });

  it("routes by normalized lang", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(resolveCodeRoute(true, "AAA", reg)?.id).toBe("a");
  });

  it("routes an unclosed fence to plain code even when the lang is claimed", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(resolveCodeRoute(false, "aaa", reg)).toBeNull();
  });

  it("routes a closed fence with an unclaimed lang to plain code", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(resolveCodeRoute(true, "ts", reg)).toBeNull();
  });
});

describe("recognizers", () => {
  it("joins the chain in registration order", () => {
    const reg = createFencedRegistry();
    reg.register(recognizerFixture("first", () => null));
    reg.register(recognizerFixture("second", () => 1));
    expect(reg.recognizers().map((p) => p.id)).toEqual(["first", "second"]);
  });

  it("ignores a recognizer without its BlockView", () => {
    const reg = createFencedRegistry();
    reg.register({ id: "lame", recognize: () => ({ block: 1, consumed: 1 }) });
    expect(reg.recognizers()).toEqual([]);
  });

  it("keeps plugins without a recognizer out of the chain", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("plain", ["aaa"]));
    expect(reg.recognizers()).toEqual([]);
  });
});

describe("inline math claim", () => {
  it("claims inline math when the pair is present", () => {
    const reg = createFencedRegistry();
    reg.register(inlineFixture("a"));
    expect(reg.inlineOwner()?.id).toBe("a");
  });

  it("first registration wins the inline claim", () => {
    const reg = createFencedRegistry();
    reg.register(inlineFixture("first"));
    reg.register(inlineFixture("second"));
    expect(reg.inlineOwner()?.id).toBe("first");
  });

  it("ignores a half-declared inline claim", () => {
    const reg = createFencedRegistry();
    reg.register({ id: "half", matchInline: () => [] });
    reg.register({ id: "half2", mathInlineView: () => null });
    expect(reg.inlineOwner()).toBeUndefined();
  });

  it("misses when nothing claims inline math", () => {
    const reg = createFencedRegistry();
    reg.register(fixture("a", ["aaa"]));
    expect(reg.inlineOwner()).toBeUndefined();
  });
});
