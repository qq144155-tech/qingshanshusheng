import { createServerOnlyFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { countWords } from './novel-data';
import { withinBudget, AI_RESERVATION, generatedWords } from './ai-quota';

/** All AI entry points go through this gate, including BYOK. No client-supplied identity/usage. */
export const meteredAI = createServerOnlyFn(async (request: Request, task: string, generate: (budget: number) => Promise<Response>): Promise<Response> => {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return Response.json({ error: '请从工作台发起请求' }, { status: 403 });
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return Response.json({ error: '请先登录领取 AI 试用额度；免登录写作、导入和导出不受影响' }, { status: 401 });
  const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return Response.json({ error: '额度服务暂时不可用' }, { status: 503 });
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const reservation = await supabaseAdmin.rpc('reserve_ai_quota', { p_user: data.user.id, p_task: task, p_max: ['continue','fight','refine','fuse'].includes(task) ? 2000 : AI_RESERVATION });
  const row = reservation.data?.[0];
  if (reservation.error || !row) return Response.json({ error: reservation.error?.message.includes('QUOTA_EXHAUSTED') ? 'AI 额度已用完或正在被其他生成占用；购买通道尚未开通' : '额度核对失败，请稍后重试' }, { status: reservation.error?.message.includes('QUOTA_EXHAUSTED') ? 402 : 503 });
  let settled = false;
  const settle = async (used: number) => {
    if (settled) return;
    const result = await supabaseAdmin.rpc('settle_ai_quota', { p_request: row.request_id, p_used: used });
    if (!result.error) settled = true;
    else console.error('quota settlement failed', row.request_id);
  };
  try {
    const response = await generate(row.budget);
    if (!response.ok) { await settle(0); return response; }
    if (response.headers.get('content-type')?.includes('application/json')) {
      const raw = await response.text();
      const used = generatedWords(JSON.parse(raw));
      if (used > row.budget) { await settle(row.budget); return Response.json({ error: '剩余额度不足以容纳完整报告，本次已按生成字数结算' }, { status: 402 }); }
      await settle(used);
      return new Response(raw, { status: response.status, headers: response.headers });
    }
    if (!response.body) { await settle(0); return response; }
    const reader = response.body.getReader(); const decoder = new TextDecoder(); const encoder = new TextEncoder();
    let output = '';
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const chunk = await reader.read();
          if (chunk.done) { const tail = decoder.decode(); if (tail) { const next = withinBudget(output + tail, row.budget); controller.enqueue(encoder.encode(next.slice(output.length))); output = next; } await settle(countWords(output)); controller.close(); return; }
          const text = decoder.decode(chunk.value, { stream: true });
          const next = withinBudget(output + text, row.budget);
          const delta = next.slice(output.length); output = next;
          if (delta) controller.enqueue(encoder.encode(delta));
          if (countWords(output) >= row.budget) { await reader.cancel(); await settle(countWords(output)); controller.close(); }
        } catch { await settle(countWords(output)); controller.error(new Error('生成中断，已保留生成正文')); }
      },
      async cancel() { await reader.cancel().catch(() => {}); await settle(countWords(output)); },
    });
    return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch { await settle(0); return Response.json({ error: '生成失败，请稍后重试' }, { status: 502 }); }
});