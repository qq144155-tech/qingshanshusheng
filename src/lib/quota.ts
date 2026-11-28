export type PlanId = "free" | "signed" | "platinum";
export type Plan = { id: PlanId; name: string; price: string; quota: number; perks: string[]; recommended?: boolean };

export const PLANS: Plan[] = [
  { id: "free", name: "免费尝鲜版", price: "¥0", quota: 10_000, perks: ["1 万字 AI 生成试用", "全部基础创作功能"] },
  { id: "signed", name: "签约作者版", price: "¥29", quota: 200_000, perks: ["每月 20 万字额度", "全功能解锁", "A/B 盲测与融词不限次"], recommended: true },
  { id: "platinum", name: "白金大神版", price: "¥69", quota: 600_000, perks: ["每月 60 万字额度", "长上下文优先", "全功能解锁"] },
];
export const TOPUP = { name: "算力加油包", price: "¥9.9", quota: 50_000 };
export const FREE_QUOTA = 10_000;

/** 128000 -> "12.8w", 9500 -> "9500". */
export function formatQuota(n: number): string {
  const v = Math.max(0, Math.floor(n));
  if (v < 10_000) return String(v);
  return `${(Math.floor(v / 1000) / 10).toString()}w`;
}

export function deduct(quota: number, used: number): number {
  return Math.max(0, quota - Math.max(0, used));
}

export type Byok = { provider: "builtin" | "deepseek-v3" | "deepseek-r1" | "glm"; apiKey: string; baseUrl: string };
export const BYOK_PRESETS: Record<Exclude<Byok["provider"], "builtin">, { label: string; baseUrl: string; model: string }> = {
  "deepseek-v3": { label: "DeepSeek-V3", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  "deepseek-r1": { label: "DeepSeek-R1", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-reasoner" },
  glm: { label: "智谱 GLM", baseUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-plus" },
};
