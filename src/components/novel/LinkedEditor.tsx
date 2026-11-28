import { forwardRef, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Lock } from "lucide-react";
import { CATEGORIES, linkSegments, type LoreEntry } from "@/lib/lore-data";

type Props = {
  text: string;
  onChange: (t: string) => void;
  lore: LoreEntry[];
  fontSize: number;
  readOnly: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
};

const TYPO = "mx-auto block w-full max-w-3xl whitespace-pre-wrap break-words pb-40 pt-4 font-serif leading-[2] tracking-wide";

export const LinkedEditor = forwardRef<HTMLTextAreaElement, Props>(function LinkedEditor(
  { text, onChange, lore, fontSize, readOnly, scrollRef }, ref,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const [hover, setHover] = useState<{ entry: LoreEntry; x: number; y: number; below: boolean } | null>(null);
  const segs = useMemo(() => linkSegments(text, lore), [text, lore]);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, fontSize]);

  const setRef = (el: HTMLTextAreaElement | null) => {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return (
    <div ref={scrollRef} className="editor-scroll h-full overflow-y-auto px-6" onScroll={() => setHover(null)}>
      <div className="relative">
        <textarea
          ref={setRef}
          aria-label="正文"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          placeholder="在此开始码字……"
          style={{ fontSize }}
          className={`${TYPO} resize-none overflow-hidden bg-transparent outline-hidden placeholder:text-muted-foreground`}
        />
        <div aria-hidden className={`${TYPO} pointer-events-none absolute inset-x-0 top-0 text-transparent`} style={{ fontSize }}>
          {segs.map((s) =>
            s.entry ? (
              <span
                key={s.offset}
                data-testid="lore-link"
                className="pointer-events-auto cursor-help underline decoration-primary/60 decoration-dashed decoration-1 underline-offset-[6px]"
                onMouseEnter={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const below = r.top < 260;
                  setHover({ entry: s.entry!, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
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
