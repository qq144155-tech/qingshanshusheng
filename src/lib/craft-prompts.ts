export const STYLES = {
  fanqie: {
    label: "番茄爽文风",
    prompt: "【文风：番茄爽文风】节奏极快，短句短段，对话简练有力，三句一爽点，情绪直给，打脸与反杀干脆利落，避免冗长描写与说教。",
  },
  qidian: {
    label: "起点正统玄幻",
    prompt: "【文风：起点正统玄幻】苍茫古朴，意境厚重，用词考究带古韵，战斗描写沉稳厚实、层层递进，注重天地气象与修行逻辑。",
  },
} as const;
export type StyleId = keyof typeof STYLES;

export const ANTI_AI =
  "严禁AI腔：不要用“仿佛、宛如、不禁、一丝、眼中闪过”等套话堆砌，不要总结升华、不要排比感叹收尾，不要解释人物心理动机，用动作和对话推动。";

export const REFINE = {
  env: { label: "环境氛围扩写", prompt: "在保留原意的基础上扩写环境与氛围描写：光影、声音、气味、温度与天地异象，增强代入感，篇幅扩至原文1.5-2倍。" },
  dialog: { label: "打磨对话语气", prompt: "打磨其中的对话，使每个角色语气鲜明贴合身份性格，台词更有张力与潜台词，叙述部分少改。" },
  action: { label: "细节动作化", prompt: "把抽象的叙述与情绪改写为具体可见的动作、神态与细节（Show, don't tell），画面感强。" },
} as const;
export type RefineId = keyof typeof REFINE;

export const HOOK_TYPES = ["强敌突降卡点", "惊天揭秘卡点", "底牌初露卡点"] as const;
