import { useState } from "react";
import { ChevronDown, ChevronRight, Lock, Pencil, Plus, Trash2, Download, Check, X } from "lucide-react";
import { CATEGORIES, type LoreCategory, type LoreEntry } from "@/lib/lore-data";

type Props = {
  lore: LoreEntry[];
  onChange: (lore: LoreEntry[]) => void;
  onLoadExample: () => void;
};

const split = (s: string) => s.split(/[,，、\s]+/).map((x) => x.trim()).filter(Boolean);

export function LorePanel({ lore, onChange, onLoadExample }: Props) {
  const [open, setOpen] = useState<Record<string, boolean>>({ realm: true, faction: true, character: true, artifact: true });
  const [editing, setEditing] = useState<string | null>(null);

  const update = (id: string, patch: Partial<LoreEntry>) =>
    onChange(lore.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const remove = (id: string) => onChange(lore.filter((l) => l.id !== id));
  const add = (category: LoreCategory) => {
    const id = `u${Date.now()}`;
    onChange([...lore, { id, category, name: "新词条", aliases: [], desc: "", realm: "", rule: "", locked: false, forbid: [] }]);
    setOpen((o) => ({ ...o, [category]: true }));
    setEditing(id);
  };

  return (
    <div>
      <button
        onClick={onLoadExample}
        className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2 py-2 text-xs font-medium text-primary hover:bg-primary/20"
      >
        <Download className="h-3.5 w-3.5" />载入青云大陆示例世界观
      </button>
      {CATEGORIES.map((cat) => {
        const items = lore.filter((l) => l.category === cat.id);
        return (
          <div key={cat.id} className="mb-2">
            <div className="flex items-center">
              <button
                onClick={() => setOpen((o) => ({ ...o, [cat.id]: !o[cat.id] }))}
                className="flex flex-1 items-center gap-1 rounded-md px-1.5 py-1.5 text-left text-sm font-medium hover:bg-secondary"
              >
                {open[cat.id] ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                【{cat.label}】<span className="text-xs text-muted-foreground">{items.length}</span>
              </button>
              <button aria-label={`新增${cat.label}词条`} onClick={() => add(cat.id)} className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-primary">
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {open[cat.id] && (
              <ul className="ml-3 space-y-1.5 border-l border-border pl-2 pt-1">
                {items.length === 0 && <li className="px-1 text-xs text-muted-foreground">暂无词条</li>}
                {items.map((l) =>
                  editing === l.id ? (
                    <EntryForm key={l.id} entry={l} onSave={(p) => { update(l.id, p); setEditing(null); }} onCancel={() => setEditing(null)} />
                  ) : (
                    <li key={l.id} className="group rounded-md border border-border bg-card p-2">
                      <div className="flex items-center gap-1">
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.name}</span>
                        {l.realm && <span className="shrink-0 rounded bg-secondary px-1 text-[10px] text-muted-foreground">{l.realm}</span>}
                        <button aria-label={`编辑${l.name}`} onClick={() => setEditing(l.id)} className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
                        <button aria-label={`删除${l.name}`} onClick={() => remove(l.id)} className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      {l.desc && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{l.desc}</p>}
                      {l.rule && (
                        <label className={`mt-1.5 flex cursor-pointer items-start gap-1.5 rounded px-1.5 py-1 text-xs ${l.locked ? "bg-warn/10 text-warn" : "bg-secondary text-muted-foreground"}`}>
                          <input type="checkbox" checked={l.locked} onChange={(e) => update(l.id, { locked: e.target.checked })} className="mt-0.5 accent-current" aria-label={`锁定铁律：${l.rule}`} />
                          <span><Lock className="mr-0.5 inline h-3 w-3" />{l.locked ? "锁定铁律" : "未锁定"}：{l.rule}</span>
                        </label>
                      )}
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EntryForm({ entry, onSave, onCancel }: { entry: LoreEntry; onSave: (p: Partial<LoreEntry>) => void; onCancel: () => void }) {
  const [f, setF] = useState({
    name: entry.name, aliases: entry.aliases.join("，"), desc: entry.desc, realm: entry.realm,
    rule: entry.rule, locked: entry.locked, forbid: entry.forbid.join("，"), characterRole: entry.characterRole ?? "unknown", taboo: entry.taboo ?? "",
  });
  const inp = "w-full rounded border border-input bg-background px-1.5 py-1 text-xs outline-hidden focus:border-primary";
  return (
    <li className="space-y-1.5 rounded-md border border-primary/50 bg-card p-2">
      <input aria-label="词条名称" className={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="词条名称" />
      <input aria-label="关联关键词" className={inp} value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} placeholder="其他关键词（逗号分隔）" />
      <textarea aria-label="设定详情" className={`${inp} h-16 resize-none`} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} placeholder="设定详情" />
      {entry.category === "character" && <><select aria-label="角色层级" className={inp} value={f.characterRole} onChange={e => { const value = e.target.value; if (value === "main" || value === "supporting" || value === "unknown") setF({ ...f, characterRole:value }); }}><option value="unknown">未区分</option><option value="main">主要角色</option><option value="supporting">配角</option></select><input aria-label="性格禁忌" className={inp} value={f.taboo} onChange={e => setF({ ...f,taboo:e.target.value })} placeholder="性格禁忌" /></>}
      <input aria-label="境界要求" className={inp} value={f.realm} onChange={(e) => setF({ ...f, realm: e.target.value })} placeholder="境界要求" />
      <input aria-label="铁律" className={inp} value={f.rule} onChange={(e) => setF({ ...f, rule: e.target.value })} placeholder="铁律（可选）" />
      <input aria-label="违规词" className={inp} value={f.forbid} onChange={(e) => setF({ ...f, forbid: e.target.value })} placeholder="违规词，出现即报警（逗号分隔）" />
      <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={f.locked} onChange={(e) => setF({ ...f, locked: e.target.checked })} />锁定为铁律</label>
      <div className="flex justify-end gap-1">
        <button onClick={onCancel} className="flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-secondary"><X className="h-3 w-3" />取消</button>
        <button
          onClick={() => onSave({ name: f.name.trim() || "未命名", aliases: split(f.aliases), desc: f.desc, realm: f.realm, rule: f.rule.trim(), locked: f.locked && !!f.rule.trim(), forbid: split(f.forbid), characterRole: f.characterRole, taboo: f.taboo })}
          className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
        ><Check className="h-3 w-3" />保存</button>
      </div>
    </li>
  );
}
