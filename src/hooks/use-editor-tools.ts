import { useWebMCP } from 'use-webmcp-tool';
import { runWebMCPTool } from '@/lib/webmcp-telemetry';
const inputSchema = { type: 'object' as const, properties: {}, additionalProperties: false };
const annotations = { readOnlyHint: true, untrustedContentHint: true };
export function useEditorTools(loaded: boolean, title: string, chapter: string, text: string) {
  useWebMCP({ name: 'read_current_chapter', description: '读取当前编辑页显示的作品名、章节名和正文前4000字符，不改变稿件或调用 AI。', inputSchema, annotations,
    execute: () => runWebMCPTool('read_current_chapter', () => {
      if (!loaded) return '稿件正在载入，请稍后再读取';
      return `${title} · ${chapter}\n${text.slice(0, 4000)}`;
    }),
  });
}
