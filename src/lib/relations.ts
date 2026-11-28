export const STATUSES = ["存活", "重伤", "隐匿"] as const;
export type Status = (typeof STATUSES)[number];
export type Link = { id: string; from: string; to: string; affinity: number; note: string };
export type Relations = { statuses: Record<string, Status>; links: Link[] };

export const DEFAULT_RELATIONS: Relations = {
  statuses: { 林轩: "存活", 苏清寒: "存活" },
  links: [
    { id: "l1", from: "林轩", to: "苏清寒", affinity: 30, note: "敬畏中带戒备" },
    { id: "l2", from: "苏清寒", to: "林轩", affinity: 15, note: "试探、好奇" },
  ],
};

export const clampAffinity = (n: number) => Math.max(-100, Math.min(100, Math.round(n)));
