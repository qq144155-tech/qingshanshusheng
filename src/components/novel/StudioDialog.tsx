import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Sparkles, Loader2, Check, Copy, Plus, LocateFixed, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { aiHeaders, quotaChanged } from '@/lib/ai-request';
import { Button } from '@/components/ui/button';
import { StudioResult, STUDIO_LABELS, type StudioTaskId, type StudioReport } from '@/lib/studio';
import { currentChapter, memoryContext, editChapter, nextChapterNumber, type Workspace } from '@/lib/workspace';
import type { StyleId } from '@/lib/craft-prompts';
const field = 'w-full rounded-md border border-input bg-background p-2.5 text-sm outline-hidden focus:border-primary';
type Props = { task: StudioTaskId | null; onClose: () => void; workspace: Workspace; update: Dispatch<SetStateAction<Workspace>>; style: StyleId; canGenerate: () => boolean; onSpend: (s: string) => void; onJump: (evidence: string) => void; onBusy: (busy: boolean) => void };
export function StudioDialog({ task, onClose, workspace: w, update, style, canGenerate, onSpend, onJump, onBusy }: Props) {
  const [idea, setIdea] = useState('');
  const [count, setCount] = useState(5);
  const [report, setReport] = useState<StudioReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState<string[]>([]);
  const [source, setSource] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => { setReport(null); setApplied([]); setError(''); setIdea(''); return () => ctrl.current?.abort(); }, [task]);
  const generate = async () => {
    if (!task || busy || !canGenerate()) return;
    if ((task === 'worldbuild' || task === 'names') && !idea.trim()) { toast.error('请先输入题材或核心脑洞'); return; }
    if (task === 'outline' && !currentChapter(w)?.volume.outline.trim() && !idea.trim()) { toast.error('请填写本卷主线或本次推演目标'); return; }
    if ((task === 'logic' || task === 'reader') && !currentChapter(w)?.chapter.body.trim()) { toast.error('请先写入正文'); return; }
    const found = currentChapter(w);
    const chapters = w.volumes.flatMap(v => v.chapters).filter(c => !c.deletedAt);
    const position = chapters.findIndex(c => c.id === found?.chapter.id);
    const previous = chapters.slice(Math.max(0, position - 3), Math.max(0, position)).map(c => `${c.title}：${c.outline || c.body.slice(-600)}`).join('\n');
    const planned = chapters.slice(position + 1).map(c => `${c.title}：${c.outline || '未规划'}`).join('\n');
    const context = `${memoryContext(w)}\n设定词条（含id与锁定铁律）：\n${JSON.stringify(w.lore)}\n前章参考：\n${previous}\n已有后续章节规划（不是已发生事实）：\n${planned}\n本章正文：\n${found?.chapter.body ?? ''}`;
    if (context.length > 24000) { toast.error('当前资料过长，请先精简设定或章节后分析；稿件不会被截断修改'); return; }
    const controller = new AbortController(); ctrl.current = controller;
    setBusy(true); onBusy(true); setError(''); setReport(null); setSource(structuredClone(w)); setApplied([]);
    try {
      const res = await fetch('/api/public/studio', { method: 'POST', headers: await aiHeaders(), body: JSON.stringify({ task, idea, context, count, style }), signal: controller.signal });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : '分析失败');
      const parsed = StudioResult.parse(data);
      onSpend(JSON.stringify(parsed)); setReport(parsed);
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError(e instanceof Error ? e.message : '分析未完成，请重试'); }
    finally { quotaChanged(); setBusy(false); onBusy(false); }
  };
  const addEntries = (indices: number[]) => {
    if (!report) return;
    const entries = indices.map(i => report.entries[i]).filter(e => !!e);
    const fresh = entries.filter(e => !w.lore.some(l => l.name === e.name));
    if (!fresh.length) { toast.warning('同名词条已存在，未覆盖原设定'); return; }
    update(s => ({ ...s, lore: [...s.lore, ...fresh.map(e => ({ ...e, id: crypto.randomUUID(), locked: false }))] }));
    setApplied(a => [...a, ...indices.map(i => `entry-${i}`)]); toast.success(`已加入 ${fresh.length} 个设定词条`);
  };
  const applyIssue = (index: number) => {
    const issue = report?.issues[index]; if (!issue || !source || !issue.evidence || !issue.replacement) return;
    if (task === 'lore-audit') {
      const before = source.lore.find(l => l.id === issue.targetId);
      const now = w.lore.find(l => l.id === issue.targetId);
      if (!before || !now || before.desc !== now.desc || !now.desc.includes(issue.evidence)) { toast.warning('原设定已变化，请重新分析'); return; }
      update(s => ({ ...s, lore: s.lore.map(l => l.id === now.id ? { ...l, desc: l.desc.replace(issue.evidence, issue.replacement) } : l) }));
    } else {
      const before = currentChapter(source); const now = currentChapter(w);
      if (!before || !now || before.chapter.id !== now.chapter.id || before.chapter.body !== now.chapter.body || !now.chapter.body.includes(issue.evidence)) { toast.warning('正文已变化，请重新分析再采纳'); return; }
      const body = now.chapter.body.replace(issue.evidence, issue.replacement);
      update(s => editChapter(s, now.chapter.id, { body }));
      setSource(editChapter(w, now.chapter.id, { body }));
    }
    setApplied(a => [...a, `issue-${index}`]); toast.success('已采纳修正');
  };
  const adoptOutline = () => {
    const volume = currentChapter(w)?.volume ?? w.volumes[0]; if (!report || !volume) return;
    const num = nextChapterNumber(w);
    const chapters = report.chapters.map((c, i) => ({ id: crypto.randomUUID(), title: `第${num + i}章：${c.title}`, body: '', initial: '', outline: c.outline, deletedAt: null }));
    update(s => ({ ...s, volumes: s.volumes.map(v => v.id === volume.id ? { ...v, chapters: [...v.chapters, ...chapters] } : v) }));
    setApplied(a => [...a, 'outline']); toast.success(`已新增 ${chapters.length} 章细纲，原章节保持不变`);
  };
  return <Dialog open={!!task} onOpenChange={o => { if (!o) { ctrl.current?.abort(); onClose(); } }}><DialogContent className="max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
    <DialogTitle className="flex items-center gap-2 pr-6"><Sparkles className="h-5 w-5 text-primary" />{task ? STUDIO_LABELS[task] : ''}</DialogTitle>
    <DialogDescription>{task === 'reader' ? '读者视角参考 · 评分为 AI 主观估计，并非实际追读数据。' : '基于当前稿件、大纲、设定与未回收伏笔；建议由作者决定是否采纳。'}</DialogDescription>
    <div className="space-y-3">
      <textarea aria-label="AI 分析目标" className={`${field} min-h-20`} value={idea} disabled={busy} onChange={e => setIdea(e.target.value)} placeholder={task === 'worldbuild' ? '例如：以气运和香火为核心的修真帝国' : task === 'names' ? '例如：都市悬疑，冷峻女侦探与古老组织名' : '补充题材、重点审查方向或本卷推演目标（可选）'} />
      {task === 'outline' && <label className="flex items-center gap-3 text-sm">未来章节数<input aria-label="推演章节数" type="number" min={5} max={10} value={count} onChange={e => setCount(Math.max(5, Math.min(10, Number(e.target.value) || 5)))} className={`${field} max-w-20`} disabled={busy} /></label>}
      <div className="flex items-center gap-2"><Button onClick={() => void generate()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />}{busy ? '分析中…' : report ? '重新分析' : '开始生成 / 分析'}</Button>{busy && <Button variant="outline" onClick={() => ctrl.current?.abort()}><Square />停止</Button>}</div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
    {report && <div className="space-y-4 border-t border-border pt-4"><p className="whitespace-pre-wrap text-sm leading-relaxed">{report.summary}</p>{task === 'reader' && <div className="text-lg font-semibold text-primary">追读期待估分：{report.score} / 100</div>}
      {(task === 'logic' || task === 'lore-audit') && !report.issues.length && <p className="text-sm text-ok">当前提供资料中未发现明确冲突。</p>}
      {report.issues.map((issue, i) => <section key={i} className="rounded-lg border border-border bg-card p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{issue.title}</h3><span className={issue.severity === 'high' ? 'text-destructive' : issue.severity === 'medium' ? 'text-warn' : 'text-muted-foreground'}>{issue.severity === 'high' ? '重点核对' : issue.severity === 'medium' ? '建议优化' : '参考建议'}</span></div>{issue.evidence && <blockquote className="my-2 border-l-2 border-primary pl-3 text-xs text-muted-foreground">{issue.evidence}</blockquote>}<p className="mt-2 leading-relaxed">{issue.reason}</p><p className="mt-2 text-muted-foreground">{issue.suggestion}</p>{issue.replacement && <p className="mt-3 whitespace-pre-wrap rounded-md bg-secondary p-2 text-xs">建议替换：{issue.replacement}</p>}<div className="mt-3 flex flex-wrap gap-2">{task === 'logic' && issue.evidence && <Button variant="outline" size="sm" onClick={() => { onClose(); onJump(issue.evidence); }}><LocateFixed />定位原文</Button>}{(task === 'logic' || task === 'lore-audit') && issue.replacement && <Button size="sm" disabled={applied.includes(`issue-${i}`)} onClick={() => applyIssue(i)}><Check />{applied.includes(`issue-${i}`) ? '已采纳' : '采纳此处修正'}</Button>}</div></section>)}
      {report.entries.length > 0 && <><Button size="sm" variant="outline" disabled={report.entries.every((_,i) => applied.includes(`entry-${i}`))} onClick={() => addEntries(report.entries.map((_,i) => i))}><Plus />全部加入设定集</Button><div className="grid gap-3 sm:grid-cols-2">{report.entries.map((entry,i) => <section key={i} className="min-w-0 rounded-lg border border-border bg-card p-3"><h3 className="break-words font-semibold text-primary">{entry.name}</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{entry.desc}</p>{entry.realm && <p className="mt-2 text-xs">境界：{entry.realm}</p>}{entry.rule && <p className="mt-1 text-xs text-warn">代价 / 规则：{entry.rule}</p>}<div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(entry.name).then(() => toast.success('名字已复制')).catch(() => toast.error('复制失败，请手动选择名字'))}><Copy />复制</Button><Button size="sm" disabled={applied.includes(`entry-${i}`)} onClick={() => addEntries([i])}><Plus />{applied.includes(`entry-${i}`) ? '已加入' : '加入设定'}</Button></div></section>)}</div></>}
      {report.chapters.map((c,i) => <section key={i} className="border-b border-border pb-3"><h3 className="text-sm font-semibold">{c.title}</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{c.outline}</p></section>)}
      {report.chapters.length > 0 && <Button disabled={applied.includes('outline')} onClick={adoptOutline}><Check />{applied.includes('outline') ? '细纲已采纳' : `采纳 ${report.chapters.length} 章细纲`}</Button>}
    </div>}
  </DialogContent></Dialog>;
}
