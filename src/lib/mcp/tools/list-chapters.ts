import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { readShelf } from '../supabase';
import { chapterPage } from '../catalog';
export default defineTool({ name: 'list_chapters', title: '查看作品目录', description: '分页读取指定云端作品的有效分卷和章节 ID。', inputSchema: { book_id: z.string().min(1).describe('list_books 返回的作品 ID'), offset: z.number().int().min(0).default(0).describe('章节起始位置，每页最多50章') }, annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }, handler: async ({ book_id, offset }, ctx) => { const s = await readShelf(ctx); return { content: [{ type: 'text', text: s ? chapterPage(s, book_id, offset) : '云端暂无作品' }] }; } });
