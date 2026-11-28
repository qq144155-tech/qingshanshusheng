import { createFileRoute, redirect, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
type Authorization = { client?: { name?: string; client_name?: string }; redirect_uri?: string; scope?: string; scopes?: string[]; redirect_url?: string; redirect_to?: string };
type Result = { data: Authorization | null; error: { message: string } | null };
// Keep the beta OAuth response compatibility local; use the managed SDK, never raw auth HTTP.
const oauth = supabase.auth.oauth as unknown as { getAuthorizationDetails: (id: string) => Promise<Result>; approveAuthorization: (id: string) => Promise<Result>; denyAuthorization: (id: string) => Promise<Result> };
export const Route = createFileRoute('/.lovable/oauth/consent')({
  ssr: false,
  head: () => ({ meta: [{ title: '授权助手连接 · NovelCraft AI' }, { name: 'description', content: '确认外部助手访问本人云端书架与章节的只读权限。' }, { property: 'og:title', content: '授权助手连接 · NovelCraft AI' }, { property: 'og:description', content: '安全确认外部助手的只读作品访问权限。' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' }] }),
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s['authorization_id'] === 'string' ? s['authorization_id'] : '' }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error('授权请求缺少编号，请从助手重新发起连接');
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error('无法确认登录状态，请重试');
    if (!data.session) throw redirect({ to: '/auth', search: { next: location.pathname + location.searchStr + location.hash } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get('authorization_id');
    if (!id) throw new Error('授权请求无效');
    const { data, error } = await oauth.getAuthorizationDetails(id);
    if (error || !data) throw new Error('授权请求已过期或无效，请从助手重新连接');
    const immediate = data.redirect_url ?? data.redirect_to;
    if (immediate && !data.client) throw redirect({ href: immediate });
    const session = await supabase.auth.getSession();
    return { details: data, email: session.data.session?.user.email ?? '当前作者' };
  },
  errorComponent: ({ error }) => <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6"><h1 className="text-xl font-semibold">连接未完成</h1><p role="alert" className="text-muted-foreground">{error instanceof Error ? error.message : "授权请求无法载入，请重新连接"}</p><Link to="/" className="text-primary">返回工作台</Link></main>,
  component: Consent,
});
function Consent() {
  const { details, email } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const client = details.client?.name ?? details.client?.client_name ?? '外部助手';
  const scopes = details.scopes ?? details.scope?.split(' ').filter(Boolean) ?? [];
  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true); setFailure('');
    try {
      const { data, error } = approve ? await oauth.approveAuthorization(authorization_id) : await oauth.denyAuthorization(authorization_id);
      const target = data?.redirect_url ?? data?.redirect_to;
      if (error || !target) throw new Error('授权操作未完成，请重试或从助手重新连接');
      window.location.assign(target);
    } catch { setFailure('操作失败，连接未完成，请重试'); setBusy(false); }
  }
  async function switchAccount() {
    setBusy(true);
    try { const { error } = await supabase.auth.signOut(); if (error) throw error; window.location.assign(`/auth?next=${encodeURIComponent(`/.lovable/oauth/consent?authorization_id=${encodeURIComponent(authorization_id)}`)}`); }
    catch { setFailure('切换账号失败，请重试'); setBusy(false); }
  }
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 bg-background px-6 py-10">
    <h1 className="text-xl font-semibold">将 {client} 连接至 NovelCraft AI</h1>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="break-all text-muted-foreground">{email}</span><Button variant="ghost" size="sm" disabled={busy} onClick={switchAccount}>切换账号</Button></div>
    <p>授权后，该助手可以只读访问你已同步的书架、目录和章节片段。</p>
    <p className="break-all text-sm text-muted-foreground">回调地址：{details.redirect_uri ?? '由连接客户端提供'}</p>
    {scopes.length > 0 && <ul className="list-inside list-disc text-sm text-muted-foreground">{scopes.map(scope => <li key={scope}>{({ openid: '确认账号身份', email: '共享邮箱地址', profile: '共享基础资料' } as Record<string,string>)[scope] ?? `额外身份权限：${scope}`}</li>)}</ul>}
    <p className="text-sm text-muted-foreground">不会修改或删除稿件，不会触发 AI 扣费；仅本人云端作品可被读取，本地未同步草稿不可读取。</p>
    {failure && <p role="alert" className="text-destructive">{failure}</p>}
    <div className="flex gap-3"><Button className="flex-1" disabled={busy} onClick={() => decide(true)}>允许只读连接</Button><Button className="flex-1" variant="outline" disabled={busy} onClick={() => decide(false)}>取消连接</Button></div>
  </main>;
}
