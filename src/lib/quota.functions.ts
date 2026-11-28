import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const getQuota = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const initialized = await supabaseAdmin.rpc('initialize_author_quota', { p_user: context.userId });
  if (initialized.error) throw new Error('额度暂时不可用');
  const [quota, history] = await Promise.all([
    context.supabase.from('author_quotas').select('balance,plan').eq('user_id',context.userId).single(),
    context.supabase.from('ai_usage').select('id,task,reserved,used,state,created_at').eq('user_id',context.userId).order('created_at',{ ascending: false }).limit(50),
  ]);
  if (quota.error || history.error) throw new Error('额度读取失败');
  return { ...quota.data, history: history.data };
});