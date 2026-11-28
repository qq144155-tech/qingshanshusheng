import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Clapperboard, Lock, Mountain, MessageSquareQuote, Hand, Loader2 } from "lucide-react";
import { REFINE, type RefineId } from "@/lib/craft-prompts";
import { CATEGORIES, linkSegments, type LoreEntry, type Segment } from "@/lib/lore-data";
import type { Hit } from "@/lib/compliance";

type Props = {
  zen: boolean;
  text: string;
  onChange: (t: string) => void;
  lore: LoreEntry[];
  fontSize: number;
  readOnly: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  busy: string | null;
  onRefine: (kind: RefineId, start: number, end: number) => void;
  /** Returns true when an AI suggestion was adopted. */
  onTab: () => boolean;
  onSlash: (instruction: string) => void;
  /** When set, sensitive-word highlights replace keyword links. */
  hits: Hit[] | null;
};

const REFINE_ICONS = { env: Mountain, dialog: MessageSquareQuote, action: Hand } as const;

const TYPO = "mx-auto block w-full max-w-3xl whitespace-pre-wrap break-words pb-10 pt-3 sm:pb-40 sm:pt-4 font-serif leading-[2] tracking-wide";

export const LinkedEditor = forwardRef<HTMLTextAreaElement, Props>(function LinkedEditor(
  { zen, text, onChange, lore, fontSize, readOnly, scrollRef, busy, onRefine, onTab, onSlash, hits }, ref,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const [hover, setHover] = useState<{ entry: LoreEntry; x: number; y: number; below: boolean } | null>(null);
  const [sel, setSel] = useState<{ start: number; end: number; x: number; y: number } | null>(null);
  const [slash, setSlash] = useState<{ x: number; y: number; value: string } | null>(null);
  const measure = useRef<HTMLDivElement | null>(null);

  const caretPoint = (el: HTMLTextAreaElement) => {
    const m = measure.current;
    if (!m) return { x: 0, y: 0 };
    m.textContent = el.value.slice(0, el.selectionStart);
    const mark = document.createElement("span");
    mark.textContent = "\u200b";
    m.appendChild(mark);
    const r = mark.getBoundingClientRect();
    return { x: r.left, y: r.bottom };
  };

  const closeSlash = () => { setSlash(null); requestAnimationFrame(() => inner.current?.focus()); };

  const [hitTip, setHitTip] = useState<{ hit: Hit; x: number; y: number } | null>(null);
  const segs = useMemo(() => linkSegments(text, lore), [text, lore]);
  const hitSegs = useMemo(() => {
    if (!hits) return null;
    const out: (Segment & { hit?: Hit })[] = [];
    let last = 0;
    for (const h of hits) {
      if (h.start > last) out.push({ text: text.slice(last, h.start), offset: last });
      out.push({ text: text.slice(h.start, h.end), offset: h.start, hit: h });
      last = h.end;
    }
    if (last < text.length) out.push({ text: text.slice(last), offset: last });
    return out;
  }, [hits, text]);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, fontSize]);

  // Re-measure when the width changes (rotation, keyboard, panels).
  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === w) return;
      w = el.clientWidth;
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the caret visible inside the editor scroll area (soft keyboard shrinks it).
  const revealCaret = () => {
    requestAnimationFrame(() => {
      const el = inner.current, box = scrollRef.current;
      if (!el || !box || document.activeElement !== el) return;
      const { y } = caretPoint(el);
      const r = box.getBoundingClientRect();
      const line = fontSize * 2;
      if (y > r.bottom - line * 0.5) box.scrollTop += y - r.bottom + line * 1.5;
      else if (y - line < r.top) box.scrollTop -= r.top - y + line * 1.5;
    });
  };
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const h = () => setTimeout(revealCaret, 50);
    vv.addEventListener("resize", h);
    return () => vv.removeEventListener("resize", h);
  });

  const setRef = (el: HTMLTextAreaElement | null) => {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <div ref={scrollRef} className="editor-scroll h-full overflow-y-auto px-4 sm:px-6" onScroll={() => { setHover(null); setSel(null); setHitTip(null); }}>
      <div
        className="relative"
        onMouseUp={(e) => {
          if (zen) return;
          const x = e.clientX, y = e.clientY;
          requestAnimationFrame(() => {
            const el = inner.current;
            if (!el) return;
            const { selectionStart: a, selectionEnd: b } = el;
            if (b - a >= 2 && el.value.slice(a, b).trim()) setSel({ start: a, end: b, x, y });
            else setSel(null);
          });
        }}
      >
        <textarea
          ref={setRef}
          aria-label="正文"
          value={text}
          onChange={(e) => { onChange(e.target.value); setSel(null); revealCaret(); }}
          onFocus={revealCaret}
          onClick={revealCaret}
          onSelect={(e) => {
            if (zen || !window.matchMedia("(pointer: coarse)").matches) return;
            const el = e.currentTarget;
            const { selectionStart: a, selectionEnd: b } = el;
            if (b - a >= 2 && el.value.slice(a, b).trim()) setSel({ start: a, end: b, x: window.innerWidth / 2, y: window.innerHeight - 96 });
          }}
          onKeyDown={(e) => {
            setSel(null);
            if (e.nativeEvent.isComposing || readOnly) return;
            if (!zen && e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
              e.preventDefault();
              const pt = caretPoint(e.currentTarget);
              setSlash({ ...pt, value: "" });
            } else if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              if (onTab()) return;
              const el = e.currentTarget;
              const a = el.selectionStart, b = el.selectionEnd;
              const v = el.value.slice(0, a) + "\u3000\u3000" + el.value.slice(b);
              onChange(v);
              requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
            }
          }}
          readOnly={readOnly}
          placeholder="在此开始码字……"
          style={{ fontSize }}
          className={`${TYPO} resize-none overflow-hidden bg-transparent outline-hidden placeholder:text-muted-foreground`}
        />
        <div ref={measure} aria-hidden className={`${TYPO} pointer-events-none invisible absolute inset-x-0 top-0`} style={{ fontSize }} />
        <div aria-hidden className={`${TYPO} pointer-events-none absolute inset-x-0 top-0 text-transparent`} style={{ fontSize }}>
          {hitSegs ? hitSegs.map((s) =>
            s.hit ? (
              <mark
                key={s.offset}
                data-testid="compliance-hit"
                className="pointer-events-auto cursor-help rounded-sm bg-warn/45 text-transparent"
                onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (s.hit) setHitTip({ hit: s.hit, x: r.left + r.width / 2, y: r.top - 8 }); }}
                onMouseLeave={() => setHitTip(null)}
              >{s.text}</mark>
            ) : <span key={s.offset}>{s.text}</span>,
          ) : segs.map((s) =>
            s.entry ? (
              <span
                key={s.offset}
                data-testid="lore-link"
                className="pointer-events-auto cursor-help underline decoration-primary/60 decoration-dashed decoration-1 underline-offset-[6px]"
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const below = r.top < 260;
                  if (s.entry) setHover({ entry: s.entry, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
                }}
                onMouseLeave={() => setHover(null)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  const el = inner.current;
                  if (!el) return;
                  el.focus();
                  const pos = s.offset + s.text.length;
                  el.setSelectionRange(pos, pos);
                }}
              >
                {s.text}
              </span>
            ) : (
              <span key={s.offset}>{s.text}</span>
            ),
          )}
          {"\u200b"}
        </div>
      </div>
      {hover && <LoreCard {...hover} />}
      {hitTip && (
        <div role="tooltip" className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-md border border-warn/50 bg-popover px-2.5 py-1.5 text-xs shadow-glow" style={{ left: hitTip.x, top: hitTip.y }}>
          <span className="text-warn">【{hitTip.hit.rule.category}】</span>建议改为：<b className="text-primary">{hitTip.hit.rule.suggestion}</b>
        </div>
      )}
      {slash && (
        <form
          role="dialog"
          aria-label="原地导演指令"
          onSubmit={(e) => {
            e.preventDefault();
            const v = slash.value.trim();
            if (!v) return;
            setSlash(null);
            onSlash(v);
          }}
          className="fixed z-50 flex w-[min(24rem,calc(100vw-1rem))] items-center gap-2 rounded-lg border border-primary/60 bg-popover p-1.5 shadow-glow"
          style={{ left: Math.max(8, Math.min(slash.x, window.innerWidth - 400)), top: Math.min(slash.y + 6, window.innerHeight - 140) }}
        >
          <Clapperboard className="ml-1 h-4 w-4 shrink-0 text-primary" />
          <input
            autoFocus
            aria-label="斜杠导演指令"
            value={slash.value}
            onChange={(e) => setSlash({ ...slash, value: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); closeSlash(); } }}
            onBlur={() => setSlash(null)}
            placeholder="导演指令，回车推演 · Esc 取消"
            className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-hidden placeholder:text-muted-foreground"
          />
          <kbd className="rounded bg-secondary px-1.5 text-[10px] text-muted-foreground">↵</kbd>
        </form>
      )}
      {!zen && sel && (
        <div
          role="toolbar"
          aria-label="局部精修"
          onMouseDown={(e) => e.preventDefault()}
          className="fixed z-50 flex max-w-[96vw] -translate-x-1/2 -translate-y-full flex-wrap items-center justify-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-glow"
          style={{ left: sel.x, top: sel.y - 12 }}
        >
          {(Object.keys(REFINE) as RefineId[]).map((k) => {
            const Icon = REFINE_ICONS[k];
            return (
              <button
                key={k}
                disabled={!!busy}
                onClick={() => { onRefine(k, sel.start, sel.end); setSel(null); }}
                className="flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs text-popover-foreground hover:bg-primary/15 hover:text-primary disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5" />【{REFINE[k].label}】
              </button>
            );
          })}
        </div>
      )}
      {busy?.startsWith("refine-") && (
        <div className="fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-primary/40 bg-popover px-3 py-1 text-xs text-primary"><Loader2 className="h-3.5 w-3.5 animate-spin" />正在精修选中段落……</div>
      )}
    </div>
  );
});

function LoreCard({ entry, x, y, below }: { entry: LoreEntry; x: number; y: number; below: boolean }) {
  const cat = CATEGORIES.find((c) => c.id === entry.category)?.label;
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 w-72 -translate-x-1/2 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-glow"
      style={{ left: x, top: y, transform: `translate(-50%, ${below ? "0" : "-100%"})` }}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-serif text-sm font-bold text-primary">{entry.name}</span>
        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">{cat}</span>
      </div>
      {entry.desc && <p className="text-xs leading-relaxed text-muted-foreground">{entry.desc}</p>}
      {entry.realm && <p className="mt-2 text-xs"><span className="text-muted-foreground">境界要求：</span>{entry.realm}</p>}
      {entry.rule && entry.locked && (
        <p className="mt-2 flex items-start gap-1 rounded bg-warn/10 px-1.5 py-1 text-xs text-warn"><Lock className="mt-0.5 h-3 w-3 shrink-0" />铁律：{entry.rule}</p>
      )}
    </div>
  );
}
