import { useMemo } from "react";
import { Activity, Lightbulb } from "lucide-react";
import { PHASES, analyzePacing } from "@/lib/pacing";

const W = 1000;
const H = 36;

export function PacingWave({ text }: { text: string }) {
  const p = useMemo(() => analyzePacing(text), [text]);
  const pts = p.points.length ? p.points : [{ x: 0, t: 0 }];
  const xy = pts.map((pt) => [pt.x * W, H - 4 - pt.t * (H - 8)] as const);
  const first = xy[0] ?? [0, H - 4];
  const last = xy[xy.length - 1] ?? first;
  let d = `M 0 ${H - 4} L ${first[0]} ${first[1]}`;
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1]!, b = xy[i]!;
    const mx = (a[0] + b[0]) / 2;
    d += ` C ${mx} ${a[1]}, ${mx} ${b[1]}, ${b[0]} ${b[1]}`;
  }
  const area = `${d} L ${last[0]} ${H} L 0 ${H} Z`;
  const cursor = last[0];
  const bounds = [0, 0.3, 0.6, 0.85, 1];

  return (
    <div className="flex shrink-0 flex-col gap-1 border-b border-border bg-panel/60 px-3 py-1.5 sm:h-12 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-0" data-testid="pacing-wave">
      <div className="flex min-w-0 items-center gap-2 sm:flex-1">
      <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"><Activity className="h-3.5 w-3.5 text-primary" /><span className="hidden md:inline">节奏心电图</span></span>
      <div className="relative h-9 min-w-0 flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="wave-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {bounds.slice(1, -1).map((b) => <line key={b} x1={b * W} x2={b * W} y1={0} y2={H} stroke="var(--border)" strokeDasharray="3 3" />)}
          <path d={area} fill="url(#wave-fill)" />
          <path d={d} fill="none" stroke="var(--primary)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <line x1={cursor} x2={cursor} y1={0} y2={H} stroke="var(--warn)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex text-[10px]">
          {PHASES.map((ph, i) => (
            <span key={ph} style={{ width: `${((bounds[i + 1] ?? 1) - (bounds[i] ?? 0)) * 100}%` }} className={`truncate pl-1 ${p.phase === ph ? "font-semibold text-primary" : "text-muted-foreground/70"}`}>
              {ph}{i < 3 ? " →" : ""}
            </span>
          ))}
        </div>
      </div>
      </div>
      <div role="status" className="flex min-w-0 items-center gap-1.5 rounded-md border border-warn/40 bg-warn/10 px-2.5 py-1 text-[11px] text-warn sm:max-w-sm sm:shrink-0 sm:rounded-full sm:px-3">
        <Lightbulb className="h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2 sm:truncate">{p.advice}</span>
      </div>
    </div>
  );
}
