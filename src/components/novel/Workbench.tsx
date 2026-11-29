import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen, ChevronDown, ChevronRight, Clock, FileText, Maximize2, Minimize2, Minus, Plus,
  Shield, Sparkles, Library, AlertTriangle, Menu, PanelRight, ShieldAlert, Download, Settings, Crown, Gem, Users, Columns2, Keyboard, ShieldCheck, Wand2, Zap, Loader2, Square, Check, MoreHorizontal, } from "lucide-react";
import { toast } from "sonner";
import {
  countWords, readMinutes,
} from "@/lib/novel-data";
import { EXAMPLE_LORE, checkViolations, lockedRules, type LoreEntry } from "@/lib/lore-data";
import { LorePanel } from "./LorePanel";
import { LinkedEditor } from "./LinkedEditor";
import { CraftTools, type Hook } from "./CraftTools";
import { PacingWave } from "./PacingWave";
import { PricingDialog } from "./PricingDialog";
import { SettingsDialog } from "./SettingsDialog";
import { AccountMenu } from "./AccountMenu";
import { CompliancePanel } from "./CompliancePanel";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatQuota, type Byok } from "@/lib/quota";
import { applyReplacements, scanCompliance, type Hit } from "@/lib/compliance";
import { downloadText, toMd, toTxt } from "@/lib/export";
import { RelationsPanel } from "./RelationsPanel";
import { ABPanel, type AB } from "./ABPanel";
import { clampAffinity, type Relations, type Status, STATUSES } from "@/lib/relations";
import { STYLES, type RefineId, type StyleId } from "@/lib/craft-prompts";
import { useEditorTools } from "@/hooks/use-editor-tools";
import { useWorkspace } from "@/hooks/use-workspace";
import { activeVolumes, editChapter, formatNovel } from "@/lib/workspace";
import { OutlinePanel } from "./OutlinePanel";
import { StudioDialog } from "./StudioDialog";
import { STUDIO_LABELS, type StudioTaskId } from "@/lib/studio";
import { useQuota } from '@/hooks/use-quota';
import { aiHeaders, quotaChanged } from '@/lib/ai-request';
import { BookshelfDialog } from './BookshelfDialog';
import { SandboxDialog } from "./SandboxDialog";
import { useExtraction } from "@/hooks/use-extraction";
import { composeContext } from "@/lib/context-composer";
import { ImportDialog } from './ImportDialog';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

type Mode = "steady" | "danger" | "twist" | "director";
const KEY = (id: string) => `novelcraft:chapter:${id}`;

const CARDS: { mode: Exclude<Mode, "director">; title: string; desc: string; icon: typeof Shield; tone: string }[] = [
  { mode: "steady", title: "稳扎稳打", desc: "顺势推进，铺垫人物心理与伏笔，节奏稳健。", icon: Shield, tone: "text-primary" },
  { mode: "danger", title: "突发险境", desc: "强敌骤现、危机陡升，让主角陷入绝境。", icon: Zap, tone: "text-warn" },
  { mode: "twist", title: "神级反转", desc: "颠覆预期又合乎逻辑，爽点直接拉满。", icon: Sparkles, tone: "text-twist" },
];

export function Workbench() {
  const ws = useWorkspace();
  const { workspace, update, chapterId, setChapterId, text, setText, loaded, lore, setLore, found } = ws;
  useEditorTools(loaded, ws.book.title, found?.chapter.title ?? "未选择章节", text);
  const volumes = activeVolumes(workspace);
  const BOOK_TITLE = ws.book.title;
  const [shelfOpen,setShelfOpen] = useState(false);
  const [importOpen,setImportOpen] = useState(false);
  const [sandboxOpen,setSandboxOpen] = useState(false);
  const extraction = useExtraction(`${ws.owner}:${ws.book.id}`,update);
  const quotaState = useQuota(ws.owner);
  const quota = quotaState.quota;
  const [studioTask, setStudioTask] = useState<StudioTaskId | null>(null);
  const [formatBefore, setFormatBefore] = useState<{ id: string; text: string } | null>(null);
  const [fontSize, setFontSize] = useState(18);
  const [focus, setFocus] = useState(false);
  // Phone soft keyboard: follow the visual viewport so nothing hides behind the keyboard.
  const [vh, setVh] = useState<number | null>(null);
  const [kbOpen, setKb] = useState(false);
  const [typing, setTyping] = useState(false);
  const [outlineEditing, setOutlineEditing] = useState(false);
  const kb = kbOpen || typing;
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const open = window.matchMedia("(max-width: 639px)").matches && window.innerHeight - vv.height > 120;
      setKb(open);
      setVh(open ? vv.height : null);
      if (open) window.scrollTo(0, 0);
    };
    onResize();
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);
  const [open, setOpen] = useState<Record<string, boolean>>({ v1: true, v2: false });
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { ws.setSyncPaused(!!busy); if (!busy) void ws.retry(); }, [busy, ws.setSyncPaused, ws.retry]);
  const [style, setStyle] = useState<StyleId>("qidian");
  const [hooks, setHooks] = useState<Hook[]>([]);

  useEffect(() => {
    const st = localStorage.getItem("novelcraft:style");
    if (st && st in STYLES) setStyle(st as StyleId);
  }, []);

  const areaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [leftTab, setLeftTab] = useState<"toc" | "lore" | "people">("toc");
  const [abMode, setAbMode] = useState(false);
  const [byok, setByok] = useState<Byok>({ provider: "builtin", apiKey: "", baseUrl: "" });
  const [pricingOpen, setPricingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const quotaRef = useRef(quota);
  quotaRef.current = quota;
  useEffect(() => {
    try {
      const b = localStorage.getItem("novelcraft:byok");
      if (b) setByok(JSON.parse(b) as Byok);
    } catch { /* ignore */ }
  }, []);
  const useByok = byok.provider !== "builtin" && !!byok.apiKey;
  const spend = (_generated: string) => quotaChanged();
  const spendBuiltin = (_generated: string) => quotaChanged();
  const ensureQuota = () => {
    if (!ws.owner) { toast.error("请先登录领取 AI 试用额度"); setPricingOpen(true); return false; }
    if (!quotaState.ready) { toast.error(quotaState.error || "正在读取云端额度，请稍后再试"); void quotaState.refresh(); return false; }
    if (quotaRef.current > 0) return true;
    setPricingOpen(true); toast.error("AI 额度已用完或正在生成中占用；购买通道尚未开通"); return false;
  };
  const [ab, setAb] = useState<AB>({ a: "", b: "", fused: "" });
  const rel = workspace.relations;
  const setRel = (action: React.SetStateAction<Relations>) => update(w => ({ ...w, relations: typeof action === 'function' ? action(w.relations) : action }));
  const loadExample = () => {
    const userAdded = lore.filter((l) => !EXAMPLE_LORE.some((x) => x.id === l.id));
    setLore([...EXAMPLE_LORE, ...userAdded]);
    toast.success("已载入青云大陆示例世界观");
  };
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    abortRef.current?.abort();
    setStudioTask(null); setHooks([]); setAb({ a: "", b: "", fused: "" });
    setImportOpen(false); setSandboxOpen(false);
    setHits(null); setFormatBefore(null); setBusy(null);
  }, [ws.owner, ws.book.id]);
  useEffect(() => { setShelfOpen(false); }, [ws.owner]);

  useEffect(() => {
    const fs = Number(localStorage.getItem("novelcraft:fontSize"));
    if (fs >= 14 && fs <= 28) setFontSize(fs);
  }, []);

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
    setChapterId(id);
    setLeftOpen(false);
    setHits(null);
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
    context: (areaRef.current?.value ?? text).slice(-20000),
    ...composeContext(workspace, areaRef.current?.value ?? text, instruction),
    story: { ...workspace, sandbox: [], volumes: found ? [{ ...found.volume, chapters: [{ ...found.chapter, body: '', initial: '' }] }] : [] },
    style,
    ...(byok.provider !== "builtin" && byok.apiKey ? { byok: { provider: byok.provider, apiKey: byok.apiKey, baseUrl: byok.baseUrl } } : {}),
  });

  /** Reads a /api/continue text stream, calling onChunk for each piece. */
  const fetchStream = async (extra: object, onChunk: (s: string) => void, signal: AbortSignal) => {
    const res = await fetch("/api/continue", {
      method: "POST",
      headers: await aiHeaders(),
      body: JSON.stringify({ ...ctxPayload(), ...extra }),
      signal,
    });
    if (!res.ok || !res.body) {
      const raw = await res.text();
      let message = raw;
      try { message = (JSON.parse(raw) as { error?: string }).error ?? raw; } catch { /* plain-text error */ }
      if (res.status === 401 || res.status === 402) setPricingOpen(true);
      throw new Error(message || "生成失败");
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let all = "";
    try {
      for (;;) {
        const { value, done: d } = await reader.read();
        if (d) break;
        const chunk = dec.decode(value, { stream: true });
        all += chunk;
        onChunk(chunk);
      }
    } finally {
      spend(all);
    }
  };

  const reportError = (e: unknown) => {
    if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "生成失败");
  };

  /** Streams AI text from /api/continue into the chapter using the given render. */
  const streamInto = async (key: string, extra: object, render: (acc: string) => (t: string) => string, scroll = true) => {
    if (!ensureQuota()) return false;
    setRightOpen(false);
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
    if (!ensureQuota()) return false;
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
    if (busy || !ab.a || !ab.b || !ensureQuota()) return;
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
    setRightOpen(false);
    setBusy("adopt");
    const tw = typewrite(appendRender(base), true);
    tw.push(t.trim());
    await tw.finish();
    setBusy(null);
    toast.success(`已采纳${label}`);
  };

  const analyzeRelations = async () => {
    if (busy || !ensureQuota()) return;
    setBusy("relations");
    try {
      const characters = lore.filter((l) => l.category === "character").map((l) => l.name);
      const res = await fetch("/api/relations", {
        method: "POST",
        headers: await aiHeaders(),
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
          const previous = links[i];
          if (previous) links[i] = { ...previous, ...next };
          else links.push({ id: `l${Date.now()}${links.length}`, ...next });
        }
        return { statuses, links };
      });
      toast.success("已根据本章更新人物关系");
    } catch (e) { reportError(e); }
    quotaChanged(); setBusy(null);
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
  }, [busy, instruction, lore, style, text, abMode, workspace, byok]);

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
    if (busy || !ensureQuota()) return;
    setBusy("hooks");
    setHooks([]);
    try {
      const res = await fetch("/api/hooks", { method: "POST", headers: await aiHeaders(), body: JSON.stringify(ctxPayload()) });
      const data = (await res.json()) as { hooks?: Hook[]; error?: string };
      if (!res.ok || !data.hooks) throw new Error(data.error ?? "生成失败");
      setHooks(data.hooks);
      spendBuiltin(data.hooks.map((h) => h.text).join(""));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "生成失败");
    }
    quotaChanged(); setBusy(null);
  };

  const adoptHook = async (h: Hook) => {
    if (busy) return;
    const full = (areaRef.current?.value ?? text).replace(/\s*$/, "");
    const cut = full.lastIndexOf("\n");
    const base = cut >= 0 ? full.slice(0, cut) : "";
    setHooks([]);
    setRightOpen(false);
    setBusy("adopt");
    const tw = typewrite((acc) => () => (base ? base.replace(/\s*$/, "") + "\n\n" : "") + acc, true);
    tw.push(h.text.trim());
    await tw.finish();
    setBusy(null);
    toast.success(`已采纳「${h.type}」，替换章末段落`);
  };

  const analyzeChapter = () => {
    if (!found || busy || extraction.progress || !ensureQuota()) return;
    void extraction.analyze(workspace,[{ ...found.chapter, body: areaRef.current?.value ?? text }]);
  };
  const stop = () => { abortRef.current?.abort(); extraction.cancel(); };

  const runCompliance = () => {
    const found = scanCompliance(areaRef.current?.value ?? text);
    setHits(found);
    if (!found.length) toast.success("合规自测通过，未发现敏感词");
  };
  const replaceHits = (list: Hit[]) => {
    const next = applyReplacements(areaRef.current?.value ?? text, list);
    setText(next);
    setHits(scanCompliance(next));
    toast.success(`已替换 ${list.length} 处`);
  };
  const jumpTo = (h: Hit) => {
    const el = areaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(h.start, h.end);
  };
  // Keep highlights in sync while the author edits during a scan.
  useEffect(() => {
    if (hits) setHits(scanCompliance(text));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const chapterBody = (id: string, initial: string) => (id === chapterId ? text : workspace.volumes.flatMap(v => v.chapters).find(c => c.id === id)?.body ?? initial);
  const doExport = (scope: "chapter" | "volume", fmt: "txt" | "md") => {
    const vol = found?.volume;
    if (!vol || !found) return;
    const chapters = scope === "chapter"
      ? [{ title: found.chapter.title, body: text }]
      : vol.chapters.map((c) => ({ title: c.title, body: chapterBody(c.id, c.initial) })).filter((c) => c.body.trim());
    const content = fmt === "txt" ? toTxt(BOOK_TITLE, vol.title, chapters) : toMd(BOOK_TITLE, vol.title, chapters);
    const name = `${BOOK_TITLE}-${scope === "chapter" ? found.chapter.title : vol.title}.${fmt}`.replace(/[\\/:*?"<>|]/g, "_");
    downloadText(content, name, fmt === "txt" ? "text/plain" : "text/markdown");
    toast.success(`已导出 ${name}`);
  };

  const words = countWords(text);
  const rules = lockedRules(lore);
  const violations = checkViolations(text, lore);

  const styleSelect = (
    <select
      aria-label="文风切换"
      value={style}
      onChange={(e) => { const v = e.target.value as StyleId; setStyle(v); localStorage.setItem("novelcraft:style", v); toast.success(`已切换为【${STYLES[v].label}】，后续推演将遵循该文风`); }}
      className="rounded-md border border-input bg-secondary px-2 py-1 text-sm text-foreground outline-hidden focus:ring-2 focus:ring-ring"
    >
      {(Object.keys(STYLES) as StyleId[]).map((k) => <option key={k} value={k}>【{STYLES[k].label}】</option>)}
    </select>
  );
  const leftPanel = (
    <>
            <div className="mb-3 flex gap-2"><Button size="sm" variant="outline" className="min-w-0 flex-1" disabled={!!busy || !loaded} onClick={() => { setLeftOpen(false); setShelfOpen(true); }}><Library />我的书架</Button><Button size="sm" variant="outline" className="min-w-0 flex-1" disabled={!!busy || !loaded} onClick={() => { setLeftOpen(false); setImportOpen(true); }}><Download />导入文档</Button></div>
            <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-md bg-secondary p-1 text-xs">
              <button role="tab" aria-selected={leftTab === "toc"} onClick={() => setLeftTab("toc")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "toc" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><BookOpen className="h-3.5 w-3.5" />目录大纲</button>
              <button role="tab" aria-selected={leftTab === "lore"} onClick={() => setLeftTab("lore")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "lore" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><Library className="h-3.5 w-3.5" />设定集</button>
              <button role="tab" aria-selected={leftTab === "people"} onClick={() => setLeftTab("people")} className={`flex items-center justify-center gap-1 rounded px-2 py-1.5 ${leftTab === "people" ? "bg-card text-primary" : "text-muted-foreground hover:text-foreground"}`}><Users className="h-3.5 w-3.5" />人物</button>
            </div>
            {leftTab === "people" && <RelationsPanel characters={lore.filter((l) => l.category === "character").map((l) => l.name)} rel={rel} onChange={setRel} onAnalyze={() => void analyzeRelations()} busy={busy} />}
            {leftTab === "lore" && <><Button variant="outline" size="sm" className="mb-3 w-full justify-between" onClick={() => { setLeftOpen(false); setSandboxOpen(true); }}><Library />设定沙盒<span className="text-primary">{workspace.sandbox.length}</span></Button><div className="mb-3 grid grid-cols-2 gap-2"><Button size="sm" variant="outline" disabled={!!busy || !loaded} onClick={() => { setLeftOpen(false); setStudioTask("lore-audit"); }}><Sparkles />逻辑自检</Button><Button size="sm" variant="outline" disabled={!!busy || !loaded} onClick={() => { setLeftOpen(false); setStudioTask("worldbuild"); }}><Plus />沙盘拓建</Button></div><LorePanel lore={lore} onChange={setLore} onLoadExample={loadExample} /></>}
            {leftTab === "toc" && <OutlinePanel workspace={workspace} update={update} selected={chapterId} onSelect={switchChapter} onOutline={() => { setLeftOpen(false); setStudioTask("outline"); }} disabled={!!busy || !loaded} />}

    </>
  );
  const rightPanel = (
    <>
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground lg:hidden">
              <span>本章 <b className="text-foreground tabular-nums">{words.toLocaleString()}</b> 字 · 约 {readMinutes(words)} 分钟</span>
              <label className="flex items-center gap-1">文风 {styleSelect}</label>
            </div>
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
                  : `已锁定 ${rules.length} 条规则，关键词自测未命中违规`}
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
                      {active ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <kbd className="hidden rounded border border-border px-1 font-sans text-[10px] text-muted-foreground/70 lg:inline-block">Alt+{i + 1}</kbd>}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">{c.desc}</p>
                  </button>
                );
              })}
            </div>
            {abMode && <ABPanel ab={ab} busy={busy} onAdopt={(t, l) => void adoptText(t, l)} onFuse={() => void runFuse()} />}
            {busy && <p className="mt-4 flex items-center gap-2 text-xs text-primary"><Loader2 className="h-3.5 w-3.5 animate-spin" />AI 生成中……</p>}
            <Button variant="outline" size="sm" className="mt-4 w-full" disabled={!!busy || !!extraction.progress || !loaded || !text.trim()} onClick={analyzeChapter}><Sparkles />逆向萃取本章设定与冲突</Button>
            {extraction.progress && <div role="status" className="mt-2 flex items-center gap-2 text-xs text-primary"><Loader2 className="h-4 w-4 animate-spin" /><span className="min-w-0 flex-1">{extraction.progress}</span><Button size="sm" variant="ghost" onClick={extraction.cancel}>停止分析</Button></div>}
            <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => { setRightOpen(false); setSandboxOpen(true); }}>设定沙盒 · {workspace.sandbox.length} 条待办</Button>
            <details className="my-4 border-y border-border py-3" open><summary className="cursor-pointer text-sm font-semibold">审查与灵感</summary><div className="mt-3 grid grid-cols-2 gap-2">{(["logic", "reader", "names", "outline"] as StudioTaskId[]).map(t => <Button key={t} variant="outline" size="sm" className="min-w-0 px-2 text-xs" disabled={!!busy || !loaded} onClick={() => { setRightOpen(false); setStudioTask(t); }}><Sparkles />{STUDIO_LABELS[t]}</Button>)}</div></details>
            <CraftTools
              busy={busy}
              lore={lore}
              hooks={hooks}
              onHooks={() => void fetchHooks()}
              onAdopt={(h) => void adoptHook(h)}
              onDismissHooks={() => setHooks([])}
              onFight={(f) => void runFight(f)}
            />
    </>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground" style={vh ? { height: vh } : undefined}>
      {/* Top bar */}
      {!focus && (
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-panel px-2 sm:gap-3 sm:px-4">
          <button aria-label="打开目录与设定" onClick={() => setLeftOpen(true)} className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"><Menu className="h-5 w-5" /></button>
          <div className="hidden shrink-0 items-center gap-2 text-primary sm:flex">
            <Wand2 className="h-5 w-5" />
            <span className="hidden text-sm font-semibold tracking-wide xl:inline">NovelCraft AI</span>
          </div>
          <Button variant="ghost" size="icon" className="hidden shrink-0 sm:inline-flex" aria-label="我的书架" title="我的书架 / 切换作品" disabled={!!busy || !loaded} onClick={() => setShelfOpen(true)}><Library /></Button>
          <h1 className="min-w-0 truncate font-serif text-base font-bold sm:text-lg">《{BOOK_TITLE}》</h1>
          <span className="hidden shrink-0 rounded border border-border px-2 py-0.5 text-xs text-muted-foreground 2xl:inline">{found?.volume.title}</span>
          <select
            aria-label="章节切换"
            value={chapterId}
            onChange={(e) => switchChapter(e.target.value)}
            className="hidden max-w-48 rounded-md border border-input bg-secondary px-2 py-1 text-sm outline-hidden focus:ring-2 focus:ring-ring md:block"
          >
            {volumes.map((v) => (
              <optgroup key={v.id} label={v.title}>
                {v.chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </optgroup>
            ))}
          </select>
          <label className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
            文风
            {styleSelect}
          </label>
          <div className="hidden items-center gap-3 text-sm text-muted-foreground 2xl:flex">
            <span className="flex items-center gap-1.5"><FileText className="h-4 w-4" /><b data-testid="word-count" className="text-foreground tabular-nums">{words.toLocaleString()}</b> 字</span>
            <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" />约 {readMinutes(words)} 分钟</span>
            
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button onClick={runCompliance} aria-label="合规自测" className="hidden sm:flex items-center gap-1 rounded-md border border-warn/40 p-1.5 text-xs text-warn hover:bg-warn/10 md:px-2.5"><ShieldAlert className="h-4 w-4" /><span className="hidden md:inline">合规自测</span></button>
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="导出" className="hidden sm:flex items-center gap-1 rounded-md border border-border p-1.5 text-xs text-muted-foreground hover:text-foreground md:px-2.5"><Download className="h-4 w-4" /><span className="hidden md:inline">导出</span></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs">当前章节</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => doExport("chapter", "txt")}>导出本章 .TXT</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => doExport("chapter", "md")}>导出本章 .MD</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs">{found?.volume.title}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => doExport("volume", "txt")}>导出全卷 .TXT</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => doExport("volume", "md")}>导出全卷 .MD</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button aria-label="系统设置" onClick={() => setSettingsOpen(true)} className={`relative hidden sm:block rounded-md border border-border p-1.5 hover:text-foreground ${useByok ? "text-primary" : "text-muted-foreground"}`}><Settings className="h-4 w-4" /></button>
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="更多操作" className="rounded-md border border-border p-1.5 text-muted-foreground hover:text-foreground sm:hidden"><MoreHorizontal className="h-4 w-4" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem disabled={!!busy || !loaded} onSelect={() => setShelfOpen(true)}><Library />我的书架</DropdownMenuItem>
                <DropdownMenuItem disabled={!!busy || !loaded} onSelect={() => setImportOpen(true)}><Download />导入文档</DropdownMenuItem>
                <DropdownMenuItem onSelect={runCompliance}><ShieldAlert className="h-4 w-4 text-warn" />合规自测</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setSettingsOpen(true)}><Settings className="h-4 w-4" />系统设置</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setPricingOpen(true)}><Crown className="h-4 w-4 text-warn" />升级 VIP</DropdownMenuItem>
                <DropdownMenuItem disabled={!!busy || !text.trim()} onSelect={() => { setFormatBefore({ id: chapterId, text }); setText(formatNovel(text)); toast.success("已标准排版，可撤销"); }}><Wand2 className="h-4 w-4" />一键标准排版</DropdownMenuItem>
                <DropdownMenuItem disabled={!formatBefore || formatBefore.id !== chapterId || !!busy} onSelect={() => { if (formatBefore?.id === chapterId) { setText(formatBefore.text); setFormatBefore(null); } }}>撤销排版</DropdownMenuItem>
                <DropdownMenuItem disabled={!text.trim()} onSelect={() => void navigator.clipboard.writeText(formatNovel(text)).then(() => toast.success("已复制发布格式")).catch(() => toast.error("复制失败，请导出 TXT"))}>复制发布格式</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void toggleFocus()}><Maximize2 className="h-4 w-4" />进入禅模式</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs">导出</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => doExport("chapter", "txt")}>导出本章 .TXT</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => doExport("chapter", "md")}>导出本章 .MD</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => doExport("volume", "txt")}>导出全卷 .TXT</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => doExport("volume", "md")}>导出全卷 .MD</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              data-testid="quota-capsule"
              onClick={() => setPricingOpen(true)}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs tabular-nums ${quota <= 0 && !useByok ? "border-destructive/60 text-destructive" : "border-primary/50 text-primary"} hover:bg-primary/10`}
            >
              <Gem className="h-3.5 w-3.5" />{!ws.owner ? "登录试用" : !quotaState.ready ? "核对额度" : <><span className="hidden sm:inline">剩余 </span>{formatQuota(quota)}<span className="hidden sm:inline"> 字</span></>}
            </button>
            <button onClick={() => setPricingOpen(true)} className="hidden items-center gap-1 rounded-full bg-warn px-3 py-1 text-xs font-bold text-primary-foreground hover:opacity-90 sm:flex"><Crown className="h-3.5 w-3.5" />升级 VIP</button>
            <AccountMenu />
            <button aria-label="打开 AI 智囊" onClick={() => setRightOpen(true)} className="rounded-md bg-primary/15 p-1.5 text-primary xl:hidden"><PanelRight className="h-4 w-4" /></button>
          </div>
        </header>
      )}
      {!focus && !kb && <PacingWave text={text} />}
      {!focus && <div className="flex h-6 shrink-0 items-center justify-between border-b border-border bg-panel px-3 text-[10px] text-muted-foreground"><span className="min-w-0 truncate" role="status">{ws.status}</span><Button size="sm" variant="ghost" className="h-5 px-1 text-[10px]" onClick={() => void ws.retry()}>核对同步</Button></div>}

      <div className="flex min-h-0 flex-1">
        {/* Outline */}
        {!focus && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-r border-border bg-panel p-3 lg:block">
{leftPanel}
          </aside>
        )}

        {/* Editor */}
        <main
          className="relative flex min-w-0 flex-1 flex-col"
          onFocusCapture={(e) => { if (e.target === areaRef.current && window.matchMedia("(max-width: 639px)").matches) setTyping(true); if (e.target instanceof HTMLTextAreaElement && e.target.getAttribute("aria-label") === "本章细纲") setOutlineEditing(true); }}
          onBlurCapture={(e) => { if (e.target === areaRef.current) setTyping(false); if (e.target instanceof HTMLTextAreaElement && e.target.getAttribute("aria-label") === "本章细纲") setOutlineEditing(false); }}
        >
          {!focus && (!kb || outlineEditing) && found && <details className="mx-3 mt-2 border-b border-border pb-2 sm:mx-6"><summary className="cursor-pointer truncate text-xs text-muted-foreground">{found.chapter.title} · 本章任务与细纲备忘</summary><textarea aria-label="本章细纲" className="mt-2 max-h-28 min-h-16 w-full resize-y rounded-md border border-input bg-panel p-2 text-sm outline-hidden focus:border-primary" value={found.chapter.outline} disabled={!!busy || !loaded} onChange={e => update(w => editChapter(w, chapterId, { outline: e.target.value }))} /></details>}
          {focus && <div className="flex h-10 shrink-0 items-center justify-end gap-3 px-4 text-xs text-muted-foreground"><span>{words} 字</span><Button variant="ghost" size="icon" aria-label="退出禅模式" title="退出禅模式" onClick={() => void toggleFocus()}><Minimize2 /></Button></div>}
          <div className={`flex-wrap items-center justify-end gap-1 px-3 pt-1 sm:px-6 sm:pt-3 ${kb || focus ? "hidden" : "flex"}`}>
            <button aria-label="减小字号" onClick={() => setFontSize((s) => Math.max(14, s - 1))} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><Minus className="h-4 w-4" /></button>
            <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">{fontSize}px</span>
            <button aria-label="增大字号" onClick={() => setFontSize((s) => Math.min(28, s + 1))} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"><Plus className="h-4 w-4" /></button>
            <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="一键标准排版" title="一键标准排版" disabled={!!busy || !loaded || !text.trim()} onClick={() => { setFormatBefore({ id: chapterId, text }); setText(formatNovel(text)); toast.success("已标准排版，可撤销"); }}><Wand2 /></Button>
            {formatBefore?.id === chapterId && <Button variant="ghost" size="sm" className="hidden sm:inline-flex" disabled={!!busy} onClick={() => { setText(formatBefore.text); setFormatBefore(null); }}>撤销排版</Button>}
            <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="复制发布格式" title="复制发布格式" disabled={!!busy || !text.trim()} onClick={() => void navigator.clipboard.writeText(formatNovel(text)).then(() => toast.success("已复制发布格式")).catch(() => toast.error("复制失败，请使用 TXT 导出"))}><Download /></Button>
            <button onClick={toggleFocus} className="ml-2 flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:border-primary hover:text-primary">
              {focus ? <><Minimize2 className="h-3.5 w-3.5" />退出专注</> : <><Maximize2 className="h-3.5 w-3.5" /><span className="sm:hidden">禅模式</span><span className="hidden sm:inline">专注模式</span></>}
            </button>
          </div>
          <div className="min-h-0 flex-1">
            {!loaded && <p className="px-4 py-3 text-xs text-muted-foreground">正在核对稿件…</p>}
            {!found && loaded && <div className="p-6 text-sm text-muted-foreground">暂无章节<Button className="ml-3" size="sm" onClick={() => { setLeftTab("toc"); setLeftOpen(true); }}>新建章节</Button></div>}
            <LinkedEditor zen={focus} ref={areaRef} scrollRef={scrollRef} text={text} onChange={setText} lore={focus ? [] : lore} fontSize={fontSize} readOnly={!!busy || !loaded || !found} busy={busy} onRefine={(k, a, b) => void runRefine(k, a, b)} onTab={adoptCurrent} onSlash={(v) => void run("director", v)} hits={focus ? null : hits} />
          </div>
          {!focus && hits && <CompliancePanel hits={hits} text={text} onReplace={(h) => replaceHits([h])} onReplaceAll={() => replaceHits(hits)} onClose={() => setHits(null)} onJump={jumpTo} />}

          {/* Director bar */}
          {!focus && <div className="pointer-events-none flex shrink-0 justify-center border-t border-border bg-background px-2 py-1.5 sm:absolute sm:inset-x-0 sm:bottom-5 sm:border-0 sm:bg-transparent sm:px-6 sm:py-0">
            <form
              onSubmit={(e) => { e.preventDefault(); void run("director"); }}
              className="pointer-events-auto flex w-full max-w-3xl items-center gap-2 rounded-xl border border-border bg-panel/95 p-1.5 backdrop-blur-md sm:p-2 sm:shadow-glow"
            >
              <Wand2 className="ml-2 h-4 w-4 shrink-0 text-primary" />
              <input
                aria-label="导演指令"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="输入导演指令，如：让反派长老突然闯入"
                enterKeyHint="send"
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-base sm:text-sm outline-hidden placeholder:text-muted-foreground"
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
          </div>}
          {!focus && <div className="pointer-events-none absolute inset-x-0 bottom-0.5 hidden justify-center gap-3 lg:flex text-[10px] text-muted-foreground/60" data-testid="hotkey-hints">
            <Keyboard className="h-3 w-3" />
            <span><kbd className="font-sans">/</kbd> 原地导演指令</span>
            <span><kbd className="font-sans">Tab</kbd> 采纳 AI 建议</span>
            <span><kbd className="font-sans">Alt+1/2/3</kbd> 选定走向卡片</span>
          </div>}
        </main>

        {/* AI panel */}
        {!focus && (
          <aside className={`${abMode ? "w-[34rem]" : "w-80"} hidden shrink-0 overflow-y-auto border-l border-border bg-panel p-4 transition-[width] xl:block`}>
{rightPanel}
          </aside>
        )}
      </div>
      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto border-border bg-panel p-3 pt-10">
          <SheetHeader className="sr-only"><SheetTitle>目录与设定</SheetTitle></SheetHeader>
          {leftPanel}
        </SheetContent>
      </Sheet>
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="right" className={`w-[92vw] overflow-y-auto border-border bg-panel p-4 pt-10 ${abMode ? "max-w-xl" : "max-w-sm"}`}>
          <SheetHeader className="sr-only"><SheetTitle>AI 智囊</SheetTitle></SheetHeader>
          {rightPanel}
        </SheetContent>
      </Sheet>
      <BookshelfDialog open={shelfOpen} onClose={() => setShelfOpen(false)} shelf={ws.shelf} update={ws.updateShelf} disabled={!!busy || !loaded} />
      <ImportDialog key={`${ws.owner}:${ws.book.id}:${importOpen}`} open={importOpen} onClose={() => setImportOpen(false)} workspace={workspace} update={update} canAnalyze={ensureQuota} onAnalyze={(w,chapters) => void extraction.analyze(w,chapters)} />
      <SandboxDialog key={`${ws.owner}:${ws.book.id}`} open={sandboxOpen} onClose={() => setSandboxOpen(false)} workspace={workspace} update={update} disabled={!!busy || !loaded} onJump={p => { setSandboxOpen(false); setLeftOpen(false); setRightOpen(false); setChapterId(p.chapterId); window.setTimeout(() => { const el = areaRef.current; if (!el) return; const i = el.value.indexOf(p.evidence); if (i >= 0) { el.focus(); el.setSelectionRange(i,i+p.evidence.length); } },100); }} />
      <StudioDialog key={`${ws.owner}:${ws.book.id}`} task={studioTask} onClose={() => setStudioTask(null)} workspace={workspace} update={update} style={style} canGenerate={ensureQuota} onSpend={spendBuiltin} onBusy={b => setBusy(b ? "studio" : null)} onJump={evidence => { const i = text.indexOf(evidence); if (i < 0) { toast.warning("原文已变化，请重新审查"); return; } requestAnimationFrame(() => { areaRef.current?.focus(); areaRef.current?.setSelectionRange(i, i + evidence.length); }); }} />
      <Dialog open={!!ws.conflict}><DialogContent className="w-[calc(100%-1.5rem)] rounded-lg [&>button:last-child]:hidden"><DialogTitle>发现另一台设备的新版本</DialogTitle><DialogDescription>不会自动覆盖；选择后会保留两版的本机备份，合并会将本机作品作为独立副本保留，不覆盖云端原作。</DialogDescription><Button variant="outline" onClick={() => downloadText(JSON.stringify(ws.shelf, null, 2), "NovelCraft-本机稿件备份.json", "application/json")}><Download />先下载本机备份</Button><div className="flex flex-wrap gap-2"><Button onClick={() => ws.resolveConflict("merge")}>保留两版并合并</Button><Button variant="outline" onClick={() => ws.resolveConflict("cloud")}>采用云端版本</Button><Button variant="outline" onClick={() => ws.resolveConflict("local")}>采用本机版本</Button></div></DialogContent></Dialog>
      <PricingDialog open={pricingOpen} onOpenChange={setPricingOpen} quota={quota} plan={quotaState.plan} history={quotaState.history} signedIn={!!ws.owner} error={quotaState.error} onRefresh={() => void quotaState.refresh()} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} value={byok} onSave={(b) => { setByok(b); localStorage.setItem("novelcraft:byok", JSON.stringify(b)); }} />
    </div>
  );
}
