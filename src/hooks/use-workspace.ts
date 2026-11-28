import { useCallback, useEffect, useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAccount } from './use-account';
import { legacyWorkspace, currentChapter, editChapter, hasGuestWriting, type Workspace } from '@/lib/workspace';
import { activeBook, makeShelf, parseShelf, mergeShelves, type Shelf } from '@/lib/bookshelf';

const keyFor = (id: string | null) => `novelcraft:workspace:${id ?? 'guest'}`;
type Cache = { workspace: Shelf; revision: number; dirty: boolean };
function readCache(key: string): Cache | null {
  try { const raw = localStorage.getItem(key); if (!raw) return null; const obj = JSON.parse(raw); return { workspace: parseShelf(obj.workspace), revision: Number(obj.revision) || 0, dirty: !!obj.dirty }; } catch { return null; }
}
export function useWorkspace() {
  const account = useAccount();
  const mutationOwner = account.user?.id ?? null;
  const [workspace, setState] = useState<Shelf>(makeShelf);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState('本地保存');
  const [conflict, setConflict] = useState<Cache | null>(null);
  const ref = useRef({ workspace, revision: 0, dirty: false, owner: null as string | null, initialized: false, generation: 0, blocked: false, fresh: true });
  const running = useRef(false);
  const paused = useRef(false);
  const setSyncPaused = useCallback((value: boolean) => { paused.current = value; }, []);
  const persist = () => {
    const s = ref.current;
    try { localStorage.setItem(keyFor(s.owner), JSON.stringify({ workspace: s.workspace, revision: s.revision, dirty: s.dirty })); } catch { setStatus('本机空间不足，请导出备份'); }
  };
  const backup = (w: Shelf) => {
    const key = `${keyFor(ref.current.owner)}:backups`;
    try { const old = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown[]; localStorage.setItem(key, JSON.stringify([{ at: new Date().toISOString(), workspace: w }, ...old].slice(0, 5))); } catch { /* never clear current draft */ }
  };
  const updateShelf = useCallback((action: SetStateAction<Shelf>) => {
    const s = ref.current;
    if (!account.ready || !s.initialized || s.owner !== mutationOwner) return;
    s.workspace = typeof action === 'function' ? action(s.workspace) : action;
    s.dirty = true;
    s.fresh = false;
    setState(s.workspace);
    persist();
    setStatus(s.owner ? '等待同步' : '本地保存');
  }, [account.ready, mutationOwner]);
  const synchronize = useCallback(async () => {
    const s = ref.current;
    if (!s.owner || !s.initialized || s.blocked || paused.current || running.current) return;
    const generation = s.generation;
    const owner = s.owner;
    running.current = true;
    try {
      const read = await supabase.from('novel_workspaces').select('payload,revision').eq('user_id', owner).maybeSingle();
      if (generation !== ref.current.generation || paused.current) return;
      if (read.error) throw read.error;
      const remote = read.data ? { workspace: parseShelf(read.data.payload), revision: read.data.revision, dirty: false } : null;
      if (remote && s.revision === 0) {
        const cached = readCache(keyFor(owner));
        if (!s.fresh && cached?.dirty) { s.blocked = true; setConflict(remote); setStatus('发现不同版本'); return; }
        // Existing account on a new browser: adopt cloud, import non-demo guest drafts once.
        const importedKey = `${keyFor(owner)}:imported`;
        const guest = readCache(keyFor(null))?.workspace ?? makeShelf(legacyWorkspace(localStorage));
        const shouldImport = !localStorage.getItem(importedKey) && (guest.books.length > 1 || hasGuestWriting(activeBook(guest).document));
        s.workspace = shouldImport ? mergeShelves(remote.workspace, guest) : remote.workspace;
        s.revision = remote.revision; s.dirty = shouldImport; s.fresh = false;
        localStorage.setItem(importedKey, '1'); setState(s.workspace); persist();
      } else if (remote && remote.revision !== s.revision) {
        if (s.dirty) { s.blocked = true; setConflict(remote); setStatus('发现不同版本'); return; }
        s.workspace = remote.workspace; s.revision = remote.revision;
        setState(s.workspace); persist();
      }
      if (!s.dirty && remote) { setStatus('云端已同步'); return; }
      const snapshot = s.workspace;
      const revision = (remote?.revision ?? 0) + 1;
      setStatus('同步中…');
      const payload = JSON.parse(JSON.stringify(snapshot));
      const write = remote
        ? await supabase.from('novel_workspaces').update({ payload, revision, updated_at: new Date().toISOString() }).eq('user_id', owner).eq('revision', s.revision).select('revision').maybeSingle()
        : await supabase.from('novel_workspaces').insert({ user_id: owner, payload, revision }).select('revision').single();
      if (generation !== ref.current.generation) return;
      if (write.error) throw write.error;
      if (!write.data) { setStatus('版本已变化，等待核对'); return; }
      localStorage.setItem(`${keyFor(owner)}:imported`, '1');
      s.fresh = false; s.revision = write.data.revision; s.dirty = s.workspace !== snapshot;
      persist(); setStatus(s.dirty ? '等待同步' : '云端已同步');
    } catch { if (generation === ref.current.generation) setStatus('同步暂停 · 本机稿件已保留'); }
    finally { running.current = false; }
  }, []);
  useEffect(() => {
    if (!account.ready) return;
    const owner = account.user?.id ?? null;
    const old = ref.current;
    old.generation += 1;
    const cached = readCache(keyFor(owner));
    const guest = readCache(keyFor(null))?.workspace ?? makeShelf(legacyWorkspace(localStorage));
    const next = cached?.workspace ?? guest;
    ref.current = { workspace: next, revision: cached?.revision ?? 0, dirty: cached?.dirty ?? !!owner, owner, initialized: true, generation: old.generation, blocked: false, fresh: !cached };
    // A fresh signed-in device must read the cloud before allowing editing.
    setState(next); setConflict(null); setLoaded(!owner || !!cached);
    persist(); setStatus(owner ? '核对云端稿件…' : '本地保存');
    void synchronize().finally(() => { if (ref.current.owner === owner) setLoaded(true); });
    const interval = window.setInterval(() => void synchronize(), 15000);
    const refresh = () => { if (document.visibilityState === 'visible') void synchronize(); };
    window.addEventListener('online', refresh); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(interval); window.removeEventListener('online', refresh); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [account.ready, account.user?.id, synchronize]);
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => void synchronize(), 900);
    return () => window.clearTimeout(timer);
  }, [workspace, loaded, synchronize]);
  const resolveConflict = (choice: 'cloud' | 'local' | 'merge') => {
    if (!conflict) return;
    const s = ref.current;
    backup(s.workspace); backup(conflict.workspace);
    s.workspace = choice === 'cloud' ? conflict.workspace : choice === 'merge' ? mergeShelves(conflict.workspace, s.workspace) : s.workspace;
    s.revision = conflict.revision; s.dirty = choice !== 'cloud'; s.blocked = false;
    setState(s.workspace); setConflict(null); persist(); void synchronize();
  };
  const book = activeBook(workspace);
  const activeDocument = book.document;
  const bookId = book.id;
  const update = useCallback((action: SetStateAction<Workspace>) => {
    updateShelf(s => {
      if (s.activeId !== bookId) return s;
      return { ...s, books: s.books.map(b => b.id === bookId ? { ...b, document: typeof action === 'function' ? action(b.document) : action, updatedAt: new Date().toISOString() } : b) };
    });
  }, [bookId, updateShelf]);
  const found = currentChapter(activeDocument);
  const setText = (action: SetStateAction<string>) => update(w => { const f = currentChapter(w); if (!f) return w; const body = typeof action === 'function' ? action(f.chapter.body) : action; return editChapter(w, f.chapter.id, { body }); });
  const setLore = (action: SetStateAction<Workspace['lore']>) => update(w => ({ ...w, lore: typeof action === 'function' ? action(w.lore) : action }));
  return { owner: account.user?.id ?? null, workspace: activeDocument, shelf: workspace, book, updateShelf, update, loaded, status, setSyncPaused, conflict, resolveConflict, retry: synchronize, found, text: found?.chapter.body ?? '', setText, lore: activeDocument.lore, setLore, chapterId: found?.chapter.id ?? '', setChapterId: (id: string) => update(w => ({ ...w, chapterId: id })) };
}
