import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Check, Pencil, X, LocateFixed, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Workspace } from '@/lib/workspace';
import { adoptProposals, proposalValid } from '@/lib/sandbox';
import { SANDBOX_LABELS, type SandboxItem } from '@/lib/sandbox-schema';

export function SandboxDialog({ open, onClose, workspace: w, update, onJump, disabled }: { open: boolean; onClose: () => void; workspace: Workspace; update: Dispatch<SetStateAction<Workspace>>; onJump: (p: SandboxItem) => void; disabled: boolean }) {
  const [tab,setTab] = useState<'pending'|'conflict'|'gap'|'ledger'>('pending');
  const [editing,setEditing] = useState<string | null>(null);
  const [detail,setDetail] = useState('');
  const items = w.sandbox.filter(p => tab === 'pending' ? ['entity','state','hook','relation'].includes(p.kind) : p.kind === tab);
  const canAdopt = (p: SandboxItem) => proposalValid(w,p) && !((p.kind === 'entity' || p.kind === 'gap') && w.lore.some(l => l.name === p.name));
  const selected = items.filter(canAdopt);
  return <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}><DialogContent className="max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
    <DialogTitle>设定沙盒 · {w.sandbox.length} 条待办</DialogTitle><DialogDescription>建议未生效；采纳只合入选中变更，不改写正文或覆盖同名设定。</DialogDescription>
    <div className="grid grid-cols-4 gap-1 border-b border-border pb-3" role="tablist">{([['pending','待确认'],['conflict','冲突'],['gap','待完善'],['ledger','状态账本']] as const).map(([id,label]) => <Button key={id} role="tab" aria-selected={tab === id} size="sm" variant={tab === id ? 'secondary' : 'ghost'} className="min-w-0 px-1 text-xs" onClick={() => setTab(id)}>{label}</Button>)}</div>
    {tab === 'ledger' ? <div className="space-y-3">{!w.stateLedger.length && <p className="text-sm text-muted-foreground">暂无已确认的状态变更</p>}{w.stateLedger.map(s => <section key={s.name} className="space-y-2 border-b border-border pb-3"><h3 className="flex items-center gap-2 font-medium"><BookOpen className="h-4 w-4 text-primary" />{s.name}</h3>{(['location','health','durability','consumed'] as const).map((key,i) => <label key={key} className="grid grid-cols-[5rem_1fr] items-center gap-2 text-xs text-muted-foreground">{['当前位置','即时伤病','道具耐久','累计消耗'][i]}<input aria-label={`${s.name}${key}`} className="min-w-0 rounded border border-input bg-background p-2 text-sm text-foreground" type={key === 'consumed' ? 'number' : 'text'} min={0} value={s[key] ?? ''} disabled={disabled} onChange={e => { const value = key === 'consumed' ? e.target.value === '' ? null : Math.max(0,Math.floor(Number(e.target.value))) : e.target.value; update(x => ({ ...x, stateLedger: x.stateLedger.map(t => t.name === s.name ? { ...t, [key]: value } : t) })); }} /></label>)}</section>)}</div> : <>
      {!!selected.length && <Button disabled={disabled} onClick={() => update(x => adoptProposals(x,selected.map(p => p.id)))}><Check />全部采纳当前分类（{selected.length}）</Button>}
      {!items.length && <p className="py-6 text-center text-sm text-muted-foreground">暂无待办</p>}
      {items.map(p => { const valid = proposalValid(w,p); const source = w.volumes.flatMap(v => v.chapters).find(c => c.id === p.chapterId); return <article key={p.id} className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-3">
        <div className="text-xs text-primary">{SANDBOX_LABELS[p.kind]} · {source?.title ?? '来源章节已删除'}</div><h3 className="break-words font-medium">{p.name}</h3><blockquote className="break-words border-l-2 border-primary/40 pl-3 text-xs text-muted-foreground">{p.evidence}</blockquote>
        {editing === p.id ? <textarea aria-label="微调建议" className="min-h-24 w-full rounded border border-input bg-background p-2 text-sm" value={detail} onChange={e => setDetail(e.target.value)} /> : <p className="whitespace-pre-wrap break-words text-sm">{p.detail}</p>}
        {p.state && <p className="break-words text-xs text-muted-foreground">位置：{p.state.location || '未明示'} · 伤病：{p.state.health || '未明示'} · 耐久：{p.state.durability || '未明示'} · 累计消耗：{p.state.consumed ?? '未知'}</p>}
        {p.hookStatus && <p className="text-xs text-primary">伏笔：{{ planted:'埋设',mentioned:'加深',resolved:'兑现' }[p.hookStatus]}</p>}
        {p.taboo && <p className="text-xs text-muted-foreground">性格禁忌：{p.taboo}</p>}{p.relation && <p className="break-words text-xs text-muted-foreground">{p.relation.from} → {p.relation.to}：{p.relation.note}{p.relation.affinity !== null ? `；好感 ${p.relation.affinity}` : p.relation.delta !== null ? `；好感变化 ${p.relation.delta}` : ''}</p>}{p.suggestions.map((s,i) => <div key={i} className="space-y-1"><p className="break-words text-xs text-muted-foreground">完善方向 {i+1}：{s}</p>{p.kind === 'gap' && <Button variant="ghost" size="sm" disabled={disabled || !valid} onClick={() => { setEditing(p.id); setDetail(`${p.detail}\n${s}`); }}>选用方向 {i+1} 并微调</Button>}</div>)}
        {!valid && <p role="alert" className="text-xs text-warn">原文或已有状态已变化，请忽略后重新分析。</p>}{valid && !canAdopt(p) && <p className="text-xs text-warn">已有同名设定，不覆盖；请在设定集中手动核对。</p>}
        <div className="flex flex-wrap gap-1"><Button size="sm" disabled={disabled || !canAdopt(p)} onClick={() => { update(x => adoptProposals(x,[p.id],editing === p.id ? { [p.id]:detail } : {})); setEditing(null); }}><Check />{p.kind === 'conflict' ? '加入细纲待核对' : '采纳'}</Button>{(p.kind === 'entity' || p.kind === 'gap' || p.kind === 'conflict') && <Button size="icon" variant="ghost" title="采纳并微调" aria-label={`微调${p.name}`} disabled={disabled || !valid} onClick={() => { setEditing(p.id); setDetail(p.detail); }}><Pencil /></Button>}<Button size="icon" variant="ghost" title="定位原文" aria-label={`定位${p.name}`} disabled={!valid || disabled} onClick={() => onJump(p)}><LocateFixed /></Button><Button size="icon" variant="ghost" title="忽略" aria-label={`忽略${p.name}`} disabled={disabled} onClick={() => update(x => ({ ...x, sandbox:x.sandbox.filter(t => t.id !== p.id) }))}><X /></Button></div>
      </article>; })}
    </>}
  </DialogContent></Dialog>;
}