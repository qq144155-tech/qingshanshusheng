import { describe, it, expect } from 'vitest';
import { makeWorkspace, WorkspaceSchema, currentChapter, editChapter } from '@/lib/workspace';
import { blankDocument } from '@/lib/bookshelf';
import { queueProposals, adoptProposals, hookStatus } from '@/lib/sandbox';
import { composeContext } from '@/lib/context-composer';
import type { Proposal } from '@/lib/sandbox-schema';
import { generatedWords } from '@/lib/ai-quota';

function fixture() {
  const w = editChapter(makeWorkspace(),'c15',{ body:'林轩在剑冢受了重伤。九幽玄玉碎裂。钥匙来历终于揭晓。' });
  const source = currentChapter(w)?.chapter;
  if (!source) throw new Error('missing fixture');
  const p: Proposal = { kind:'entity',chapterId:source.id,evidence:'九幽玄玉碎裂。',name:'残玉',detail:'碎裂后的玄玉残片',category:'artifact',role:'unknown',taboo:'',suggestions:[],targetId:'',state:null,hookStatus:null,relation:null };
  return { w,source,p };
}
describe('author-confirmed sandbox rules', () => {
  it('reads old local/cloud documents with empty sandbox and ledger without losing chapters', () => {
    const { w } = fixture(); const { sandbox: _sandbox,stateLedger: _ledger,...old } = w;
    const parsed = WorkspaceSchema.parse(old);
    expect(parsed.sandbox).toEqual([]); expect(parsed.stateLedger).toEqual([]);
    expect(currentChapter(parsed)?.chapter.body).toBe('林轩在剑冢受了重伤。九幽玄玉碎裂。钥匙来历终于揭晓。');
  });
  it('keeps extracted entities pending and deduplicates repeated analysis', () => {
    const { w,source,p } = fixture();
    const queued = queueProposals(w,[p,p],[source]);
    expect(queued.sandbox).toHaveLength(1); expect(queued.lore).toEqual(w.lore);
    expect(queueProposals(queued,[p],[source]).sandbox).toHaveLength(1);
  });
  it('rejects fabricated evidence and proposals from another book', () => {
    const { w,source,p } = fixture();
    expect(queueProposals(w,[{ ...p,evidence:'没有出现的句子' }],[source]).sandbox).toEqual([]);
    expect(queueProposals(blankDocument(),[p],[source]).sandbox).toEqual([]);
  });
  it('appends adopted cards without replacing existing lore or manuscript', () => {
    const { w,source,p } = fixture(); const queued = queueProposals(w,[p],[source]);
    const result = adoptProposals(queued,queued.sandbox.map(x => x.id));
    expect(result.lore.slice(0,w.lore.length)).toEqual(w.lore);
    expect(result.lore.at(-1)?.name).toBe('残玉'); expect(result.sandbox).toEqual([]);
    expect(currentChapter(result)?.chapter.body).toBe(source.body);
  });
  it('never overwrites same-name locked lore even through bulk adoption', () => {
    const { w,source,p } = fixture(); const queued = queueProposals(w,[{ ...p,name:'九幽玄玉' }],[source]);
    const result = adoptProposals(queued,queued.sandbox.map(x => x.id));
    expect(result.lore).toEqual(w.lore); expect(result.sandbox).toHaveLength(1);
    expect(result.lore.find(l => l.name === '九幽玄玉')?.rule).toBe('九幽玄玉每次催动需消耗精血');
  });
  it('blocks stale evidence after the author changes the source chapter', () => {
    const { w,source,p } = fixture(); const queued = queueProposals(w,[p],[source]);
    const changed = editChapter(queued,source.id,{ body:'作者已经修改正文。' });
    expect(adoptProposals(changed,queued.sandbox.map(x => x.id)).lore).toEqual(w.lore);
  });
  it('updates injury only after confirmation and preserves unknown consumption', () => {
    const { w,source,p } = fixture();
    const state: Proposal = { ...p,kind:'state',name:'林轩',evidence:'林轩在剑冢受了重伤。',state:{ name:'林轩',location:'剑冢',health:'重伤',durability:'',consumed:null } };
    const queued = queueProposals(w,[state],[source]); expect(queued.stateLedger).toEqual([]);
    const accepted = adoptProposals(queued,queued.sandbox.map(x => x.id));
    expect(accepted.stateLedger[0]?.health).toBe('重伤'); expect(accepted.stateLedger[0]?.consumed).toBeNull();
  });
  it('does not overwrite manually changed state with a delayed report', () => {
    const { w,source,p } = fixture(); const state: Proposal = { ...p,kind:'state',name:'林轩',state:{ name:'林轩',location:'剑冢',health:'重伤',durability:'',consumed:null } };
    const current = { ...w,stateLedger:[{ name:'林轩',location:'医馆',health:'已治愈',durability:'',consumed:null }] };
    expect(queueProposals(current,[state],[source],w).sandbox).toEqual([]);
  });
  it('does not silently overwrite competing state proposals during bulk adoption', () => {
    const { w,source,p } = fixture();
    const first: Proposal = { ...p,kind:'state',name:'林轩',detail:'重伤',state:{name:'林轩',location:'剑冢',health:'重伤',durability:'',consumed:null} };
    const queued = queueProposals(w,[first,{ ...first,detail:'轻伤',state:{ ...first.state ?? {name:'林轩',location:'',durability:'',consumed:null},health:'轻伤' } }],[source]);
    const accepted = adoptProposals(queued,queued.sandbox.map(x => x.id));
    expect(accepted.stateLedger[0]?.health).toBe('重伤'); expect(accepted.sandbox).toHaveLength(1);
  });
  it('supports planted, mentioned and resolved hooks while keeping legacy flags', () => {
    const { w,source,p } = fixture(); w.foreshadows = [{ id:'key',text:'钥匙来历',resolved:false }];
    expect(hookStatus(w.foreshadows[0] ?? { id:'',text:'',resolved:true })).toBe('planted');
    for (const status of ['mentioned','resolved'] as const) {
      const queued = queueProposals(w,[{ ...p,kind:'hook',targetId:'key',hookStatus:status }],[source]);
      const accepted = adoptProposals(queued,queued.sandbox.map(x => x.id));
      expect(accepted.foreshadows[0]?.status).toBe(status); expect(accepted.foreshadows[0]?.resolved).toBe(status === 'resolved');
    }
  });
  it('records conflict notes without changing prose', () => {
    const { w,source,p } = fixture(); const queued = queueProposals(w,[{ ...p,kind:'conflict' }],[source]);
    const accepted = adoptProposals(queued,queued.sandbox.map(x => x.id));
    expect(currentChapter(accepted)?.chapter.outline).toContain('待核对：残玉');
    expect(currentChapter(accepted)?.chapter.body).toBe(source.body);
  });
  it('applies explicit affinity deltas only after author confirmation', () => {
    const { w,source,p } = fixture();
    const queued = queueProposals(w,[{ ...p,kind:'relation',relation:{from:'林轩',to:'苏清寒',affinity:null,delta:5,note:'好感增加5'} }],[source]);
    expect(queued.relations.links[0]?.affinity).toBe(30);
    expect(adoptProposals(queued,queued.sandbox.map(x => x.id)).relations.links[0]?.affinity).toBe(35);
  });
  it('selects relevant confirmed state, two pending hooks and preserves every locked rule', () => {
    const { w } = fixture(); w.synopsis='全书终点';
    w.stateLedger=[{name:'林轩',location:'剑冢',health:'重伤',durability:'',consumed:null},{name:'远方配角',location:'天宫',health:'健康',durability:'',consumed:0}];
    w.foreshadows=[{id:'1',text:'林轩身世',resolved:false},{id:'2',text:'残剑',resolved:false},{id:'3',text:'第三条',resolved:false},{id:'4',text:'已解谜',resolved:true}];
    const result=composeContext(w,'林轩拔剑');
    expect(result.memory).toContain('全书终点'); expect(result.memory).toContain('重伤'); expect(result.memory).not.toContain('天宫'); expect(result.memory).not.toContain('第三条'); expect(result.memory).not.toContain('已解谜');
    expect(result.lore).not.toContain('无极魔宗');
    expect(result.rules).toContain('九幽玄玉每次催动需消耗精血');
    expect(result.rules).toContain('主角当前筑基初期，不可御空飞行');
  });
  it('counts generated report prose but not internal ids or enum labels', () => {
    expect(generatedWords({chapterId:'c15',kind:'entity',role:'unknown',hookStatus:'mentioned',detail:'新增设定'})).toBe(4);
  });
});