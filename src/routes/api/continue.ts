import { meteredAI } from '@/lib/ai-access';
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ANTI_AI, REFINE, STYLES } from "@/lib/craft-prompts";
import { WorkspaceSchema } from "@/lib/workspace";
import { composeContext } from "@/lib/context-composer";
import { BYOK_PRESETS } from "@/lib/quota";

const Body = z.object({
  context: z.string().max(20000),
  story: WorkspaceSchema.optional(),
  task: z.enum(["continue", "fight", "refine", "fuse"]).default("continue"),
  mode: z.enum(["steady", "danger", "twist", "director"]).default("steady"),
  instruction: z.string().max(500).optional(),
  rules: z.array(z.string().max(200)).max(50).default([]),
  lore: z.string().max(4000).default(""),
  memory: z.string().max(8000).default(""),
  style: z.enum(["fanqie", "qidian"]).default("qidian"),
  fight: z.object({ a: z.string().max(60), b: z.string().max(60), skill: z.string().max(100) }).optional(),
  byok: z.object({
    provider: z.enum(["deepseek-v3", "deepseek-r1", "glm"]),
    apiKey: z.string().min(8).max(300),
    baseUrl: z.string().url().max(300).refine((u) => u.startsWith("https://"), "需要 https 地址"),
  }).optional(),
  variant: z.enum(["A", "B"]).optional(),
  fuse: z.object({ a: z.string().min(1).max(4000), b: z.string().min(1).max(4000) }).optional(),
  refine: z.object({ kind: z.enum(["env", "dialog", "action"]), text: z.string().min(1).max(3000) }).optional(),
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
        const d = parsed.data;
        return meteredAI(request, d.task, async (_budget) => {
        const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
        const composed = d.story ? composeContext(d.story, d.context, [d.instruction, d.fight?.a, d.fight?.b, d.fight?.skill, d.refine?.text].filter(Boolean).join(" ")) : d;
        const base = `${composed.memory ? `大纲与伏笔记忆：\n${composed.memory}\n\n` : ""}${composed.lore ? `世界观设定：\n${composed.lore}\n\n` : ""}${composed.rules.length ? `【锁定铁律——绝对不可违反，否则战力崩坏】：\n${composed.rules.map((r, i) => `${i + 1}. ${r}`).join("\n")}\n\n` : ""}`;
        let task: string;
        let input: string;
        if (d.task === "fight" && d.fight) {
          task = "写一段玄幻打戏战斗分镜（约400-500字），必须包含：招式神威、法相天地或异象、兵刃碰撞的细节、围观同门倒吸凉气的震撼反应。战斗结果须符合双方境界与铁律。";
          input = `${base}前文（节选）：\n${d.context.slice(-1500)}\n\n交手双方：${d.fight.a} VS ${d.fight.b}\n动用功法/法宝：${d.fight.skill}\n\n请直接输出战斗正文：`;
        } else if (d.task === "refine" && d.refine) {
          task = `精修给定段落。要求：${REFINE[d.refine.kind].prompt} 只输出改写后的段落本身，不要任何说明。`;
          input = `${base}上下文（节选）：\n${d.context.slice(-1200)}\n\n需要精修的段落：\n${d.refine.text}\n\n改写结果：`;
        } else if (d.task === "fuse" && d.fuse) {
          task = "将两个剧情分支融合为一个最佳版本（约400字）：保留分支A中最精彩的动作戏与画面，吸收分支B中最出彩的台词与情绪交锋，剧情须连贯统一，不得自相矛盾。";
          input = `${base}前文（节选）：\n${d.context.slice(-1200)}\n\n分支A：\n${d.fuse.a}\n\n分支B：\n${d.fuse.b}\n\n融合版正文：`;
        } else {
          task = "根据前文与剧情走向，续写紧接前文的下一段正文（约300-400字）。不要重复前文。";
          const direction = d.mode === "director" ? `【导演指令】：${d.instruction ?? ""}` : MODE_TEXT[d.mode];
          const variant = d.variant === "A" ? "\n本分支侧重：动作戏与画面冲击，招式与场面描写更足。" : d.variant === "B" ? "\n本分支侧重：人物台词与情绪交锋，用对话推动剧情，走向与常规思路不同。" : "";
          input = `${base}前文（节选）：\n${d.context.slice(-3000)}\n\n剧情走向：${direction}${variant}\n\n请直接续写：`;
        }
        const encoder = new TextEncoder();
        const system = `你是一位顶尖的中文网络玄幻小说作者。${STYLES[d.style].prompt}${ANTI_AI}${task}只输出正文，不要标题与解释，段落之间用空行分隔。`;
        if (d.byok) {
          const preset = BYOK_PRESETS[d.byok.provider];
          const upstream = await fetch(`${d.byok.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${d.byok.apiKey}` },
            body: JSON.stringify({ model: preset.model, stream: true, messages: [{ role: "system", content: system }, { role: "user", content: input }] }),
          }).catch(() => null);
          if (!upstream || !upstream.ok || !upstream.body) {
            const code = upstream?.status ?? 0;
            const msg = code === 401 || code === 403 ? "自定义模型 API Key 无效或无权限" : code === 402 ? "自定义模型账户余额不足" : "自定义模型接口连接失败，请检查地址与 Key";
            return new Response(msg, { status: 502 });
          }
          const reader = upstream.body.getReader();
          const dec = new TextDecoder();
          const body = new ReadableStream<Uint8Array>({
            async start(controller) {
              let buf = "";
              try {
                for (;;) {
                  const { value, done } = await reader.read();
                  if (done) break;
                  buf += dec.decode(value, { stream: true });
                  const lines = buf.split("\n");
                  buf = lines.pop() ?? "";
                  for (const line of lines) {
                    const t = line.trim();
                    if (!t.startsWith("data:")) continue;
                    const payload = t.slice(5).trim();
                    if (payload === "[DONE]") continue;
                    try {
                      const j = JSON.parse(payload) as { choices?: { delta?: { content?: string | null } }[] };
                      const c = j.choices?.[0]?.delta?.content;
                      if (c) controller.enqueue(encoder.encode(c));
                    } catch { /* partial line */ }
                  }
                }
              } catch (err) {
                console.error("byok stream error");
                controller.error(err); return;
              }
              controller.close();
            },
            async cancel() { await reader.cancel(); },
          });
          return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
        try {
          const ctrl = new AbortController();
          const stream = await streamResponse({
            model: "openai/gpt-6-astra", instructions: system, input,
          }, { signal: AbortSignal.any([request.signal, ctrl.signal]) });
          const iterator = stream[Symbol.asyncIterator]();
          const body = new ReadableStream<Uint8Array>({
            async pull(controller) {
              try {
                for (;;) {
                  const item = await iterator.next();
                  if (item.done) { controller.close(); return; }
                  const event = item.value;
                  if (event.type === "response.output_text.delta") {
                    controller.enqueue(encoder.encode(event.delta)); return;
                  }
                }
              } catch (err) { controller.error(err); }
            },
            async cancel() { ctrl.abort(); await iterator.return?.(); },
          });
          return new Response(body, {
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        } catch (err) {
          console.error("gateway error", err);
          const status = err instanceof GatewayError && err.httpStatus ? err.httpStatus : 500;
          const msg = status === 402 ? "AI 额度不足，请充值后再试" : status === 429 ? "请求过于频繁，请稍后再试" : "AI 生成失败，请稍后重试";
          return new Response(msg, { status });
        }
        });
      },
    },
  },
});
