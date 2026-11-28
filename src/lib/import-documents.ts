import type { Workspace } from './workspace';
export type ImportedPart = { title: string; body: string; volume: string };
export type ParsedDocument = { name: string; text: string; parts: ImportedPart[]; canSplit: boolean; error: string };
const heading = /^\s*(?:#{1,6}\s*)?(第[零〇一二三四五六七八九十百千万两\d]+[章节回卷部篇][^\n]*)\s*$/;
export function splitDocument(text: string, filename: string): ImportedPart[] {
  const lines = text.replace(/\r\n?/g,'\n').split('\n');
  const parts: ImportedPart[] = [];
  let title = filename.replace(/\.[^.]+$/,''); let volume = ''; let body: string[] = [];
  const flush = () => { if (body.join('\n').trim()) parts.push({ title, volume, body: body.join('\n').trim() }); body = []; };
  for (const line of lines) {
    const match = line.match(heading)?.[1];
    if (!match) { body.push(line); continue; }
    flush();
    if (/^第[零〇一二三四五六七八九十百千万两\d]+[卷部篇]/.test(match)) { volume = match; title = '序章'; }
    else title = match;
  }
  flush(); return parts;
}
export async function parseDocument(file: File): Promise<ParsedDocument> {
  try {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['txt','md','markdown','docx'].includes(ext)) throw new Error('仅支持 TXT、MD、Markdown 和 DOCX；旧版 DOC 请另存为 DOCX');
    if (file.size > 20 * 1024 * 1024) throw new Error('单个文件请不超过 20 MB');
    const buffer = await file.arrayBuffer();
    let text: string;
    if (ext === 'docx') {
      const mammoth = await import('mammoth/mammoth.browser');
      text = (await mammoth.extractRawText({ arrayBuffer: buffer })).value;
    } else {
      try { text = new TextDecoder('utf-8',{ fatal: true }).decode(buffer); }
      catch { text = new TextDecoder('gb18030').decode(buffer); }
    }
    text = text.replace(/^\uFEFF/,'');
    if (!text.trim()) throw new Error('文档没有可导入的正文；图片扫描件不支持');
    const parts = splitDocument(text,file.name);
    return { name: file.name, text, parts, canSplit: text.length > 10000 || text.split('\n').some(line => heading.test(line)), error: '' };
  } catch (e) { return { name: file.name, text: '', parts: [], canSplit: false, error: e instanceof Error ? e.message : '解析失败，请检查文档是否损坏或加密' }; }
}
export function importParts(w: Workspace, volumeId: string, parts: ImportedPart[]): Workspace {
  const volumes = structuredClone(w.volumes);
  let target = volumes.find(v => v.id === volumeId);
  if (!target) { target = { id: crypto.randomUUID(), title: '导入分卷', outline: '', chapters: [] }; volumes.push(target); }
  let first = '';
  const volumeMap = new Map<string,string>();
  for (const part of parts) {
    let dest = target;
    if (part.volume) {
      const id = volumeMap.get(part.volume);
      const previous = volumes.find(v => v.id === id);
      if (previous) dest = previous;
      else { dest = { id: crypto.randomUUID(), title: part.volume, outline: '', chapters: [] }; volumes.push(dest); volumeMap.set(part.volume,dest.id); }
    }
    const id = crypto.randomUUID(); first ||= id;
    dest.chapters.push({ id, title: part.title, body: part.body, initial: '', outline: '', deletedAt: null });
  }
  return { ...w, volumes, chapterId: first || w.chapterId };
}