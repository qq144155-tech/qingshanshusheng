import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen, ChevronDown, ChevronRight, Clock, FileText, Maximize2, Minimize2, Minus, Plus,
  Shield, Sparkles, Library, AlertTriangle, Users, Columns2, Keyboard, ShieldCheck, Wand2, Zap, Loader2, Square, Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  BOOK_TITLE, DEFAULT_CHAPTER, VOLUMES, countWords, findChapter, readMinutes,
} from "@/lib/novel-data";
import { EXAMPLE_LORE, checkViolations, lockedRules, type LoreEntry } from "@/lib/lore-data";
import { LorePanel } from "./LorePanel";
import { LinkedEditor } from "./LinkedEditor";
import { CraftTools, type Hook } from "./CraftTools";
import { PacingWave } from "./PacingWave";
import { RelationsPanel } from "./RelationsPanel";
import { ABPanel, type AB } from "./ABPanel";
import { DEFAULT_RELATIONS, clampAffinity, type Relations, type Status, STATUSES } from "@/lib/relations";
import { STYLES, type RefineId, type StyleId } from "@/lib/craft-prompts";

type Mode = "steady" | "danger" | "twist" | "director";
const KEY = (id: string) => `novelcraft:chapter:${id}`;

const CARDS: { mode: Exclude<Mode, "director">; title: string; desc: string; icon: typeof Shield; tone: string }[] = [
  { mode: "steady", title: "稳扎稳打", desc: "顺势推进，铺垫人物心理与伏笔，节奏稳健。", icon: Shield, tone: "text-primary" },
  { mode: "danger", title: "突发险境", desc: "强敌骤现、危机陡升，让主角陷入绝境。", icon: Zap, tone: "text-warn" },
  { mode: "twist", title: "神级反转", desc: "颠覆预期又合乎逻辑，爽点直接拉满。", icon: Sparkles, tone: "text-twist" },
];

export function Workbench() {
  const [chapterId, setChapterId] = useState(DEFAULT_CHAPTER);
  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [fontSize, setFontSize] = useState(18);
  const [focus, setFocus] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ v1: true, v2: false });
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [style, setStyle] = useState<StyleId>("qidian");
  const [hooks, setHooks] = useState<Hook[]>([]);

  useEffect(() => {
    const st = localStorage.getItem("novelcraft:style");
    if (st && st in STYLES) setStyle(st as StyleId);
  }, []);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [leftTab, setLeftTab] = useState<"toc" | "lore" | "people">("toc");
  const [abMode, setAbMode] = useState(false);
  const [ab, setAb] = useState<AB>({ a: "", b: "", fused: "" });
  const [rel, setRel] = useState<Relations>(DEFAULT_RELATIONS);
  const [relLoaded, setRelLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("novelcraft:relations");
      if (raw) setRel(JSON.parse(raw) as Relations);
    } catch { /* keep default */ }
    setRelLoaded(true);
  }, []);
  useEffect(() => {
    if (relLoaded) localStorage.setItem("novelcraft:relations", JSON.stringify(rel));
  }, [rel, relLoaded]);
  const [lore, setLore] = useState<LoreEntry[]>(EXAMPLE_LORE);
  const [loreLoaded, setLoreLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("novelcraft:lore");
      if (raw) setLore(JSON.parse(raw) as LoreEntry[]);
    } catch { /* keep example */ }
    setLoreLoaded(true);
  }, []);
  useEffect(() => {
    if (loreLoaded) localStorage.setItem("novelcraft:lore", JSON.stringify(lore));
  }, [lore, loreLoaded]);

  const loadExample = () => {
    const userAdded = lore.filter((l) => !EXAMPLE_LORE.some((x) => x.id === l.id));
    setLore([...EXAMPLE_LORE, ...userAdded]);
    toast.success("已载入青云大陆示例世界观");
  };
  const abortRef = useRef<AbortController | null>(null);

  const found = findChapter(chapterId);

  // Load chapter from local storage (client only).
  useEffect(() => {
    const stored = localStorage.getItem(KEY(chapterId));
    setText(stored ?? found?.chapter.initial ?? "");
    setLoaded(true);
    const fs = Number(localStorage.getItem("novelcraft:fontSize"));
    if (fs >= 14 && fs <= 28) setFontSize(fs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterId]);

  // Real-time save.
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(KEY(chapterId), text);
    setSavedAt(new Date());
  }, [text, chapterId, loaded]);

  useEffect(() => {
    localStorage.setItem("novelcraft:fontSize", String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setFocus(false); };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFocus = async () => {
    if (!focus) {
      setFocus(true);
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setFocus(false);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  };

  const switchChapter = (id: string) => {
    if (busy) { toast.warning("AI 生成中，请先停止"); return; }
    setLoaded(false);
    setChapterId(id);
  };

  const scrollBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  const typewrite = (render: (acc: string) => (t: string) => string, scroll: boolean) => {
    const queue: string[] = [];
    let acc = "";
    let finished = false;
    let resolve: () => void = () => {};
    const drained = new Promise<void>((r) => { resolve = r; });
    const timer = setInterval(() => {
      if (queue.length) {
        acc += queue.splice(0, Math.max(1, Math.ceil(queue.length / 30))).join("");
        setText(render(acc));
        if (scroll) requestAnimationFrame(scrollBottom);
      } else if (finished) {
        clearInterval(timer);
        resolve();
      }
    }, 28);
    return {
      push: (s: string) => queue.push(...Array.from(s)),
      finish: () => { finished = true; return drained; },
    };
  };

  const ctxPayload = () => ({
    context: areaRef.current?.value ?? "",
    rules: lockedRules(lore).map((l) => l.rule),
    lore: lore.map((l) => `${l.name}${l.realm ? `（${l.realm}）` : ""}：${l.desc}`).join("\n").slice(0, 4000),
    style,
  });

  /** Reads a /api/continue text stream, calling onChunk for each piece. */
  const fetchStream = async (extra: object, onChunk: (s: string) => void, signal: AbortSignal) => {
    const res = await fetch("/api/continue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ctxPayload(), ...extra }),
      signal,
    });
    if (!res.ok || !res.body) throw new Error((await res.text()) || "生成失败");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { value, done: d } = await reader.read();
      if (d) break;
      onChunk(dec.decode(value, { stream: true }));
    }
  };

  const reportError = (e: unknown) => {
    if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "生成失败");
  };

  /** Streams AI text from /api/continue into the chapter using the given render. */
  const streamInto = async (key: string, extra: object, render: (acc: string) => (t: string) => string, scroll = true) => {
    setBusy(key);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const tw = typewrite(render, scroll);
    let ok = false;
    try {
      await fetchStream(extra, tw.push, ctrl.signal);
      ok = true;
    } catch (e) {
      reportError(e);
    }
    await tw.finish();
    setBusy(null);
    return ok;
  };

  const runAB = async (extra: object) => {
    setBusy("ab");
    setAb({ a: "", b: "", fused: "" });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const results = await Promise.allSettled((["A", "B"] as const).map((v) =>
      fetchStream({ ...extra, variant: v }, (c) => setAb((x) => (v === "A" ? { ...x, a: x.a + c } : { ...x, b: x.b + c })), ctrl.signal)));
    const failed = results.find((r) => r.status === "rejected");
    if (failed && failed.status === "rejected") reportError(failed.reason);
    setBusy(null);
    return !failed;
  };

  const runFuse = async () => {
    if (busy || !ab.a || !ab.b) return;
    setBusy("fuse");
    setAb((x) => ({ ...x, fused: "" }));
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await fetchStream({ task: "fuse", fuse: { a: ab.a.slice(0, 4000), b: ab.b.slice(0, 4000) } }, (c) => setAb((x) => ({ ...x, fused: x.fused + c })), ctrl.signal);
    } catch (e) { reportError(e); }
    setBusy(null);
  };

  const adoptText = async (t: string, label: string) => {
    if (busy || !t.trim()) return;
    const base = areaRef.current?.value ?? text;
    setAb({ a: "", b: "", fused: "" });
    setBusy("adopt");
    const tw = typewrite(appendRender(base), true);
    tw.push(t.trim());
    await tw.finish();
    setBusy(null);
    toast.success(`已采纳${label}`);
  };

  const analyzeRelations = async () => {
    if (busy) return;
    setBusy("relations");
    try {
      const characters = lore.filter((l) => l.category === "character").map((l) => l.name);
      const res = await fetch("/api/relations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context: areaRef.current?.value ?? text, characters, current: rel.links.map((l) => `${l.from}->${l.to}:${l.affinity}`).join("；") }),
      });
      const data = (await res.json()) as { statuses?: { name: string; status: string }[]; links?: { from: string; to: string; affinity: number; note: string }[]; error?: string };
      if (!res.ok || !data.links || !data.statuses) throw new Error(data.error ?? "分析失败");
      setRel((r) => {
        const statuses = { ...r.statuses };
        for (const st of data.statuses ?? []) if ((STATUSES as readonly string[]).includes(st.status)) statuses[st.name] = st.status as Status;
        const links = [...r.links];
        for (const l of data.links ?? []) {
          if (!l.from || !l.to || l.from === l.to) continue;
          const i = links.findIndex((x) => x.from === l.from && x.to === l.to);
          const next = { from: l.from, to: l.to, affinity: clampAffinity(l.affinity), note: l.note };
          if (i >= 0) links[i] = { ...links[i]!, ...next };
          else links.push({ id: `l${Date.now()}${links.length}`, ...next });
        }
        return { statuses, links };
      });
      toast.success("已根据本章更新人物关系");
    } catch (e) { reportError(e); }
    setBusy(null);
  };

  const appendRender = (base: string) => (acc: string) => () =>
    base.replace(/\s*$/, "") + "\n\n" + acc.replace(/^\s+/, "");

  const run = useCallback(async (mode: Mode, override?: string) => {
    if (busy) return;
    const instr = (override ?? instruction).trim();
    if (mode === "director" && !instr) { toast.error("请先输入导演指令"); return; }
    const extra = { task: "continue", mode, ...(mode === "director" ? { instruction: instr } : {}) };
    const base = areaRef.current?.value ?? text;
    const ok = abMode ? await runAB(extra) : await streamInto(mode, extra, appendRender(base));
    if (ok && mode === "director" && override === undefined) setInstruction("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, instruction, lore, style, text, abMode]);

  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const idx = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
      const card = CARDS[idx];
      if (!card) return;
      e.preventDefault();
      void runRef.current(card.mode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Tab: adopt the current AI suggestion — fused version, then branch A, then first hook. */
  const adoptCurrent = () => {
    if (busy) return false;
    if (ab.fused) { void adoptText(ab.fused, "融合版"); return true; }
    if (ab.a) { void adoptText(ab.a, "分支 A"); return true; }
    const h = hooks[0];
    if (h) { void adoptHook(h); return true; }
    return false;
  };

  const runFight = async (fight: { a: string; b: string; skill: string }) => {
    if (busy) return;
    const base = areaRef.current?.value ?? text;
    await streamInto("fight", { task: "fight", fight }, appendRender(base));
  };

  const runRefine = async (kind: RefineId, start: number, end: number) => {
    if (busy) return;
    const full = areaRef.current?.value ?? text;
    const selected = full.slice(start, end);
    if (!selected.trim()) return;
    const pre = full.slice(0, start);
    const post = full.slice(end);
    await streamInto(`refine-${kind}`, { task: "refine", refine: { kind, text: selected.slice(0, 3000) } }, (acc) => () => pre + acc.trim() + post, false);
  };

  const fetchHooks = async () => {
    if (busy) return;
    setBusy("hooks");
    setHooks([]);
    try {
      const res = await fetch("/api/hooks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ctxPayload()) });
      const data = (await res.json()) as { hooks?: Hook[]; error?: string };
      if (!res.ok || !data.hooks) throw new Error(data.error ?? "生成失败");
      setHooks(data.hooks);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "生成失败");
    }
    setBusy(null);
  };

  const adoptHook = async (h: Hook) => {
    if (busy) return;
    const full = (areaRef.current?.value ?? text).replace(/\s*$/, "");
    const cut = full.lastIndexOf("\n");
    const base = cut >= 0 ? full.slice(0, cut) : "";
    setHooks([]);
    setBusy("adopt");
    const tw = typewrite((acc) => () => (base ? base.replace(/\s*$/, "") + "\n\n" : "") + acc, true);
    tw.push(h.text.trim());
    await tw.finish();
    setBusy(null);
    toast.success(`已采纳「${h.type}」，替换章末段落`);
  };

  const stop = () => abortRef.current?.abort();

  const words = countWords(text);
  const rules = lockedRules(lore);
  const violations = checkViolations(text, lore);

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      {/* Top bar */}
      {!focus && (
        <header className="flex h-14 shrink-0 items-center gap-4 border-b border-border bg-panel px-4">
          <div className="flex items-center gap-2 text-primary">
            <Wand2 className="h-5 w-5" />
            <span className="text-sm font-semibold tracking-wide">NovelCraft AI</span>
          </div>
          <div className="h-5 w-px bg-border" />
          <h1 className="font-serif text-lg font-bold">《{BOOK_TITLE}》</h1>
          <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">{found?.volume.title}</span>
          <select
            aria-label="章节切换"
            value={chapterId}
            onChange={(e) => switchChapter(e.target.value)}
            className="rounded-md border border-input bg-secondary px-2 py-1 text-sm outline-hidden focus:ring-2 focus:ring-ring"
          >
            {VOLUMES.map((v) => (
              <optgroup key={v.id} label={v.title}>
                {v.chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </optgroup>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            文风
            <select
              aria-label="文风切换"
              value={style}
              onChange={(e) => { const v = e.target.value as StyleId; setStyle(v); localStorage.setItem("novelcraft:style", v); toast.success(`已切换为【${STYLES[v].label}】，后续推演将遵循该文风`); }}
              className="rounded-md border border-input bg-secondary px-2 py-1 text-sm text-foreground outline-hidden focus:ring-2 focus:ring-ring"
            >
              {(Object.keys(STYLES) as StyleId[]).map((k) => <option key={k} value={k}>【{STYLES[k].label}】</option>)}
            </select>
          </label>
          <div className="ml-auto flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><FileText className="h-4 w-4" /><b data-testid="word-count" className="text-foreground tabular-nums">{words.toLocaleString()}</b> 字</span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />约 {readMinutes(words)} 分钟</span>
            {savedAt && <span className="flex items-center gap-1 text-xs"><Check className="h-3.5 w-3.5 text-primary" />已本地保存</span>}
          </div>
        </header>
      )}
      {!focus && <PacingWave text={text} />}

      <div className="flex min-h-0 flex-1">
        {/* Outline */}
        {!focus && (
          <aside className="w-72 shrink-0 overflow-y-auto border-r border-border bg-panel p-3">
            <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-md bg-secondary p-1 text-xs">
              <button role="tab" aria-selected={leftTab === "toc"} onClick={() => setLeftTab("toc")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "toc" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><BookOpen className="h-3.5 w-3.5" />目录大纲</button>
              <button role="tab" aria-selected={leftTab === "lore"} onClick={() => setLeftTab("lore")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "lore" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><Library className="h-3.5 w-3.5" />设定集</button>
              <button role="tab" aria-selected={leftTab === "people"} onClick={() => setLeftTab("people")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "people" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><Users className="h-3.5 w-3.5" />人物</button>
            </div>
            {leftTab === "people" && <RelationsPanel characters={lore.filter((l) => l.category === "character").map((l) => l.name)} rel={rel} onChange={setRel} onAnalyze={() => void analyzeRelations()} busy={busy} />}
            {leftTab === "lore" && <LorePanel lore={lore} onChange={setLore} onLoadExample={loadExample} />}
            {leftTab === "toc" && VOLUMES.map((v) => (
              <div key={v.id} className="mb-1">
                <button
                  onClick={() => setOpen((o) => ({ ...o, [v.id]: !o[v.id] }))}
                  className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-sm font-medium hover:bg-secondary"
                >
                  {open[v.id] ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  {v.title}
                </button>
                {open[v.id] && (
                  <ul className="ml-4 border-l border-border pl-2">
                    {v.chapters.map((c) => (
                      <li key={c.id}>
                        <button
                          onClick={() => switchChapter(c.id)}
                          className={`w-full truncate rounded-md px-2 py-1.5 text-left text-sm transition-colors ${c.id === chapterId ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                        >
                          {c.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </aside>
        )}

        {/* Editor */}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-end gap-1 px-6 pt-3">
            <button aria-label="减小字号" onClick={() => setFontSize((s) => Math.max(14, s - 1))} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><Minus className="h-4 w-4" /></button>
            <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">{fontSize}px</span>
            <button aria-label="增大字号" onClick={() => setFontSize((s) => Math.min(28, s + 1))} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><Plus className="h-4 w-4" /></button>
            <button onClick={toggleFocus} className="ml-2 flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:border-primary hover:text-primary">
              {focus ? <><Minimize2 className="h-3.5 w-3.5" />退出专注</> : <><Maximize2 className="h-3.5 w-3.5" />专注模式</>}
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <LinkedEditor ref={areaRef} scrollRef={scrollRef} text={text} onChange={setText} lore={lore} fontSize={fontSize} readOnly={!!busy} busy={busy} onRefine={(k, a, b) => void runRefine(k, a, b)} onTab={adoptCurrent} onSlash={(v) => void run("director", v)} />
          </div>

          {/* Director bar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-6">
            <form
              onSubmit={(e) => { e.preventDefault(); void run("director"); }}
              className="pointer-events-auto flex w-full max-w-3xl items-center gap-2 rounded-xl border border-border bg-panel/95 p-2 shadow-glow backdrop-blur-md"
            >
              <Wand2 className="ml-2 h-4 w-4 shrink-0 text-primary" />
              <input
                aria-label="导演指令"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="输入导演指令，如：让反派长老突然闯入"
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm outline-hidden placeholder:text-muted-foreground"
              />
              {busy ? (
                <button type="button" onClick={stop} className="flex items-center gap-1.5 rounded-lg bg-secondary px-4 py-2 text-sm font-medium hover:bg-muted">
                  <Square className="h-3.5 w-3.5" />停止
                </button>
              ) : (
                <button type="submit" className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50" disabled={!instruction.trim()}>
                  <Sparkles className="h-4 w-4" />推演
                </button>
              )}
            </form>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0.5 flex justify-center gap-3 text-[10px] text-muted-foreground/60" data-testid="hotkey-hints">
            <Keyboard className="h-3 w-3" />
            <span><kbd className="font-sans">/</kbd> 原地导演指令</span>
            <span><kbd className="font-sans">Tab</kbd> 采纳 AI 建议</span>
            <span><kbd className="font-sans">Alt+1/2/3</kbd> 选定走向卡片</span>
          </div>
        </main>

        {/* AI panel */}
        {!focus && (
          <aside className={`${abMode ? "w-[34rem]" : "w-80"} shrink-0 overflow-y-auto border-l border-border bg-panel p-4 transition-[width]`}>
            <div data-testid="power-indicator" className={`mb-4 rounded-lg border p-3 ${violations.length ? "border-destructive/50 bg-destructive/10" : "border-ok/40 bg-ok/10"}`}>
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className={`relative flex h-2.5 w-2.5 shrink-0`}>
                  <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${violations.length ? "bg-destructive" : "bg-ok"}`} />
                  <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${violations.length ? "bg-destructive" : "bg-ok"}`} />
                </span>
                {violations.length ? <AlertTriangle className="h-3.5 w-3.5 text-destructive" /> : <ShieldCheck className="h-3.5 w-3.5 text-ok" />}
                <span className={violations.length ? "text-destructive" : "text-ok"}>战力一致性防崩</span>
              </div>
              <p className="mt-1.5 text-xs text-foreground">
                {violations.length
                  ? `检测到 ${violations.length} 处战力越级！`
                  : `已锁定 ${rules.length} 条境界规则，未检测到战力越级`}
              </p>
              {violations.map((v) => (
                <p key={v.entry.id} className="mt-1 text-xs text-muted-foreground">“{v.phrase}” 违反铁律：{v.entry.rule}</p>
              ))}
            </div>
            <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />AI 智囊</div>
            <p className="mb-3 text-xs text-muted-foreground">剧情走向 3 选 1，点击卡片即可续写下一段。</p>
            <div role="radiogroup" aria-label="推演模式" className="mb-3 grid grid-cols-2 gap-1 rounded-md bg-secondary p-1 text-xs">
              <button role="radio" aria-checked={!abMode} disabled={!!busy} onClick={() => setAbMode(false)} className={`rounded px-2 py-1.5 ${!abMode ? "bg-card text-primary" : "text-muted-foreground"}`}>单走向直写</button>
              <button role="radio" aria-checked={abMode} disabled={!!busy} onClick={() => setAbMode(true)} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${abMode ? "bg-card text-primary" : "text-muted-foreground"}`}><Columns2 className="h-3.5 w-3.5" />A/B 双走向盲测</button>
            </div>
            <div className={abMode ? "grid grid-cols-3 gap-2" : "space-y-3"}>
              {CARDS.map((c, i) => {
                const Icon = c.icon;
                const active = busy === c.mode;
                return (
                  <button
                    key={c.mode}
                    onClick={() => void run(c.mode)}
                    disabled={!!busy}
                    className={`group w-full rounded-xl border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-glow disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${active ? "border-primary shadow-glow" : "border-border"}`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className={`flex items-center gap-1.5 font-serif font-bold ${abMode ? "text-sm" : "text-base"} ${c.tone}`}><Icon className="h-4 w-4" />【{c.title}】</span>
                      {active ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <kbd className="rounded border border-border px-1 font-sans text-[10px] text-muted-foreground/70">Alt+{i + 1}</kbd>}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">{c.desc}</p>
                  </button>
                );
              })}
            </div>
            {abMode && <ABPanel ab={ab} busy={busy} onAdopt={(t, l) => void adoptText(t, l)} onFuse={() => void runFuse()} />}
            {busy && <p className="mt-4 flex items-center gap-2 text-xs text-primary"><Loader2 className="h-3.5 w-3.5 animate-spin" />AI 生成中……</p>}
            <CraftTools
              busy={busy}
              lore={lore}
              hooks={hooks}
              onHooks={() => void fetchHooks()}
              onAdopt={(h) => void adoptHook(h)}
              onDismissHooks={() => setHooks([])}
              onFight={(f) => void runFight(f)}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
