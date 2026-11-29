import { z } from 'zod';
import { VOLUMES, DEFAULT_CHAPTER } from './novel-data';
import { EXAMPLE_LORE } from './lore-data';
import { SandboxItemSchema, StateSchema, HookStatus } from './sandbox-schema';

export const LoreSchema = z.object({ id: z.string(), category: z.enum(['realm','faction','character','artifact']), name: z.string(), aliases: z.array(z.string()), desc: z.string(), realm: z.string(), rule: z.string(), locked: z.boolean(), forbid: z.array(z.string()), characterRole: z.enum(['main','supporting','unknown']).optional(), taboo: z.string().optional() });
export const ChapterSchema = z.object({ id: z.string(), title: z.string(), initial: z.string().default(''), body: z.string(), outline: z.string().default(''), deletedAt: z.string().nullable().default(null) });
export const VolumeSchema = z.object({ id: z.string(), title: z.string(), outline: z.string().default(''), chapters: z.array(ChapterSchema) });
export const RelationsSchema = z.object({ statuses: z.record(z.string(), z.enum(['存活','重伤','隐匿'])), links: z.array(z.object({ id: z.string(), from: z.string(), to: z.string(), affinity: z.number(), note: z.string() })) });
export const WorkspaceSchema = z.object({ version: z.literal(1), synopsis: z.string(), volumes: z.array(VolumeSchema), lore: z.array(LoreSchema), foreshadows: z.array(z.object({ id: z.string(), text: z.string(), resolved: z.boolean(), status: HookStatus.optional() })), sandbox: z.array(SandboxItemSchema).default([]), stateLedger: z.array(StateSchema).default([]), chapterId: z.string(), relations: RelationsSchema.default({ statuses: {}, links: [] }) });
export type Workspace = z.infer<typeof WorkspaceSchema>;
export type WorkspaceChapter = z.infer<typeof ChapterSchema>;
export type WorkspaceVolume = z.infer<typeof VolumeSchema>;
export function nextChapterNumber(w: Workspace): number {
  return Math.max(0, ...w.volumes.flatMap(v => v.chapters).map(c => Number(c.title.match(/^第\s*(\d+)\s*章/)?.[1]) || 0)) + 1;
}
export const makeWorkspace = (): Workspace => ({ version: 1, synopsis: '', volumes: VOLUMES.map(v => ({ ...v, outline: '', chapters: v.chapters.map(c => ({ ...c, body: c.initial, outline: '', deletedAt: null })) })), lore: structuredClone(EXAMPLE_LORE), foreshadows: [], sandbox: [], stateLedger: [], chapterId: DEFAULT_CHAPTER, relations: { statuses: { 林轩: '存活', 苏清寒: '存活' }, links: [{ id: 'l1', from: '林轩', to: '苏清寒', affinity: 30, note: '敬畏中带戒备' }] } });
export const activeVolumes = (w: Workspace) => w.volumes.map(v => ({ ...v, chapters: v.chapters.filter(c => !c.deletedAt) }));
export function currentChapter(w: Workspace) {
  for (const volume of activeVolumes(w)) { const chapter = volume.chapters.find(c => c.id === w.chapterId); if (chapter) return { volume, chapter }; }
  for (const volume of activeVolumes(w)) { const chapter = volume.chapters[0]; if (chapter) return { volume, chapter }; }
  return null;
}
export function editChapter(w: Workspace, id: string, patch: Partial<WorkspaceChapter>): Workspace {
  return { ...w, volumes: w.volumes.map(v => ({ ...v, chapters: v.chapters.map(c => c.id === id ? { ...c, ...patch } : c) })) };
}
export function trashChapter(w: Workspace, id: string): Workspace {
  const next = editChapter(w, id, { deletedAt: new Date().toISOString() });
  const found = currentChapter(next);
  return { ...next, chapterId: found?.chapter.id ?? '' };
}
export function legacyWorkspace(storage: Pick<Storage, 'getItem'>): Workspace {
  const base = makeWorkspace();
  for (const v of base.volumes) for (const c of v.chapters) c.body = storage.getItem(`novelcraft:chapter:${c.id}`) ?? c.body;
  try { const raw = storage.getItem('novelcraft:lore'); if (raw) base.lore = z.array(LoreSchema).parse(JSON.parse(raw)); } catch { /* retain defaults */ }
  try { const raw = storage.getItem('novelcraft:relations'); if (raw) base.relations = RelationsSchema.parse(JSON.parse(raw)); } catch { /* retain defaults */ }
  return base;
}
export function hasGuestWriting(w: Workspace): boolean {
  return !!w.sandbox.length || !!w.stateLedger.length || !!w.synopsis || w.foreshadows.length > 0 || JSON.stringify(w.lore) !== JSON.stringify(EXAMPLE_LORE) || w.volumes.length !== VOLUMES.length || w.volumes.some(v => v.outline || !VOLUMES.some(x => x.id === v.id && x.title === v.title) || v.chapters.some(c => c.body !== c.initial || c.outline || c.deletedAt || !VOLUMES.some(x => x.chapters.some(y => y.id === c.id && y.title === c.title))));
}
/** Import as separate volumes: never replace existing cloud chapters or locked rules. */
export function mergeGuest(cloud: Workspace, guest: Workspace): Workspace {
  const prefix = `import-${crypto.randomUUID()}`;
  const lore = guest.lore.flatMap(l => {
    const existing = cloud.lore.find(x => x.name === l.name);
    if (existing && JSON.stringify({ ...existing, id: '' }) === JSON.stringify({ ...l, id: '' })) return [];
    return [{ ...l, id: `${prefix}-${l.id}`, name: existing ? `本机版本 · ${l.name}` : l.name, locked: existing ? false : l.locked }];
  });
  const synopsis = cloud.synopsis && guest.synopsis && cloud.synopsis !== guest.synopsis ? `${cloud.synopsis}\n\n【本机导入总纲，待作者核对】\n${guest.synopsis}` : cloud.synopsis || guest.synopsis;
  return { ...cloud, volumes: [...cloud.volumes, ...guest.volumes.map(v => ({ ...v, id: `${prefix}-${v.id}`, title: `本机导入 · ${v.title}`, chapters: v.chapters.map(c => ({ ...c, id: `${prefix}-${c.id}` })) }))], lore: [...cloud.lore, ...lore], foreshadows: [...cloud.foreshadows, ...guest.foreshadows.map(f => ({ ...f, id: `${prefix}-${f.id}` }))], synopsis };
}
export function formatNovel(text: string): string {
  return text.replace(/\r\n?/g, '\n').split(/\n+/).map(p => p.trim()).filter(Boolean).map(p => `\u3000\u3000${p}`).join('\n\n');
}
export function memoryContext(w: Workspace): string {
  const found = currentChapter(w);
  return [`全书总纲：${w.synopsis}`, `本卷主线：${found?.volume.outline ?? ''}`, `本章细纲：${found?.chapter.outline ?? ''}`, `未回收伏笔：${w.foreshadows.filter(f => !f.resolved).map(f => f.text).join('；')}`].join('\n').slice(0, 8000);
}
