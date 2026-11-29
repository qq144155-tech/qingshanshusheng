import { editChapter, type Workspace, type WorkspaceChapter } from './workspace';
import { sourceHash, type Proposal, type SandboxItem } from './sandbox-schema';

const chapters = (w: Workspace) => w.volumes.flatMap(v => v.chapters).filter(c => !c.deletedAt);
export const hookStatus = (f: Workspace['foreshadows'][number]) => f.status ?? (f.resolved ? 'resolved' : 'planted');
const baseline = (w: Workspace, p: Proposal) => p.kind === 'state' ? JSON.stringify(w.stateLedger.find(s => s.name === p.name) ?? null) : p.kind === 'hook' ? JSON.stringify(w.foreshadows.find(f => f.id === p.targetId) ?? null) : p.kind === 'relation' && p.relation ? JSON.stringify(w.relations.links.find(l => l.from === p.relation?.from && l.to === p.relation?.to) ?? null) : JSON.stringify(w.lore.filter(l => l.locked).map(l => [l.id,l.rule]));
export function queueProposals(w: Workspace, proposals: Proposal[], sources: WorkspaceChapter[], reference: Workspace = w): Workspace {
  const additions: SandboxItem[] = [];
  for (const p of proposals) {
    const source = sources.find(c => c.id === p.chapterId);
    const current = chapters(w).find(c => c.id === p.chapterId);
    if (!source || !current || current.body !== source.body || !source.body.includes(p.evidence) || baseline(w,p) !== baseline(reference,p)) continue;
    if (p.kind === 'state' && (!p.state || p.state.name !== p.name)) continue;
    if (p.kind === 'relation' && (!p.relation || !p.relation.from || !p.relation.to || p.relation.from === p.relation.to)) continue;
    if (p.kind === 'hook' && (!p.hookStatus || (p.targetId && !w.foreshadows.some(f => f.id === p.targetId)))) continue;
    const signature = (x: Proposal) => JSON.stringify([x.kind, x.chapterId, x.name, x.detail, x.evidence]);
    if ([...w.sandbox, ...additions].some(x => signature(x) === signature(p))) continue;
    additions.push({ ...p, id: crypto.randomUUID(), sourceHash: sourceHash(source.body), baseline: baseline(w, p) });
  }
  return { ...w, sandbox: [...w.sandbox, ...additions] };
}
export function proposalValid(w: Workspace, p: SandboxItem): boolean {
  const source = chapters(w).find(c => c.id === p.chapterId);
  return !!source && sourceHash(source.body) === p.sourceHash && source.body.includes(p.evidence) && baseline(w, p) === p.baseline;
}
/** Validate against the initial snapshot, then apply one atomic, append-only transaction. */
export function adoptProposals(w: Workspace, ids: string[], edits: Record<string, string> = {}): Workspace {
  const accepted = w.sandbox.filter(p => ids.includes(p.id) && proposalValid(w, p));
  let next = w;
  for (const p of accepted) {
    // Two competing state/hook proposals cannot silently override one another in a bulk adoption.
    if (!proposalValid(next,p)) continue;
    const detail = edits[p.id]?.trim() || p.detail;
    if (p.kind === 'entity' || p.kind === 'gap') {
      // Same-name cards are never overwritten, particularly locked rules.
      if (next.lore.some(l => l.name === p.name)) continue;
      next = { ...next, lore: [...next.lore, { id: crypto.randomUUID(), category: p.category, name: p.name, aliases: [], desc: detail, realm: '', rule: '', locked: false, forbid: [], characterRole: p.role, taboo: p.taboo }] };
    } else if (p.kind === 'state' && p.state) {
      const old = next.stateLedger.find(s => s.name === p.name);
      const state = { ...p.state, location: p.state.location || old?.location || '', health: p.state.health || old?.health || '', durability: p.state.durability || old?.durability || '', consumed: p.state.consumed ?? old?.consumed ?? null };
      next = { ...next, stateLedger: [...next.stateLedger.filter(s => s.name !== p.name), state] };
    } else if (p.kind === 'relation' && p.relation) {
      const r = p.relation;
      const old = next.relations.links.find(l => l.from === r.from && l.to === r.to);
      // A qualitative relationship change cannot invent a numeric score.
      const affinity = r.affinity ?? (old ? Math.max(0,Math.min(100,old.affinity + (r.delta ?? 0))) : null);
      if (affinity === null) {
        const chapter = chapters(next).find(c => c.id === p.chapterId);
        if (chapter) next = editChapter(next,chapter.id,{ outline:`${chapter.outline}\n【关系变化：${r.from} → ${r.to}】${r.note}`.trim() });
      } else {
        const link = { id: old?.id ?? crypto.randomUUID(), from:r.from,to:r.to,affinity,note:r.note };
        next = { ...next,relations:{ ...next.relations,links:[...next.relations.links.filter(l => l.id !== old?.id),link] } };
      }
    } else if (p.kind === 'hook' && p.hookStatus) {
      const target = next.foreshadows.find(f => f.id === p.targetId);
      next = { ...next, foreshadows: target ? next.foreshadows.map(f => f.id === p.targetId ? { ...f, status: p.hookStatus ?? hookStatus(f), resolved: p.hookStatus === 'resolved' } : f) : [...next.foreshadows, { id: crypto.randomUUID(), text: detail, status: p.hookStatus, resolved: p.hookStatus === 'resolved' }] };
    } else if (p.kind === 'conflict') {
      const chapter = chapters(next).find(c => c.id === p.chapterId);
      if (chapter) next = editChapter(next, chapter.id, { outline: `${chapter.outline}\n【待核对：${p.name}】${detail}\n原文：${p.evidence}`.trim() });
    }
    next = { ...next, sandbox: next.sandbox.filter(x => x.id !== p.id) };
  }
  return next;
}