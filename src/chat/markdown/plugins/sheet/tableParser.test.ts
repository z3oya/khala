/* Table parser tests: the streaming byte-identity pin (header row without
 * a delimiter row stays null), the GFM alignment/escape/consumption rules,
 * and the rejection cases that keep prose as prose. */
import { describe, expect, it } from "vitest";
import { parseTableAt } from "./tableParser";

describe("parseTableAt", () => {
  it("parses a fenced table with alignment and body rows", () => {
    expect(parseTableAt(["| a | b |", "| :-- | --: |", "| 1 | 2 |", "| 3 | 4 |"], 0)).toEqual({
      block: {
        headers: ["a", "b"],
        aligns: ["left", "right"],
        rows: [
          ["1", "2"],
          ["3", "4"],
        ],
      },
      consumed: 4,
    });
  });

  it.each([
    [":---:", "center"],
    [":---", "left"],
    ["---:", "right"],
    ["---", "left"],
  ] as const)("reads %s as %s", (cell, align) => {
    expect(parseTableAt([`| h |`, `| ${cell} |`], 0)?.block.aligns).toEqual([align]);
  });

  it("keeps \\| as a literal pipe inside cells", () => {
    expect(parseTableAt(["| a | b |", "| --- | --- |", "| x \\| y | z |"], 0)?.block).toEqual({
      headers: ["a", "b"],
      aligns: ["left", "left"],
      rows: [["x | y", "z"]],
    });
  });

  it("treats a trailing \\| as content, not a fence pipe", () => {
    expect(parseTableAt(["| a |", "| --- |", "| x \\| |"], 0)?.block.rows).toEqual([["x |"]]);
  });

  it("accepts rows without the outer fences", () => {
    expect(parseTableAt(["a | b", "--- | ---", "1 | 2"], 0)?.block).toEqual({
      headers: ["a", "b"],
      aligns: ["left", "left"],
      rows: [["1", "2"]],
    });
  });

  it("pads short body rows and truncates long ones", () => {
    expect(parseTableAt(["| a | b | c |", "| --- | --- | --- |", "| 1 |", "| 1 | 2 | 3 | 4 |"], 0)?.block.rows).toEqual([
      ["1", "", ""],
      ["1", "2", "3"],
    ]);
  });

  it("stops the body at a blank or prose line and reports the consumed count", () => {
    const parsed = parseTableAt(["| a | b |", "| --- | --- |", "| 1 | 2 |", "prose", "| 3 | 4 |"], 0);
    expect(parsed?.block.rows).toEqual([["1", "2"]]);
    expect(parsed?.consumed).toBe(3);
  });

  it("parses from an offset, leaving earlier lines untouched", () => {
    const lines = ["intro", "| a |", "| --- |", "| 1 |"];
    expect(parseTableAt(lines, 1)?.consumed).toBe(3);
  });

  it.each([
    [["| a | b |", "prose"]],
    [["| a | b |", "| --- |"]],
    [["| a | b |", "---"]],
    [["a", "b"]],
    [["| a |", "| x |"]],
    [["| a | b |", "| - |"]],
  ])("rejects %j back to plain text", (lines) => {
    expect(parseTableAt(lines, 0)).toBeNull();
  });
});
