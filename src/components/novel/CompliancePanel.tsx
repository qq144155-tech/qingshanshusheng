import { ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { Hit } from "@/lib/compliance";

type Props = { hits: Hit[]; text: string; onReplace: (h: Hit) => void; onReplaceAll: () => void; onClose: () => void; onJump: (h: Hit) => void };

export function CompliancePanel({ hits, text, onReplace, onReplaceAll, onClose, onJump }: Props) {
  return (
    <div role="region" aria-label="合规自测结果" className="absolute inset-x-2 top-12 z-30 max-h-[60%] overflow-y-auto rounded-xl border border-warn/50 bg-popover p-3 shadow-glow sm:left-auto sm:right-4 sm:w-80">
      <div className="mb-2 flex items-center gap-2">
        {hits.length ? <ShieldAlert className="h-4 w-4 text-warn" /> : <ShieldCheck className="h-4 w-4 text-ok" />}
        <span className="flex-1 text-sm font-semibold">{hits.length ? `发现 ${hits.length} 处敏感内容` : "未发现敏感词，可放心发布"}</span>
        <button aria-label="关闭合规自测" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      {hits.length > 0 && (
        <>
          <button onClick={onReplaceAll} className="mb-2 w-full rounded-md bg-warn px-2 py-1.5 text-xs font-semibold text-primary-foreground">一键全部替换为合规写法</button>
          <ul className="space-y-1.5">
            {hits.map((h) => (
              <li key={h.start} className="rounded-md border border-border bg-card p-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-warn/20 px-1 text-[10px] text-warn">{h.rule.category}</span>
                  <button onClick={() => onJump(h)} className="font-medium text-warn underline-offset-2 hover:underline">{h.rule.word}</button>
                  <span className="text-muted-foreground">→</span>
                  <span className="min-w-0 flex-1 truncate text-primary">{h.rule.suggestion}</span>
                  <button onClick={() => onReplace(h)} className="shrink-0 rounded bg-secondary px-1.5 py-0.5 hover:text-primary">替换</button>
                </div>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">…{text.slice(Math.max(0, h.start - 10), h.end + 10)}…</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
