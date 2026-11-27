import { describe, expect, it } from "vitest";

const sources = import.meta.glob("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;

const isTest = (path: string) => /\.test\.(ts|tsx)$/.test(path);

const offenders = Object.entries(sources)
  .filter(([path, code]) => !isTest(path) && /useEffect\s*\(/.test(code))
  .map(([path]) => path);

describe("no-useEffect architecture guard", () => {
  it("production code has zero useEffect call sites", () => {
    expect(offenders).toEqual([]);
  });
});
