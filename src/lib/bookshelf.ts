import { z } from 'zod';
import { BOOK_TITLE, countWords } from './novel-data';
import { WorkspaceSchema, makeWorkspace, type Workspace } from './workspace';

export const BookSchema = z.object({ id: z.string(), title: z.string(), genre: z.string(), description: z.string(), penName: z.string(), tone: z.enum(['primary','ok','warn','twist']), updatedAt: z.string(), archived: z.boolean(), deletedAt: z.string().nullable(), document: WorkspaceSchema });
export const ShelfSchema = z.object({ version: z.literal(2), activeId: z.string(), books: z.array(BookSchema).min(1) });
export type Book = z.infer<typeof BookSchema>;
export type Shelf = z.infer<typeof ShelfSchema>;
export const makeShelf = (document = makeWorkspace()): Shelf => ({ version: 2, activeId: 'legacy-book', books: [{ id: 'legacy-book', title: BOOK_TITLE, genre: '玄幻', description: '', penName: '', tone: 'primary', updatedAt: '', archived: false, deletedAt: null, document }] });
export function parseShelf(input: unknown): Shelf {
  const parsed = ShelfSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  return makeShelf(WorkspaceSchema.parse(input));
}
export function activeBook(s: Shelf): Book {
  const book = s.books.find(b => b.id === s.activeId && !b.deletedAt) ?? s.books.find(b => !b.deletedAt) ?? s.books[0];
  if (!book) throw new Error('书架内容无效');
  return book;
}
export function blankDocument(): Workspace {
  return { version: 1, synopsis: '', lore: [], foreshadows: [], sandbox: [], stateLedger: [], chapterId: 'chapter-1', relations: { statuses: {}, links: [] }, volumes: [{ id: 'volume-1', title: '第一卷', outline: '', chapters: [{ id: 'chapter-1', title: '第1章：新章节', body: '', initial: '', outline: '', deletedAt: null }] }] };
}
export function createBook(fields: Pick<Book,'title'|'genre'|'description'|'penName'|'tone'>): Book {
  return { ...fields, title: fields.title.trim(), id: crypto.randomUUID(), document: blankDocument(), updatedAt: new Date().toISOString(), archived: false, deletedAt: null };
}
export const bookWords = (book: Book): number => book.document.volumes.flatMap(v => v.chapters).filter(c => !c.deletedAt).reduce((n,c) => n + countWords(c.body), 0);
export function mergeShelves(cloud: Shelf, local: Shelf): Shelf {
  const copies = local.books.filter(b => !b.deletedAt).map(b => ({ ...b, id: crypto.randomUUID(), title: `本机版本 · ${b.title}` }));
  return { ...cloud, books: [...cloud.books, ...copies] };
}