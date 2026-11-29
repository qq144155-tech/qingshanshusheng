import { currentChapter, type Workspace } from './workspace';
import { hookStatus } from './sandbox';
export function composeContext(w: Workspace, text: string, task = '') {
  const found = currentChapter(w);
  const focus = `${found?.chapter.outline ?? ''}\n${text.slice(-4000)}\n${task}`;
  const relevant = w.lore.filter(l => [l.name, ...l.aliases].some(key => key && focus.includes(key)));
  const names = new Set(relevant.map(l => l.name));
  const lore = relevant.map(l => `${l.name}${l.realm ? `（${l.realm}）` : ''}：${l.desc}${l.category === 'character' ? `；角色层级：${l.characterRole ?? 'unknown'}；性格禁忌：${l.taboo ?? ''}` : ''}`).join('\n').slice(0, 4000);
  const state = w.stateLedger.filter(s => names.has(s.name) || focus.includes(s.name)).map(s => `${s.name}：位置=${s.location || '未知'}；伤病=${s.health || '未知'}；耐久=${s.durability || '未知'}；累计消耗=${s.consumed ?? '未知'}`).join('\n').slice(0, 2000);
  const hooks = w.foreshadows.filter(f => hookStatus(f) !== 'resolved');
  const ranked = [...hooks].sort((a,b) => Number(focus.includes(b.text) || [...names].some(n => b.text.includes(n))) - Number(focus.includes(a.text) || [...names].some(n => a.text.includes(n))));
  const outlines = [`全书总纲：${w.synopsis.slice(0,1500)}`, `本卷主线：${(found?.volume.outline ?? '').slice(0,1500)}`, `本章细纲：${(found?.chapter.outline ?? '').slice(0,1500)}`].join('\n');
  return { lore, rules: w.lore.filter(l => l.locked && l.rule).map(l => l.rule), memory: `${outlines}\n当前状态（仅作者已确认）：${state}\n待推进伏笔：${ranked.slice(0,2).map(f => `${hookStatus(f)}：${f.text}`).join('；')}`.slice(0,8000) };
}