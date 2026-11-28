import { countWords } from "./novel-data";

export const PHASES = ["蓄力期", "冲突激化", "期待爆发点", "悬念尾声"] as const;
export type Phase = (typeof PHASES)[number];
/** Typical web-novel chapter length used to place the four pacing phases. */
export const TARGET_WORDS = 3000;

const STRONG = ["杀", "血", "煞", "斩", "轰", "炸", "碎", "死", "暴", "吼", "崩", "裂", "刺", "怒", "惊", "危", "威压", "爆"];
const MID = ["冷", "寒", "逼", "退", "猛", "骤", "突然", "！", "？"];

export function paragraphTension(p: string): number {
  const len = Math.max(countWords(p), 1);
  let score = 0;
  for (const w of STRONG) score += (p.split(w).length - 1) * 2;
  for (const w of MID) score += p.split(w).length - 1;
  if (/[“"]/.test(p)) score += 1.5;
  return Math.min(1, (score / len) * 3);
}

export function phaseAt(words: number): Phase {
  const f = words / TARGET_WORDS;
  if (f < 0.3) return "蓄力期";
  if (f < 0.6) return "冲突激化";
  if (f < 0.85) return "期待爆发点";
  return "悬念尾声";
}

export type Pacing = {
  points: { x: number; t: number }[];
  phase: Phase;
  words: number;
  advice: string;
};

export function analyzePacing(text: string): Pacing {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const words = countWords(text);
  const span = Math.max(words, TARGET_WORDS);
  let acc = 0;
  const points = paras.map((p) => {
    const w = countWords(p);
    const x = (acc + w / 2) / span;
    acc += w;
    return { x, t: paragraphTension(p) };
  });
  const phase = phaseAt(words);
  const tail = points.slice(-3);
  const tailAvg = tail.length ? tail.reduce((s, p) => s + p.t, 0) / tail.length : 0;
  let advice: string;
  if (words < 300) advice = "开篇蓄力中，建议尽快抛出本章核心冲突";
  else if (phase === "悬念尾声") advice = tailAvg < 0.5 ? "已近章末，建议用断章卡点收尾，拉满追读" : "高潮已至章末，记得留钩子断章";
  else if (tailAvg >= 0.6) advice = "冲突持续高压，可插入一段台词或喘息缓冲，避免读者疲劳";
  else if (words >= 800) advice = `前${Math.floor(words / 100) * 100}字铺垫完毕，建议下个转折释放高潮爽点`;
  else advice = `当前处于【${phase}】，节奏平稳，可继续蓄势`;
  return { points, phase, words, advice };
}
