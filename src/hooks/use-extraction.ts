import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Dispatch, SetStateAction } from 'react';
import type { Workspace, WorkspaceChapter } from '@/lib/workspace';
import { ExtractionSchema } from '@/lib/sandbox-schema';
import { queueProposals } from '@/lib/sandbox';
import { aiHeaders, quotaChanged } from '@/lib/ai-request';

export function useExtraction(identity: string, update: Dispatch<SetStateAction<Workspace>>) {
  const [progress, setProgress] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => { setProgress(null); return () => controller.current?.abort(); }, [identity]);
  const cancel = () => controller.current?.abort();
  const analyze = async (snapshot: Workspace, sources: WorkspaceChapter[]) => {
    if (controller.current && !controller.current.signal.aborted) return;
    const ctrl = new AbortController(); controller.current = ctrl;
    // Scan every character in bounded sequential pieces; never claim sampled text is a full-book audit.
    const pieces = sources.flatMap(c => {
      const out: { id: string; title: string; body: string }[] = [];
      for (let i = 0; i < c.body.length; i += 8000) { const body = c.body.slice(i,i+8000); if (body.trim()) out.push({ id: c.id, title: c.title, body }); }
      return out;
    });
    if (!pieces.length) { controller.current = null; toast.warning('正文为空，暂无可分析内容'); return; }
    const reference = JSON.stringify({ rules: snapshot.lore.filter(l => l.locked).map(l => l.rule), relations: snapshot.relations, lore: snapshot.lore, stateLedger: snapshot.stateLedger, foreshadows: snapshot.foreshadows }).slice(0,12000);
    let completed = 0;
    try {
      for (let i = 0; i < pieces.length; i += 3) {
        setProgress(`分析片段 ${i+1}–${Math.min(i+3,pieces.length)} / ${pieces.length}`);
        const response = await fetch('/api/extract', { method: 'POST', headers: await aiHeaders(), body: JSON.stringify({ chapters: pieces.slice(i,i+3), reference }), signal: ctrl.signal });
        const raw: unknown = await response.json();
        if (!response.ok) { const error = typeof raw === 'object' && raw !== null && 'error' in raw ? String(raw.error) : '分析失败'; throw new Error(error); }
        const report = ExtractionSchema.parse(raw);
        if (ctrl.signal.aborted) break;
        update(w => queueProposals(w, report.proposals, sources, snapshot));
        completed += Math.min(3,pieces.length-i);
        quotaChanged();
      }
      if (!ctrl.signal.aborted) toast.success(`已分析 ${completed} 个片段，建议已进入设定沙盒，待你确认`);
    } catch (error) {
      if (!ctrl.signal.aborted) toast.error(`${error instanceof Error ? error.message : '分析失败'}；已完成的建议和稿件均保留`);
    } finally {
      quotaChanged();
      if (controller.current === ctrl) { controller.current = null; setProgress(null); }
    }
  };
  return { progress, analyze, cancel };
}