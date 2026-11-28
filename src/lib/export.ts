export function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export type ExportChapter = { title: string; body: string };

export function toTxt(book: string, volume: string | null, chapters: ExportChapter[]): string {
  const head = `《${book}》${volume ? `\n${volume}` : ""}\n\n`;
  return head + chapters.map((c) => `${c.title}\n\n${c.body.trim()}\n`).join("\n\n");
}

export function toMd(book: string, volume: string | null, chapters: ExportChapter[]): string {
  const head = `# 《${book}》\n\n${volume ? `## ${volume}\n\n` : ""}`;
  return head + chapters.map((c) => `### ${c.title}\n\n${c.body.trim().split(/\n+/).join("\n\n")}\n`).join("\n");
}
