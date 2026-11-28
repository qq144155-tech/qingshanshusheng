import { useState } from 'react';
import { Plus, Pencil, Trash2, RotateCcw, Sparkles, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { trashChapter, editChapter, type Workspace } from '@/lib/workspace';
import type { Dispatch, SetStateAction } from 'react';
const field = 'w-full rounded-md border border-input bg-background p-2 text-sm outline-hidden focus:border-primary';
type Props = { workspace: Workspace; update: Dispatch<SetStateAction<Workspace>>; selected: string; onSelect: (id: string) => void; onOutline: () => void; disabled: boolean };
export function OutlinePanel({ workspace: w, update, selected, onSelect, onOutline, disabled }: Props) {
  const [rename, setRename] = useState<{ id: string; value: string; volume: boolean } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [hint, setHint] = useState('');
  const saveName = () => { if (!rename || !rename.value.trim()) return; update(s => rename.volume ? { ...s, volumes: s.volumes.map(v => v.id === rename.id ? { ...v, title: rename.value.trim() } : v) } : editChapter(s, rename.id, { title: rename.value.trim() })); setRename(null); };
  const addChapter = (volumeId: string) => {
    const id = crypto.randomUUID();
    const number = w.volumes.reduce((n, v) => n + v.chapters.length, 0) + 1;
    update(s => ({ ...s, chapterId: id, volumes: s.volumes.map(v => v.id === volumeId ? { ...v, chapters: [...v.chapters, { id, title: `第${number}章：新章节`, body: '', initial: '', outline: '', deletedAt: null }] } : v) }));
    onSelect(id);
  };
  const trash = w.volumes.flatMap(v => v.chapters.filter(c => c.deletedAt));
  return <div className="space-y-3">
    <details className="border-b border-border pb-3"><summary className="cursor-pointer text-sm font-semibold">全书总纲</summary><textarea aria-label="全书总纲" className={`${field} mt-2 min-h-28`} value={w.synopsis} onChange={e => update(s => ({ ...s, synopsis: e.target.value }))} placeholder="主线目标、人物成长与结局" disabled={disabled} /></details>
    <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">分卷与章节</span><Button size="sm" variant="ghost" disabled={disabled} onClick={() => { const id = crypto.randomUUID(); update(s => ({ ...s, volumes: [...s.volumes, { id, title: `第${s.volumes.length + 1}卷：新分卷`, outline: '', chapters: [] }] })); setRename({ id, value: '新分卷', volume: true }); }}><Plus />新建分卷</Button></div>
    {w.volumes.map(v => <details key={v.id} open className="border-b border-border pb-2">
      <summary className="cursor-pointer break-words text-sm font-medium">{v.title}</summary>
      <div className="mt-1 flex justify-end gap-1"><Button variant="ghost" size="icon" title="重命名分卷" aria-label={`重命名${v.title}`} disabled={disabled} onClick={() => setRename({ id: v.id, value: v.title, volume: true })}><Pencil /></Button><Button size="sm" variant="ghost" disabled={disabled} onClick={() => addChapter(v.id)}><Plus />新建章节</Button></div>
      {rename?.id === v.id && <NameInput value={rename.value} change={value => setRename({ ...rename, value })} save={saveName} cancel={() => setRename(null)} />}
      <details className="mb-2"><summary className="cursor-pointer text-xs text-muted-foreground">分卷主线</summary><textarea aria-label={`${v.title}主线`} className={`${field} mt-2 min-h-20`} value={v.outline} disabled={disabled} onChange={e => update(s => ({ ...s, volumes: s.volumes.map(x => x.id === v.id ? { ...x, outline: e.target.value } : x) }))} placeholder="本卷目标、核心冲突与转折" /></details>
      <ul className="space-y-1 border-l border-border pl-2">{v.chapters.filter(c => !c.deletedAt).map(c => <li key={c.id}>
        {rename?.id === c.id ? <NameInput value={rename.value} change={value => setRename({ ...rename, value })} save={saveName} cancel={() => setRename(null)} /> : <div className={`flex min-w-0 items-center rounded-md ${selected === c.id ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}><Button variant="ghost" className="min-w-0 flex-1 justify-start truncate px-2 text-xs" disabled={disabled} onClick={() => onSelect(c.id)}><span className="truncate">{c.title}</span></Button><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" title="重命名" aria-label={`重命名${c.title}`} disabled={disabled} onClick={() => setRename({ id: c.id, value: c.title, volume: false })}><Pencil /></Button><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" title="移入回收站" aria-label={`删除${c.title}`} disabled={disabled} onClick={() => setDeleting({ id: c.id, title: c.title })}><Trash2 /></Button></div>}
      </li>)}</ul>
    </details>)}
    <Button variant="outline" size="sm" className="w-full" onClick={onOutline} disabled={disabled || !w.volumes.length}><Sparkles />AI 细纲推演</Button>
    <details className="border-t border-border pt-3"><summary className="cursor-pointer text-sm font-medium">伏笔池 · {w.foreshadows.filter(f => !f.resolved).length} 条未回收</summary><form className="mt-2 flex gap-1" onSubmit={e => { e.preventDefault(); if (!hint.trim()) return; update(s => ({ ...s, foreshadows: [...s.foreshadows, { id: crypto.randomUUID(), text: hint.trim(), resolved: false }] })); setHint(''); }}><input aria-label="新伏笔" value={hint} onChange={e => setHint(e.target.value)} placeholder="记录暗线或待兑现悬念" className={field} disabled={disabled} /><Button size="icon" title="添加伏笔" aria-label="添加伏笔" disabled={disabled || !hint.trim()}><Plus /></Button></form><ul className="mt-2 space-y-2">{w.foreshadows.map(f => <li key={f.id} className="flex items-start gap-2 text-xs"><input aria-label={`回收伏笔：${f.text}`} type="checkbox" checked={f.resolved} disabled={disabled} onChange={e => update(s => ({ ...s, foreshadows: s.foreshadows.map(x => x.id === f.id ? { ...x, resolved: e.target.checked } : x) }))} className="mt-2" /><textarea aria-label="伏笔内容" className={`${field} min-h-16 text-xs ${f.resolved ? 'text-muted-foreground' : ''}`} value={f.text} disabled={disabled} onChange={e => update(s => ({ ...s, foreshadows: s.foreshadows.map(x => x.id === f.id ? { ...x, text: e.target.value } : x) }))} /><Button variant="ghost" size="icon" title="删除伏笔" aria-label={`删除伏笔：${f.text}`} disabled={disabled} onClick={() => update(s => ({ ...s, foreshadows: s.foreshadows.filter(x => x.id !== f.id) }))}><X /></Button></li>)}</ul></details>
    <details className="border-t border-border pt-3"><summary className="cursor-pointer text-xs text-muted-foreground">回收站（{trash.length}）</summary>{!trash.length && <p className="mt-2 text-xs text-muted-foreground">暂无废稿</p>}{trash.map(c => <div key={c.id} className="mt-2 flex items-center gap-1 text-xs"><span className="min-w-0 flex-1 truncate">{c.title}</span><Button variant="ghost" size="sm" disabled={disabled} onClick={() => { update(s => editChapter(s, c.id, { deletedAt: null })); onSelect(c.id); }}><RotateCcw />恢复</Button></div>)}</details>
    <Dialog open={!!deleting} onOpenChange={o => { if (!o) setDeleting(null); }}><DialogContent><DialogTitle>将章节移入回收站？</DialogTitle><DialogDescription>「{deleting?.title}」的正文与细纲将保留，可随时恢复。</DialogDescription><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setDeleting(null)}>取消</Button><Button variant="destructive" onClick={() => { if (deleting) update(s => trashChapter(s, deleting.id)); setDeleting(null); }}>移入回收站</Button></div></DialogContent></Dialog>
  </div>;
}
function NameInput({ value, change, save, cancel }: { value: string; change: (v: string) => void; save: () => void; cancel: () => void }) {
  return <div className="my-2 flex gap-1"><input aria-label="卷章名称" autoFocus value={value} onChange={e => change(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') cancel(); }} className={field} /><Button size="icon" aria-label="保存名称" title="保存名称" disabled={!value.trim()} onClick={save}><Check /></Button><Button size="icon" variant="ghost" aria-label="取消重命名" title="取消" onClick={cancel}><X /></Button></div>;
}
