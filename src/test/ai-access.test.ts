import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), user: vi.fn() }));
vi.mock('@tanstack/react-start',()=>({ createServerOnlyFn: (fn: unknown) => fn }));
vi.mock('@supabase/supabase-js',()=>({ createClient: () => ({ auth: { getUser: mocks.user } }) }));
vi.mock('@/integrations/supabase/client.server',()=>({ supabaseAdmin: { rpc: mocks.rpc } }));
import { meteredAI } from '@/lib/ai-access';
import { generatedWords } from '@/lib/ai-quota';
describe('server-authoritative AI access and settlement',()=>{
  beforeEach(()=>{
    vi.stubEnv('SUPABASE_URL','https://example.invalid'); vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','test-public-key');
    mocks.user.mockReset(); mocks.rpc.mockReset();
    mocks.user.mockResolvedValue({ data: { user: { id:'verified-author' } }, error:null });
    mocks.rpc.mockImplementation((name: string)=>Promise.resolve(name==='reserve_ai_quota' ? { data:[{ request_id:'request-1',budget:4 }],error:null } : { data:null,error:null }));
  });
  const request = () => new Request('https://app.example/api/continue',{ method:'POST',headers:{ Authorization:'Bearer test-session' } });
  it('denies guests before generation or reservation',async()=>{
    const generate=vi.fn(); const res=await meteredAI(new Request('https://app.example/api/continue'),'continue',generate);
    expect(res.status).toBe(401); expect(generate).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('ignores a claimed author id and reserves only for the verified account',async()=>{
    await meteredAI(request(),'continue',async()=>Response.json({ text:'林轩' }));
    expect(mocks.rpc).toHaveBeenCalledWith('reserve_ai_quota',{p_user:'verified-author',p_task:'continue',p_max:2000});
    expect(mocks.rpc).toHaveBeenCalledWith('settle_ai_quota',{p_request:'request-1',p_used:2});
  });
  it('requires login for extraction and settles its generated prose under the account quota',async()=>{
    const generate=vi.fn();
    expect((await meteredAI(new Request('https://app.example/api/extract'),'extract',generate)).status).toBe(401);
    expect(generate).not.toHaveBeenCalled();
    await meteredAI(request(),'extract',async()=>Response.json({ detail:'新增设定',kind:'entity',chapterId:'c15' }));
    expect(mocks.rpc).toHaveBeenCalledWith('reserve_ai_quota',{p_user:'verified-author',p_task:'extract',p_max:10000});
    expect(mocks.rpc).toHaveBeenCalledWith('settle_ai_quota',{p_request:'request-1',p_used:4});
  });
  it('blocks depleted quota before any AI call',async()=>{
    mocks.rpc.mockResolvedValue({data:null,error:{message:'QUOTA_EXHAUSTED'}});
    const generate=vi.fn(); const res=await meteredAI(request(),'hooks',generate);
    expect(res.status).toBe(402); expect(generate).not.toHaveBeenCalled();
  });
  it('refunds the reservation when generation fails before output',async()=>{
    await meteredAI(request(),'continue',async()=>{throw new Error('provider failed');});
    expect(mocks.rpc).toHaveBeenCalledWith('settle_ai_quota',{p_request:'request-1',p_used:0});
  });
  it('truncates streamed output and settles the exact delivered word count',async()=>{
    const encoder=new TextEncoder();
    const res=await meteredAI(request(),'continue',async()=>new Response(new ReadableStream({start(c){c.enqueue(encoder.encode('林轩拔剑。苏清寒回首。'));c.close();}}),{headers:{'Content-Type':'text/plain'}}));
    expect(await res.text()).toBe('林轩拔剑。');
    expect(mocks.rpc).toHaveBeenCalledWith('settle_ai_quota',{p_request:'request-1',p_used:4});
  });
  it('does not bill JSON field names or schema ids as generated prose',()=>{
    expect(generatedWords({ id:'made-up-id',category:'character',summary:'林轩拔剑',score:90 })).toBe(4);
  });
});