import { describe, it, expect } from "vitest";
import { EXAMPLE_LORE, checkViolations, linkSegments, lockedRules } from "../lib/lore-data";

describe("lore rules", () => {
  it("example world ships two locked rules", () => {
    expect(lockedRules(EXAMPLE_LORE)).toHaveLength(2);
  });
  it("flags flying while protagonist is in early foundation", () => {
    expect(checkViolations("林轩御空飞行而去", EXAMPLE_LORE)).toHaveLength(1);
    expect(checkViolations("林轩拔剑", EXAMPLE_LORE)).toHaveLength(0);
  });
  it("unlocked rules are not enforced", () => {
    const lore = EXAMPLE_LORE.map((l) => ({ ...l, locked: false }));
    expect(checkViolations("林轩御空飞行", lore)).toHaveLength(0);
  });
  it("links keywords such as 九幽玄玉, 煞气 and 筑基", () => {
    const linked = linkSegments("九幽玄玉吞噬煞气，助他稳固筑基", EXAMPLE_LORE).filter((s) => s.entry).map((s) => s.text);
    expect(linked).toEqual(["九幽玄玉", "煞气", "筑基"]);
  });
});
