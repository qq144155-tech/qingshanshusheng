import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { readShelf } from '../supabase';
import { chapterText } from '../catalog';
export default defineTool({ name: 'read_chapter', title: '阅读章节片段', description: '只读获取本人指定云端章节的有界正文片段；不会修改稿件或调用付费 AI。', inputSchema: { book_id: z.string().min(1).describe('作品 ID'), chapter_id: z.string().min(1).describe('list_chapters 返回的章节 ID'), offset: z.number().int().min(0).default(0).describe('正文字符起始位置'), length: z.number().int().min(1).max(8000).default(4000).describe('最多读取8000字符') }, annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }, handler: async ({ book_id, chapter_id, offset, length }, ctx) => { const s = await readShelf(ctx); return { content: [{ type: 'text', text: s ? chapterText(s, book_id, chapter_id, offset, length) : '云端暂无作品' }] }; } });
