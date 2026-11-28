import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  context: z.string().max(20000),
  mode: z.enum(["steady", "danger", "twist", "director"]),
  instruction: z.string().max(500).optional(),
  rules: z.array(z.string().max(200)).max(50).default([]),
  lore: z.string().max(4000).default(""),
});

const MODE_TEXT: Record<string, string> = {
  steady: "【稳扎稳打】：顺着当前情节自然推进，节奏稳健，注重人物心理与细节铺垫，为后续埋下伏笔。",
  danger: "【突发险境】：突然出现危机或强敌，局势急转直下，节奏紧张刺激，主角陷入险境。",
  twist: "【神级反转】：制造出人意料却合乎逻辑的重大反转，颠覆读者预期，爽点十足。",
};

export const Route = createFileRoute("/api/continue")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("请求无效", { status: 400 });
        const { context, mode, instruction, rules, lore } = parsed.data;
        const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        const direction =
          mode === "director" ? `【导演指令】：${instruction ?? ""}` : MODE_TEXT[mode];
        const encoder = new TextEncoder();
        try {
          const stream = await streamResponse({
            model: "openai/gpt-6-astra",
            instructions:
              "你是一位顶尖的中文网络玄幻小说作者，文风凝练、画面感强、对话生动。根据给出的前文与剧情走向，续写紧接前文的下一段正文（约300-400字）。只输出正文，不要标题、不要解释、不要重复前文。段落之间用空行分隔。",
            input: `${lore ? `世界观设定：\n${lore}\n\n` : ""}${rules.length ? `【锁定铁律——绝对不可违反，否则战力崩坏】：\n${rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}\n\n` : ""}前文（节选）：\n${context.slice(-3000)}\n\n剧情走向：${direction}\n\n请直接续写：`,
          });
          const body = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const ev of stream) {
                  const e = ev as { type?: string; delta?: unknown };
                  if (e.type === "response.output_text.delta" && typeof e.delta === "string") {
                    controller.enqueue(encoder.encode(e.delta));
                  }
                }
              } catch (err) {
                console.error("stream error", err);
                controller.enqueue(encoder.encode("\n[推演中断，请重试]"));
              }
              controller.close();
            },
          });
          return new Response(body, {
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        } catch (err) {
          console.error("gateway error", err);
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 500;
          const msg =
            status === 402 ? "AI 额度不足，请充值后再试" : status === 429 ? "请求过于频繁，请稍后再试" : "AI 推演失败，请稍后重试";
          return new Response(msg, { status });
        }
      },
    },
  },
});
