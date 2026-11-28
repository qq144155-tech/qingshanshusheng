import { meteredAI } from '@/lib/ai-access';
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ANTI_AI, HOOK_TYPES, STYLES } from "@/lib/craft-prompts";

const Body = z.object({
  context: z.string().min(1).max(20000),
  memory: z.string().max(8000).default(""),
  lore: z.string().max(4000).default(""),
  rules: z.array(z.string().max(200)).max(50).default([]),
  style: z.enum(["fanqie", "qidian"]).default("qidian"),
});

export const Route = createFileRoute("/api/hooks")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "请求无效" }, { status: 400 });
        const d = parsed.data;
        return meteredAI(request, 'hooks', async (_budget) => {
        const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        try {
          const res = await generateResponse({
            model: "openai/gpt-6-astra",
            instructions: `你是网文追读率专家。${STYLES[d.style].prompt}${ANTI_AI}`,
            input: `${d.memory}\n${d.lore}\n${d.rules.length ? `铁律（不可违反）：${d.rules.join("；")}\n\n` : ""}当前章节结尾：\n${d.context.slice(-2000)}\n\n请为本章写 3 种“卡点断章”结尾段落，用来替换最后一段，类型依次为：${HOOK_TYPES.join("、")}。每段120-200字，最后一句必须停在悬念最高点，让读者忍不住点下一章。`,
            text: {
              format: {
                type: "json_schema",
                name: "hooks",
                strict: true,
                schema: {
                  type: "object",
                  additionalProperties: false,
                  required: ["hooks"],
                  properties: {
                    hooks: {
                      type: "array",
                      items: {
                        type: "object",
                        additionalProperties: false,
                        required: ["type", "summary", "text"],
                        properties: {
                          type: { type: "string" },
                          summary: { type: "string", description: "一句话概括卡点，20字内" },
                          text: { type: "string" },
                        },
                      },
                    },
                  },
                },
              },
            },
          });
          const r = res as { output_text?: string; output?: { content?: { type?: string; text?: string }[] }[] };
          const raw = r.output_text ?? r.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text ?? "";
          const data = JSON.parse(raw) as { hooks: { type: string; summary: string; text: string }[] };
          return Response.json({ hooks: data.hooks.slice(0, 3) });
        } catch (err) {
          console.error("hooks error", err);
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 500;
          return Response.json({ error: status === 402 ? "AI 额度不足，请充值后再试" : status === 429 ? "请求过于频繁，请稍后再试" : "生成失败，请稍后重试" }, { status });
        }
        });
      },
    },
  },
});
