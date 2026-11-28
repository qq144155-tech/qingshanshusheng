import { useState } from "react";
import { ArrowRight, Loader2, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { STATUSES, clampAffinity, type Relations, type Status } from "@/lib/relations";

type Props = {
  characters: string[];
  rel: Relations;
  onChange: (r: Relations) => void;
  onAnalyze: () => void;
  busy: string | null;
};

const STATUS_TONE: Record<Status, string> = { 存活: "bg-ok/15 text-ok", 重伤: "bg-destructive/15 text-destructive", 隐匿: "bg-twist/15 text-twist" };

export function RelationsPanel({ characters, rel, onChange, onAnalyze, busy }: Props) {
  const names = Array.from(new Set([...characters, ...Object.keys(rel.statuses), ...rel.links.flatMap((l) => [l.from, l.to])]));
  const [from, setFrom] = useState(names[0] ?? "");
  const [to, setTo] = useState(names[1] ?? "");

  return (
    <div className="space-y-4">
      <button
        onClick={onAnalyze}
        disabled={!!busy}
        className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2 py-2 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
      >
        {busy === "relations" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
        根据本章正文 AI 更新关系
      </button>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Users className="h-3.5 w-3.5" />出场人物</h3>
        <ul className="space-y-1.5">
          {names.map((n) => {
            const st = rel.statuses[n] ?? "存活";
            return (
              <li key={n} className="flex items-center justify-between rounded-md border border-border bg-card px-2 py-1.5">
                <span className="text-sm font-medium">{n}</span>
                <select
                  aria-label={`${n}状态`}
                  value={st}
                  onChange={(e) => onChange({ ...rel, statuses: { ...rel.statuses, [n]: e.target.value as Status } })}
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium outline-hidden ${STATUS_TONE[st]}`}
                >
                  {STATUSES.map((s) => <option key={s} value={s} className="bg-popover text-foreground">{s}</option>)}
                </select>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-medium text-muted-foreground">好感度</h3>
        <ul className="space-y-2">
          {rel.links.map((l) => {
            const pos = l.affinity >= 0;
            return (
              <li key={l.id} className="rounded-md border border-border bg-card p-2" data-testid="relation-link">
                <div className="mb-1 flex items-center gap-1 text-xs">
                  <span className="font-medium">{l.from}</span><ArrowRight className="h-3 w-3 text-muted-foreground" /><span className="font-medium">{l.to}</span>
                  <span className={`ml-auto tabular-nums ${pos ? "text-primary" : "text-destructive"}`}>{l.affinity > 0 ? "+" : ""}{l.affinity}</span>
                  <button aria-label={`删除${l.from}到${l.to}的关系`} onClick={() => onChange({ ...rel, links: rel.links.filter((x) => x.id !== l.id) })} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
                </div>
                <div className="relative h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
                  <div
                    className={`absolute inset-y-0 rounded-full transition-all duration-700 ${pos ? "bg-primary" : "bg-destructive"}`}
                    style={pos ? { left: "50%", width: `${l.affinity / 2}%` } : { right: "50%", width: `${-l.affinity / 2}%` }}
                  />
                </div>
                <input
                  type="range" min={-100} max={100} value={l.affinity}
                  aria-label={`${l.from}对${l.to}好感度`}
                  onChange={(e) => onChange({ ...rel, links: rel.links.map((x) => (x.id === l.id ? { ...x, affinity: clampAffinity(Number(e.target.value)) } : x)) })}
                  className="mt-1 h-1 w-full accent-primary"
                />
                {l.note && <p className="text-[11px] text-muted-foreground">{l.note}</p>}
              </li>
            );
          })}
        </ul>
        <div className="mt-2 grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1">
          <select aria-label="关系起点" value={from} onChange={(e) => setFrom(e.target.value)} className="min-w-0 rounded border border-input bg-background px-1 py-1 text-xs">{names.map((n) => <option key={n}>{n}</option>)}</select>
          <ArrowRight className="h-3 w-3 text-muted-foreground" />
          <select aria-label="关系终点" value={to} onChange={(e) => setTo(e.target.value)} className="min-w-0 rounded border border-input bg-background px-1 py-1 text-xs">{names.map((n) => <option key={n}>{n}</option>)}</select>
          <button
            aria-label="新增关系"
            disabled={!from || !to || from === to}
            onClick={() => onChange({ ...rel, links: [...rel.links, { id: `l${Date.now()}`, from, to, affinity: 0, note: "" }] })}
            className="rounded bg-secondary p-1 hover:text-primary disabled:opacity-40"
          ><Plus className="h-3.5 w-3.5" /></button>
        </div>
      </section>
    </div>
  );
}
