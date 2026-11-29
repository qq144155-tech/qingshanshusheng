export type LoreCategory = "realm" | "faction" | "character" | "artifact";
export type LoreEntry = {
  id: string;
  category: LoreCategory;
  name: string;
  /** Extra words that also link to this entry in the text. */
  aliases: string[];
  desc: string;
  /** Realm requirement shown in the hover card. */
  realm: string;
  /** Hard-constraint text; enforced when locked. */
  rule: string;
  locked: boolean;
  /** Phrases that break the rule when they appear in the chapter. */
  forbid: string[];
  characterRole?: "main" | "supporting" | "unknown" | undefined;
  taboo?: string | undefined;
};

export const CATEGORIES: { id: LoreCategory; label: string }[] = [
  { id: "realm", label: "境界体系" },
  { id: "faction", label: "宗门势力" },
  { id: "character", label: "角色卡" },
  { id: "artifact", label: "法宝功法" },
];

const e = (p: Partial<LoreEntry> & Pick<LoreEntry, "id" | "category" | "name" | "desc">): LoreEntry => ({
  aliases: [], realm: "", rule: "", locked: false, forbid: [], ...p,
});

export const EXAMPLE_LORE: LoreEntry[] = [
  e({ id: "r1", category: "realm", name: "炼气", desc: "修行第一境，引天地灵气入体，淬炼经脉，分九层。", realm: "凡人入门" }),
  e({ id: "r2", category: "realm", name: "筑基", desc: "凝练真元为液，筑就道基，寿元增至两百载。筑基期尚无法御空飞行，只可借法器短距滑翔。", realm: "炼气九层圆满" }),
  e({ id: "r3", category: "realm", name: "金丹", desc: "真元凝丹，可御空飞行、神识外放百丈，为宗门长老之境。", realm: "筑基后期圆满" }),
  e({ id: "f1", category: "faction", name: "青云宗", desc: "青云大陆正道魁首，以剑道立宗，宗内设有上古剑冢。", realm: "宗主：元婴中期" }),
  e({ id: "f2", category: "faction", name: "无极魔宗", desc: "盘踞北荒的魔道巨擘，修炼煞气魔功，觊觎剑冢中的上古剑魂。", realm: "宗主：元婴后期" }),
  e({ id: "c1", category: "character", name: "林轩", desc: "本书主角，青云宗外门弟子，身负神秘青铜剑令，性格隐忍果决。", realm: "筑基初期", rule: "主角当前筑基初期，不可御空飞行", locked: true, forbid: ["御空飞行", "御空而起", "御剑飞行", "凌空飞行", "腾空飞行"] }),
  e({ id: "c2", category: "character", name: "苏清寒", aliases: ["清寒"], desc: "青云宗内门第一人，冰灵根，霜寒剑意冠绝同辈，外冷内热。", realm: "筑基后期" }),
  e({ id: "a1", category: "artifact", name: "九幽玄玉", desc: "上古魔器，可吞噬煞气化为己用，亦能反噬其主。", realm: "催动者需筑基以上", rule: "九幽玄玉每次催动需消耗精血", locked: true }),
  e({ id: "a2", category: "artifact", name: "剑冢煞气", aliases: ["煞气"], desc: "剑冢中万千残剑积攒百年的杀伐戾气，暴动时可侵蚀真元、腐蚀肉身。", realm: "筑基以下触之即伤" }),
  e({ id: "a3", category: "artifact", name: "青云诀", desc: "青云宗镇宗心法，真元呈青色，长于护体与御剑。", realm: "炼气期即可修习" }),
];

export type Violation = { entry: LoreEntry; phrase: string };

/** Locked rules whose forbidden phrases appear in the text. */
export function checkViolations(text: string, lore: LoreEntry[]): Violation[] {
  const out: Violation[] = [];
  for (const entry of lore) {
    if (!entry.locked || !entry.rule) continue;
    const hit = entry.forbid.find((p) => p && text.includes(p));
    if (hit) out.push({ entry, phrase: hit });
  }
  return out;
}

export function lockedRules(lore: LoreEntry[]): LoreEntry[] {
  return lore.filter((l) => l.locked && l.rule.trim());
}

export type Segment = { text: string; entry?: LoreEntry; offset: number };

/** Splits text into plain and keyword-linked segments; longer keywords win. */
export function linkSegments(text: string, lore: LoreEntry[]): Segment[] {
  const map = new Map<string, LoreEntry>();
  for (const l of lore) for (const k of [l.name, ...l.aliases]) if (k.trim()) map.set(k.trim(), l);
  const keys = [...map.keys()].sort((a, b) => b.length - a.length);
  if (!keys.length) return [{ text, offset: 0 }];
  const re = new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const segs: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) segs.push({ text: text.slice(last, i), offset: last });
    const entry = map.get(m[0]);
    segs.push(entry ? { text: m[0], entry, offset: i } : { text: m[0], offset: i });
    last = i + m[0].length;
  }
  if (last < text.length) segs.push({ text: text.slice(last), offset: last });
  return segs;
}
