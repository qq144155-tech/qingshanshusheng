import { useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Upload, FileText, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { importParts, parseDocument, type ParsedDocument } from '@/lib/import-documents';
import type { Workspace, WorkspaceChapter } from '@/lib/workspace';
export function ImportDialog({ open, onClose, workspace, update, canAnalyze, onAnalyze }: { open: boolean; onClose: () => void; workspace: Workspace; update: Dispatch<SetStateAction<Workspace>>; canAnalyze: () => boolean; onAnalyze: (w: Workspace, chapters: WorkspaceChapter[]) => void }) {
  const [docs,setDocs] = useState<ParsedDocument[]>([]); const [split,setSplit] = useState<Record<number,boolean>>({});
  const [extract,setExtract] = useState(true);
  const [progress,setProgress] = useState(0); const [busy,setBusy] = useState(false);
  const [volumeId,setVolumeId] = useState(workspace.volumes[0]?.id ?? ''); const [done,setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parse = async (files: File[]) => {
    if (!files.length || busy) return;
    setDone(false); setBusy(true); setProgress(0); setDocs([]); setSplit({});
    const results: ParsedDocument[] = [];
    for (const [i,file] of files.entries()) { results.push(await parseDocument(file)); setProgress(Math.round((i+1)/files.length*100)); setDocs([...results]); }
    setBusy(false);
  };
  const parts = docs.flatMap((d,i) => d.error ? [] : split[i] ? d.parts : [{ title: d.name.replace(/\.[^.]+$/,''), body: d.text, volume: '' }]);
  return <Dialog open={open} onOpenChange={o => { if (!o && !busy) onClose(); }}><DialogContent className="max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
    <DialogTitle>导入文档</DialogTitle><DialogDescription>TXT · MD · Markdown · DOCX，单个文件不超过 20 MB；原章节不被覆盖。</DialogDescription>
    <input ref={input} aria-label="选择导入文档" type="file" multiple accept=".txt,.md,.markdown,.docx" className="hidden" onChange={e => { void parse(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void parse(Array.from(e.dataTransfer.files)); }} className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-primary/50 bg-primary/5 p-4"><Upload className="h-6 w-6 text-primary" /><Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><FileText />多选文档</Button></div>
    {busy && <div role="status" className="flex items-center gap-2 text-sm text-primary"><Loader2 className="h-4 w-4 animate-spin" />解析中 {progress}%<progress aria-label="文档解析进度" value={progress} max={100} className="min-w-0 flex-1" /></div>}
    {docs.map((d,i) => <section key={i} className="min-w-0 border-b border-border pb-3"><h3 className="break-all text-sm font-semibold">{d.name}</h3>{d.error ? <p role="alert" className="mt-1 text-xs text-destructive">{d.error}</p> : <><p className="mt-1 text-xs text-muted-foreground">{d.text.length.toLocaleString()} 个字符</p>{d.canSplit && <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={!!split[i]} disabled={busy || done} onChange={e => setSplit(s => ({ ...s,[i]: e.target.checked }))} />智能按章节切分（{d.parts.length} 章）</label>}{split[i] && <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">{d.parts.map((p,n) => <li key={n} className="break-words">{p.volume && `${p.volume} / `}{p.title} · {p.body.length} 字符</li>)}</ul>}</>}</section>)}
    {!!parts.length && <><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={extract} disabled={done} onChange={e => setExtract(e.target.checked)} className="mt-1" /><span>同步启动 AI 设定逆向萃取与冲突扫描<span className="mt-1 block text-xs text-muted-foreground">需登录，按片段顺序分析并消耗 AI 额度；关闭页面会停止，可在章节中继续分析。</span></span></label><label className="flex items-center gap-2 text-sm">导入到<select aria-label="导入目标分卷" className="min-w-0 flex-1 rounded-md border border-input bg-background p-2" value={volumeId} disabled={done} onChange={e => setVolumeId(e.target.value)}>{workspace.volumes.map(v => <option key={v.id} value={v.id}>{v.title}</option>)}{!workspace.volumes.length && <option value="">新建导入分卷</option>}</select></label><p className="text-xs text-muted-foreground">{docs.filter(d => !d.error).length} 个文件 · {parts.length} 个新章节{docs.some(d => d.error) ? '；失败文件不会导入' : ''}</p><Button disabled={busy || done} onClick={() => { const next = importParts(workspace,volumeId,parts); const old = new Set(workspace.volumes.flatMap(v => v.chapters).map(c => c.id)); const sources = next.volumes.flatMap(v => v.chapters).filter(c => !old.has(c.id)); update(() => next); setDone(true); toast.success(`已导入 ${parts.length} 个章节`); if (extract && canAnalyze()) onAnalyze(next,sources); }}><Check />{done ? '导入完成' : `确认导入 ${parts.length} 章`}</Button></>}
    {done && <Button variant="outline" onClick={onClose}>返回正文</Button>}
  </DialogContent></Dialog>;
}