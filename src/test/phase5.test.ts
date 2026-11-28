import { describe, it, expect } from "vitest";
import { scanCompliance, applyReplacements } from "../lib/compliance";
import { PLANS, TOPUP, deduct, formatQuota } from "../lib/quota";

describe("compliance", () => {
  it("finds sensitive words with offsets and suggestions", () => {
    const hits = scanCompliance("他服下春药，又去赌博");
    expect(hits.map((h) => h.rule.word)).toEqual(["春药", "赌博"]);
    expect(applyReplacements("他服下春药，又去赌博", hits)).toBe("他服下迷魂散，又去赌斗");
  });
  it("diversion words are removed", () => {
    const t = "加我微信";
    expect(applyReplacements(t, scanCompliance(t))).toBe("加我");
  });
});

describe("quota", () => {
  it("plans match the price list", () => {
    expect(PLANS.map((p) => [p.price, p.quota])).toEqual([["¥0", 10000], ["¥29", 200000], ["¥69", 600000]]);
    expect([TOPUP.price, TOPUP.quota]).toEqual(["¥9.9", 50000]);
  });
  it("formats and deducts", () => {
    expect(formatQuota(128000)).toBe("12.8w");
    expect(deduct(100, 130)).toBe(0);
    expect(deduct(10000, 400)).toBe(9600);
  });
});
