import { Check, Combine, Loader2 } from "lucide-react";

export type AB = { a: string; b: string; fused: string };

type Props = {
  ab: AB;
  busy: string | null;
  onAdopt: (t: string, label: string) => void;
  onFuse: () => void;
};

export function ABPanel({ ab, busy, onAdopt, onFuse }: Props) {
  const gen = busy === "ab";
  if (!ab.a && !ab.b && !gen) {
    return <p className="mt-3 rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">点击任一走向卡片或输入导演指令，同时生成 A/B 两个分支</p>;
  }
  return (
    <div className="mt-3 space-y-3" data-testid="ab-panel">
      <div className="grid grid-cols-2 gap-2">
        {(["a", "b"] as const).map((k) => (
          <div key={k} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-primary">分支 {k.toUpperCase()}</span>
              <button
                onClick={() => onAdopt(ab[k], `分支 ${k.toUpperCase()}`)}
                disabled={!!busy || !ab[k]}
                className="flex items-center gap-0.5 rounded bg-secondary px-1.5 py-0.5 text-[11px] hover:text-primary disabled:opacity-40"
              ><Check className="h-3 w-3" />采纳{k.toUpperCase()}</button>
            </div>
            <p className="max-h-72 overflow-y-auto whitespace-pre-wrap font-serif text-xs leading-relaxed text-muted-foreground">
              {ab[k] || <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            </p>
          </div>
        ))}
      </div>
      <button
        onClick={onFuse}
        disabled={!!busy || !ab.a || !ab.b}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {busy === "fuse" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />}
        一键融词（A 的动作戏 + B 的台词）
      </button>
      {(ab.fused || busy === "fuse") && (
        <div className="rounded-lg border border-primary/50 bg-primary/5 p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-primary">融合版</span>
            <button
              onClick={() => onAdopt(ab.fused, "融合版")}
              disabled={!!busy || !ab.fused}
              className="flex items-center gap-0.5 rounded bg-primary px-1.5 py-0.5 text-[11px] text-primary-foreground disabled:opacity-40"
            ><Check className="h-3 w-3" />采纳融合版</button>
          </div>
          <p className="max-h-72 overflow-y-auto whitespace-pre-wrap font-serif text-xs leading-relaxed">{ab.fused}</p>
        </div>
      )}
    </div>
  );
}
