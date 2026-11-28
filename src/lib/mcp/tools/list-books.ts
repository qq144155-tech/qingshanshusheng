import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { readShelf } from '../supabase';
import { bookPage } from '../catalog';
export default defineTool({ name: 'list_books', title: '查看我的云端书架', description: '分页列出已授权作者的未归档作品及作品 ID；不会读取浏览器本地草稿。', inputSchema: { offset: z.number().int().min(0).default(0).describe('从第几部作品开始，每页最多30部') }, annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false }, handler: async ({ offset }, ctx) => { const s = await readShelf(ctx); return { content: [{ type: 'text', text: s ? bookPage(s, offset) : '云端暂无作品，请先在工作台同步' }] }; } });
