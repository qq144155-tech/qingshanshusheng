import { describe, it, expect } from 'vitest';
import { activeVolumes, currentChapter, editChapter, formatNovel, hasGuestWriting, legacyWorkspace, makeWorkspace, mergeGuest, memoryContext, nextChapterNumber, trashChapter, WorkspaceSchema } from '@/lib/workspace';

describe('local-first document rules', () => {
  it('continues chapter numbering after the existing seventeenth chapter', () => {
    expect(nextChapterNumber(makeWorkspace())).toBe(18);
  });
  it('recognizes renamed chapters and empty custom volumes as local author changes', () => {
    expect(hasGuestWriting(makeWorkspace())).toBe(false);
    expect(hasGuestWriting(editChapter(makeWorkspace(), 'c15', { title: '第15章：作者新标题' }))).toBe(true);
    const w = makeWorkspace(); w.volumes.push({ id: 'custom', title: '新卷', outline: '', chapters: [] });
    expect(hasGuestWriting(w)).toBe(true);
  });
  it('keeps conflicting local lore and synopsis while leaving cloud iron rules intact', () => {
    const cloud = makeWorkspace(); const guest = makeWorkspace();
    cloud.synopsis = '云端总纲'; guest.synopsis = '本机总纲';
    const original = guest.lore[0]; if (!original) throw new Error('fixture missing');
    original.desc = '本机不同的境界设定';
    const result = mergeGuest(cloud, guest);
    expect(result.synopsis).toContain('云端总纲'); expect(result.synopsis).toContain('本机总纲');
    expect(result.lore.some(l => l.desc === '本机不同的境界设定' && l.name.startsWith('本机版本'))).toBe(true);
    expect(result.lore.filter(l => l.locked).map(l => l.rule)).toEqual(cloud.lore.filter(l => l.locked).map(l => l.rule));
  });
  it('imports the existing browser manuscript and lore without resetting text', () => {
    const store = new Map([['novelcraft:chapter:c15', '手机上尚未同步的稿件']]);
    expect(currentChapter(legacyWorkspace({ getItem: k => store.get(k) ?? null }))?.chapter.body).toBe('手机上尚未同步的稿件');
  });
  it('deletion retains manuscript and outline in the recycle bin', () => {
    const w = editChapter(makeWorkspace(), 'c15', { body: '保留的正文', outline: '保留的细纲' });
    const deleted = trashChapter(w, 'c15');
    expect(activeVolumes(deleted).flatMap(v => v.chapters).some(c => c.id === 'c15')).toBe(false);
    const recycled = deleted.volumes.flatMap(v => v.chapters).find(c => c.id === 'c15');
    expect(recycled?.body).toBe('保留的正文'); expect(recycled?.outline).toBe('保留的细纲');
    const restored = editChapter(deleted, 'c15', { deletedAt: null });
    expect(activeVolumes(restored).flatMap(v => v.chapters).find(c => c.id === 'c15')?.body).toBe('保留的正文');
  });
  it('merges guest drafts without overwriting cloud chapters or locked rules', () => {
    const cloud = editChapter(makeWorkspace(), 'c15', { body: '电脑端稿件' });
    const guest = editChapter(makeWorkspace(), 'c15', { body: '手机端稿件' });
    const merged = mergeGuest(cloud, guest);
    expect(merged.volumes.flatMap(v => v.chapters).find(c => c.id === 'c15')?.body).toBe('电脑端稿件');
    expect(merged.volumes.flatMap(v => v.chapters).some(c => c.id !== 'c15' && c.body === '手机端稿件')).toBe(true);
    expect(merged.lore.filter(l => l.locked).map(l => l.rule)).toEqual(cloud.lore.filter(l => l.locked).map(l => l.rule));
  });
  it('passes all outline levels and only unresolved foreshadows to AI', () => {
    const w = makeWorkspace(); w.synopsis = '全书终点'; const v = w.volumes[0]; const c = v?.chapters.find(x => x.id === 'c15');
    if (!v || !c) throw new Error('fixture missing');
    v.outline = '分卷目标'; c.outline = '本章冲突';
    w.foreshadows = [{ id: 'a', text: '剑令来历', resolved: false }, { id: 'b', text: '已经解开的身世', resolved: true }];
    const ctx = memoryContext(w);
    expect(ctx).toContain('全书终点'); expect(ctx).toContain('分卷目标'); expect(ctx).toContain('本章冲突'); expect(ctx).toContain('剑令来历'); expect(ctx).not.toContain('已经解开的身世');
  });
  it('standard formatting uses two full-width spaces and removes abnormal blank lines', () => {
    expect(formatNovel('  林轩拔剑。\r\n\r\n\r\n　　苏清寒回首。\n')).toBe('　　林轩拔剑。\n\n　　苏清寒回首。');
    expect(formatNovel(formatNovel('林轩拔剑。'))).toBe('　　林轩拔剑。');
  });
  it('validates document shape before replacing local drafts', () => {
    expect(WorkspaceSchema.safeParse({ version: 1, volumes: [{ chapters: ['invalid'] }] }).success).toBe(false);
    expect(WorkspaceSchema.safeParse(makeWorkspace()).success).toBe(true);
  });
});
