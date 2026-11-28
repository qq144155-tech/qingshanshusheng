import { createClient } from '@supabase/supabase-js';
import { ToolError, type ToolContext } from '@lovable.dev/mcp-js';
import type { Database } from '@/integrations/supabase/types';
import { parseShelf } from '@/lib/bookshelf';
export function supabaseForUser(ctx: ToolContext) {
  const token = ctx.getToken();
  if (!ctx.isAuthenticated() || !token || !ctx.getUserId()) throw new ToolError('请先授权登录');
  const url = process.env['SUPABASE_URL'] ?? process.env['VITE_SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new ToolError('作品服务暂时不可用');
  return createClient<Database>(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}
export async function readShelf(ctx: ToolContext) {
  const userId = ctx.getUserId();
  if (!userId) throw new ToolError("请先授权登录");
  const client = supabaseForUser(ctx);
  const { data, error } = await client.from('novel_workspaces').select('payload').eq('user_id', userId).maybeSingle();
  if (error) throw new ToolError('读取云端书架失败，请稍后重试');
  if (!data) return null;
  try { return parseShelf(data.payload); } catch { throw new ToolError('云端书架格式无法读取，请先在工作台检查'); }
}
