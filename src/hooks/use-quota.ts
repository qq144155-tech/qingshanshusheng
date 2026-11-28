import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { getQuota } from '@/lib/quota.functions';
export function useQuota(owner: string | null) {
  const call = useServerFn(getQuota);
  const [snapshot,setSnapshot] = useState<Awaited<ReturnType<typeof getQuota>> | null>(null);
  const [error,setError] = useState('');
  const current = useRef(owner); current.current = owner;
  const refresh = useCallback(async () => {
    if (!owner) return;
    try { const result = await call(); if (current.current === owner) { setSnapshot(result); setError(''); } }
    catch { if (current.current === owner) setError('额度暂时无法读取'); }
  }, [owner,call]);
  useEffect(() => {
    setSnapshot(null); setError(''); void refresh();
    const tick = () => void refresh();
    window.addEventListener('novelcraft:quota-changed',tick); window.addEventListener('focus',tick);
    const timer = window.setInterval(tick,15000);
    return () => { window.removeEventListener('novelcraft:quota-changed',tick); window.removeEventListener('focus',tick); window.clearInterval(timer); };
  }, [refresh]);
  return { quota: owner ? snapshot?.balance ?? 0 : 0, plan: snapshot?.plan ?? 'free', history: snapshot?.history ?? [], error, refresh, ready: !!snapshot };
}