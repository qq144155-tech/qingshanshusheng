import { describe, expect, it } from 'vitest';
/** Real quota transaction checks; runs only with the server test environment. */
describe.skipIf(!process.env['SUPABASE_SERVICE_ROLE_KEY'] || !process.env['SUPABASE_URL'])('cloud quota transactions',()=>{
  it('grants 10000 once, reserves atomically, settles idempotently and cannot underflow',async()=>{
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const user=crypto.randomUUID();
    try {
      const first=await supabaseAdmin.rpc('initialize_author_quota',{p_user:user}); expect(first.error).toBeNull();
      const trial=await supabaseAdmin.from('author_quotas').select('balance,plan').eq('user_id',user).single();
      expect(trial.data).toEqual({ balance:10000,plan:'free' });
      await supabaseAdmin.from('author_quotas').update({balance:5}).eq('user_id',user);
      await supabaseAdmin.rpc('initialize_author_quota',{p_user:user});
      const before=await supabaseAdmin.from('author_quotas').select('balance').eq('user_id',user).single(); expect(before.data?.balance).toBe(5);
      const reservations=await Promise.all([1,2].map(()=>supabaseAdmin.rpc('reserve_ai_quota',{p_user:user,p_task:'test',p_max:4})));
      expect(reservations.every(r=>!r.error)).toBe(true);
      const rows=reservations.flatMap(r=>r.data??[]); expect(rows.map(r=>r.budget).sort()).toEqual([1,4]);
      const blocked=await supabaseAdmin.rpc('reserve_ai_quota',{p_user:user,p_task:'test',p_max:4}); expect(blocked.error?.message).toContain('QUOTA_EXHAUSTED');
      for (const row of rows) { const data={p_request:row.request_id,p_used:row.budget===4?2:1}; await supabaseAdmin.rpc('settle_ai_quota',data); await supabaseAdmin.rpc('settle_ai_quota',data); }
      const after=await supabaseAdmin.from('author_quotas').select('balance').eq('user_id',user).single(); expect(after.data?.balance).toBe(2);
      const grants=await supabaseAdmin.from('ai_usage').select('id',{count:'exact',head:true}).eq('user_id',user).eq('state','grant'); expect(grants.count).toBe(1);
    } finally { await supabaseAdmin.from('ai_usage').delete().eq('user_id',user); await supabaseAdmin.from('author_quotas').delete().eq('user_id',user); }
  }, 45000);
});