export type ComplianceCategory = "涉政" | "涉黄" | "违禁" | "导流";
export type Rule = { word: string; category: ComplianceCategory; suggestion: string };

/** Starter list of platform-sensitive words with safer alternatives. */
export const COMPLIANCE_RULES: Rule[] = [
  { word: "颠覆政权", category: "涉政", suggestion: "推翻皇朝" },
  { word: "反动", category: "涉政", suggestion: "叛逆" },
  { word: "共产党", category: "涉政", suggestion: "（删除现实政治指涉）" },
  { word: "国家主席", category: "涉政", suggestion: "人皇" },
  { word: "游行示威", category: "涉政", suggestion: "聚众请愿" },
  { word: "暴动政府", category: "涉政", suggestion: "叛乱王庭" },
  { word: "做爱", category: "涉黄", suggestion: "缠绵" },
  { word: "性交", category: "涉黄", suggestion: "温存" },
  { word: "裸体", category: "涉黄", suggestion: "衣衫单薄" },
  { word: "赤身裸体", category: "涉黄", suggestion: "衣衫尽褪（一笔带过）" },
  { word: "胸部", category: "涉黄", suggestion: "身段" },
  { word: "呻吟", category: "涉黄", suggestion: "低吟" },
  { word: "春药", category: "涉黄", suggestion: "迷魂散" },
  { word: "淫荡", category: "涉黄", suggestion: "轻佻" },
  { word: "吸毒", category: "违禁", suggestion: "服食禁药" },
  { word: "冰毒", category: "违禁", suggestion: "魔丹" },
  { word: "海洛因", category: "违禁", suggestion: "噬魂散" },
  { word: "赌博", category: "违禁", suggestion: "赌斗" },
  { word: "自杀", category: "违禁", suggestion: "自绝" },
  { word: "肢解", category: "违禁", suggestion: "重创" },
  { word: "碎尸", category: "违禁", suggestion: "斩杀" },
  { word: "枪支", category: "违禁", suggestion: "暗器" },
  { word: "微信", category: "导流", suggestion: "（删除站外联系方式）" },
  { word: "QQ群", category: "导流", suggestion: "（删除站外联系方式）" },
  { word: "加群", category: "导流", suggestion: "（删除站外导流）" },
  { word: "公众号", category: "导流", suggestion: "（删除站外导流）" },
];

export type Hit = { start: number; end: number; rule: Rule };

/** Finds every occurrence of a sensitive word; longer words win when they overlap. */
export function scanCompliance(text: string, rules: Rule[] = COMPLIANCE_RULES): Hit[] {
  const sorted = [...rules].sort((a, b) => b.word.length - a.word.length);
  const hits: Hit[] = [];
  for (const rule of sorted) {
    let i = text.indexOf(rule.word);
    while (i >= 0) {
      const end = i + rule.word.length;
      if (!hits.some((h) => i < h.end && end > h.start)) hits.push({ start: i, end, rule });
      i = text.indexOf(rule.word, end);
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/** Replaces hits from the end so earlier offsets stay valid. */
export function applyReplacements(text: string, hits: Hit[]): string {
  let out = text;
  for (const h of [...hits].sort((a, b) => b.start - a.start)) {
    const rep = h.rule.suggestion.startsWith("（") ? "" : h.rule.suggestion;
    out = out.slice(0, h.start) + rep + out.slice(h.end);
  }
  return out;
}
