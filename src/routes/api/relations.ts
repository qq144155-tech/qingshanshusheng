import { meteredAI } from '@/lib/ai-access';
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  context: z.string().min(1).max(20000),
  characters: z.array(z.string().max(40)).max(30),
  current: z.string().max(3000).default(""),
});

export const Route = createFileRoute("/api/relations")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "请求无效" }, { status: 400 });
        const d = parsed.data;
        return meteredAI(request, 'relations', async (_budget) => {
        const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        try {
          const res = await generateResponse({
            model: "openai/gpt-6-astra",
            instructions: "你是网文编辑，负责从章节正文中提取出场人物的状态与人物之间的好感度。好感度取值 -100（死敌）到 100（生死相许）。状态只能是：存活、重伤、隐匿。",
            input: `已知角色：${d.characters.join("、")}\n当前关系记录：${d.current}\n\n本章正文：\n${d.context.slice(-6000)}\n\n请输出本章出场的人物状态（包括正文中新出场的重要人物），以及他们之间有方向的好感度关系与一句简短备注（10字内）。`,
            text: {
              format: {
                type: "json_schema",
                name: "relations",
                strict: true,
                schema: {
                  type: "object",
                  additionalProperties: false,
                  required: ["statuses", "links"],
                  properties: {
                    statuses: {
                      type: "array",
                      items: {
                        type: "object", additionalProperties: false, required: ["name", "status"],
                        properties: { name: { type: "string" }, status: { type: "string", enum: ["存活", "重伤", "隐匿"] } },
                      },
                    },
                    links: {
                      type: "array",
                      items: {
                        type: "object", additionalProperties: false, required: ["from", "to", "affinity", "note"],
                        properties: { from: { type: "string" }, to: { type: "string" }, affinity: { type: "integer" }, note: { type: "string" } },
                      },
                    },
                  },
                },
              },
            },
          });
          const r = res as { output_text?: string; output?: { content?: { type?: string; text?: string }[] }[] };
          const raw = r.output_text ?? r.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text ?? "";
          return Response.json(JSON.parse(raw));
        } catch (err) {
          console.error("relations error", err);
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 500;
          return Response.json({ error: status === 402 ? "AI 额度不足，请充值后再试" : status === 429 ? "请求过于频繁，请稍后再试" : "分析失败，请稍后重试" }, { status });
        }
        });
      },
    },
  },
});
