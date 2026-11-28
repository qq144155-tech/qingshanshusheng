import { useState } from "react";
import { Anchor, Swords, Loader2, Check, X } from "lucide-react";
import type { LoreEntry } from "@/lib/lore-data";

export type Hook = { type: string; summary: string; text: string };

type Props = {
  busy: string | null;
  lore: LoreEntry[];
  hooks: Hook[];
  onHooks: () => void;
  onAdopt: (h: Hook) => void;
  onDismissHooks: () => void;
  onFight: (f: { a: string; b: string; skill: string }) => void;
};

const field = "w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs outline-hidden focus:border-primary";

export function CraftTools({ busy, lore, hooks, onHooks, onAdopt, onDismissHooks, onFight }: Props) {
  const chars = lore.filter((l) => l.category === "character").map((l) => l.name);
  const skills = lore.filter((l) => l.category === "artifact").map((l) => l.name);
  const [a, setA] = useState(chars[0] ?? "林轩");
  const [b, setB] = useState("无极魔宗长老");
  const [skill, setSkill] = useState(skills.find((s) => s.includes("青云诀")) ?? "青云诀");
  const canFight = a.trim() && b.trim() && skill.trim();

  return (
    <div className="mt-6 space-y-6">
      {/* Cliffhanger */}
      <section>
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Anchor className="h-4 w-4 text-primary" />章末断章</div>
        <p className="mb-3 text-xs text-muted-foreground">根据正文结尾生成 3 种卡点，一键替换最后一段。</p>
        <button
          onClick={onHooks}
          disabled={!!busy}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/50 bg-primary/10 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
        >
          {busy === "hooks" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Anchor className="h-4 w-4" />}
          {busy === "hooks" ? "正在构思卡点……" : "生成章末断章悬念"}
        </button>
        {hooks.length > 0 && (
          <div className="mt-3 space-y-2">
            {hooks.map((h, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-warn">【{h.type}】</span>
                  <button
                    onClick={() => onAdopt(h)}
                    disabled={!!busy}
                    className="flex shrink-0 items-center gap-1 rounded bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
                  ><Check className="h-3 w-3" />采纳</button>
                </div>
                <p className="mb-1 text-xs font-medium">{h.summary}</p>
                <p className="line-clamp-4 font-serif text-xs leading-relaxed text-muted-foreground">{h.text}</p>
              </div>
            ))}
            <button onClick={onDismissHooks} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="h-3 w-3" />收起方案</button>
          </div>
        )}
      </section>

      {/* Fight */}
      <section>
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Swords className="h-4 w-4 text-primary" />玄幻打戏渲染</div>
        <p className="mb-3 text-xs text-muted-foreground">选择交手双方与功法，生成战斗分镜并插入正文末尾。</p>
        <datalist id="fighters">{[...chars, "无极魔宗长老", "剑冢剑煞"].map((c) => <option key={c} value={c} />)}</datalist>
        <datalist id="skills">{skills.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
            <input aria-label="我方" list="fighters" value={a} onChange={(e) => setA(e.target.value)} className={field} />
            <span className="text-xs font-bold text-warn">VS</span>
            <input aria-label="对手" list="fighters" value={b} onChange={(e) => setB(e.target.value)} className={field} />
          </div>
          <input aria-label="动用功法" list="skills" value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="动用的功法 / 法宝" className={field} />
          <button
            onClick={() => onFight({ a: a.trim(), b: b.trim(), skill: skill.trim() })}
            disabled={!!busy || !canFight}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {busy === "fight" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4" />}
            {busy === "fight" ? "正在渲染战斗……" : "生成战斗分镜并插入"}
          </button>
        </div>
      </section>
    </div>
  );
}
