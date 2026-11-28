import { describe, it, expect } from 'vitest';
import { activeBook, createBook, makeShelf, parseShelf } from '@/lib/bookshelf';
import { editChapter, makeWorkspace } from '@/lib/workspace';
import { importParts, parseDocument, splitDocument } from '@/lib/import-documents';
import { withinBudget } from '@/lib/ai-quota';
import { countWords } from '@/lib/novel-data';
describe('multiple novels and imports', () => {
  it('migrates original manuscript into first book without losing text', () => {
    const shelf = parseShelf(editChapter(makeWorkspace(),'c15',{ body:'旧稿件正文' }));
    expect(activeBook(shelf).document.volumes.flatMap(v=>v.chapters).find(c=>c.id==='c15')?.body).toBe('旧稿件正文');
  });
  it('new novels have independent chapters, outlines, lore, foreshadows and relations', () => {
    const shelf=makeShelf(); const next=createBook({ title:'第二本',genre:'悬疑',description:'',penName:'作者',tone:'ok' });
    next.document.volumes[0]?.chapters.push({ id:'new',title:'新章',body:'第二本正文',initial:'',outline:'',deletedAt:null });
    shelf.books.push(next); shelf.activeId=next.id;
    expect(activeBook(shelf).title).toBe('第二本'); expect(activeBook(shelf).document.lore).toEqual([]);
    expect(next.document.foreshadows).toEqual([]); expect(next.document.synopsis).toBe(''); expect(next.document.relations.links).toEqual([]);
    expect(shelf.books[0]?.document.volumes.flatMap(v=>v.chapters).some(c=>c.body==='第二本正文')).toBe(false);
  });
  it('recognizes Chinese volume/chapter headings including Markdown', () => {
    expect(splitDocument('序言\n第一卷 青云\n# 第一章 起点\n正文甲\n第二章 危机\n正文乙','小说.md')).toEqual([{title:'小说',volume:'',body:'序言'},{title:'第一章 起点',volume:'第一卷 青云',body:'正文甲'},{title:'第二章 危机',volume:'第一卷 青云',body:'正文乙'}]);
  });
  it('multiple files append separate chapters without overwriting existing text', () => {
    const old=makeWorkspace(); const result=importParts(old,'v1',[{title:'文件甲',body:'甲正文',volume:''},{title:'文件乙',body:'乙正文',volume:''}]);
    const chapters=result.volumes.find(v=>v.id==='v1')?.chapters;
    expect(chapters?.slice(-2).map(c=>c.title)).toEqual(['文件甲','文件乙']);
    expect(chapters?.find(c=>c.id==='c15')?.body).toBe(old.volumes[0]?.chapters.find(c=>c.id==='c15')?.body);
  });
  it('rejects unsupported document formats with a clear error', async () => {
    const result=await parseDocument(new File(['x'],'old.doc')); expect(result.error).toContain('DOCX'); expect(result.parts).toEqual([]);
  });
  it('generated output cannot exceed the reserved word budget', () => {
    const text='林轩拔剑。苏清寒回首。'; expect(countWords(withinBudget(text,4))).toBe(4); expect(withinBudget(text,0)).toBe('');
  });
});