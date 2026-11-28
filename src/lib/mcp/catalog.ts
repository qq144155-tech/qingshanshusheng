import { ToolError } from '@lovable.dev/mcp-js';
import { bookWords, type Shelf } from '@/lib/bookshelf';
export const visibleBooks = (s: Shelf) => s.books.filter(b => !b.deletedAt && !b.archived);
export function requireBook(s: Shelf, id: string) {
  const b = visibleBooks(s).find(b => b.id === id);
  if (!b) throw new ToolError('作品不存在或已归档、删除');
  return b;
}
export function bookPage(s: Shelf, offset: number) {
  return visibleBooks(s).slice(offset, offset + 30).map(b => `${b.id} | ${b.title} | ${b.genre} | ${bookWords(b)}字 | ${b.document.volumes.length}卷`).join('\n') || '没有可用作品';
}
export function chapterPage(s: Shelf, bookId: string, offset: number) {
  const b = requireBook(s, bookId);
  return b.document.volumes.flatMap(v => v.chapters.filter(c => !c.deletedAt).map(c => `${c.id} | ${v.title} | ${c.title}`)).slice(offset, offset + 50).join('\n') || '没有可用章节';
}
export function chapterText(s: Shelf, bookId: string, chapterId: string, offset: number, length: number) {
  const b = requireBook(s, bookId);
  const chapter = b.document.volumes.flatMap(v => v.chapters).find(c => c.id === chapterId && !c.deletedAt);
  if (!chapter) throw new ToolError('章节不存在或已删除');
  return `${b.title} · ${chapter.title}\n正文共${chapter.body.length}字符，本次从${offset}起读取：\n${chapter.body.slice(offset, offset + length)}`;
}
