import { useCallback, useEffect, useRef, useState } from 'react';
import { onDataChange } from './api';

/** Ticks every `ms` so timers re-render. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/**
 * Loads data, then keeps it fresh: polls every `every` ms (the real backend has no push),
 * and refetches at once after any write in this tab or another tab.
 */
export function useLive<T>(load: () => Promise<T>, deps: unknown[], every = 3000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      const d = await loadRef.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data');
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const run = () => alive && refresh();
    run();
    const id = setInterval(run, every);
    const off = onDataChange(run);
    return () => {
      alive = false;
      clearInterval(id);
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, refresh, setData };
}

/** 125s → "02:05"; 1h → "01:00:00" */
export function clock(totalSeconds: number, forceHours = false) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h || forceHours ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
