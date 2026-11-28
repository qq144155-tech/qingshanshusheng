import { describe, it, expect } from "vitest";
import { analyzePacing, phaseAt, paragraphTension } from "../lib/pacing";

describe("pacing", () => {
  it("phases follow chapter progress", () => {
    expect(phaseAt(500)).toBe("蓄力期");
    expect(phaseAt(1200)).toBe("冲突激化");
    expect(phaseAt(2200)).toBe("期待爆发点");
    expect(phaseAt(2800)).toBe("悬念尾声");
  });
  it("combat paragraphs score higher than calm ones", () => {
    expect(paragraphTension("剑气轰然炸裂，鲜血飞溅，杀意暴涨！")).toBeGreaterThan(paragraphTension("山间小路安静，他慢慢走着看风景。"));
  });
  it("long calm buildup suggests releasing a climax", () => {
    const calm = "他沿着山路慢慢走，看着远处的云海与松林，心中一片安宁。\n".repeat(80);
    expect(analyzePacing(calm).advice).toMatch(/铺垫完毕，建议下个转折释放高潮爽点/);
  });
});
