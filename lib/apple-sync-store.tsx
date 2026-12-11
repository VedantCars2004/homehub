'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { parseAppleSnapshot, type AppleSnapshot } from './apple-sync';
import { useHub } from './store';
const CACHE = 'homehub-apple-cache-v1',
  OPTOUT = 'homehub-apple-opt-out';
type Connection = {
  snapshot: AppleSnapshot | null;
  configured: boolean;
  paired: boolean;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  connect: (code: string) => Promise<void>;
  disconnect: () => Promise<void>;
  clearRemote: () => Promise<void>;
};
const Context = createContext<Connection | null>(null);
export function AppleSyncProvider({ children }: { children: ReactNode }) {
  const { ready } = useHub();
  const [snapshot, setSnapshot] = useState<AppleSnapshot | null>(null),
    [configured, setConfigured] = useState(false),
    [paired, setPaired] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const generation = useRef(0),
    pending = useRef<AbortController | null>(null),
    enabled = useRef(false),
    optOut = useRef(false),
    etag = useRef('');
  const remember = useCallback((value: AppleSnapshot | null) => {
    setSnapshot(value);
    etag.current = value ? '"apple-' + Date.parse(value.exportedAt) + '"' : '';
    try {
      if (value) localStorage.setItem(CACHE, JSON.stringify(value));
      else localStorage.removeItem(CACHE);
    } catch {
      /* On-screen data remains available if the browser cache is full. */
    }
  }, []);
  const refresh = useCallback(async () => {
    if (pending.current || optOut.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const epoch = generation.current;
    setLoading(true);
    let timedOut = false;
    const deadline = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 12000);
    try {
      const res = await fetch('/api/apple-sync', {
        signal: controller.signal,
        cache: 'no-store',
        headers: etag.current ? { 'If-None-Match': etag.current } : {},
      });
      if (res.status === 304) {
        if (epoch === generation.current) {
          setConfigured(true);
          setPaired(true);
          enabled.current = true;
          setError('');
        }
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Apple updates could not refresh.');
      if (epoch !== generation.current) return;
      setConfigured(data.configured === true);
      setPaired(data.paired === true);
      enabled.current = data.paired === true;
      setError('');
      if (data.paired) {
        const value = data.snapshot
          ? parseAppleSnapshot(data.snapshot, new Date(data.snapshot.receivedAt))
          : null;
        remember(value);
      }
    } catch (e) {
      if (epoch === generation.current && (!controller.signal.aborted || timedOut))
        setError(
          timedOut
            ? 'Apple sync timed out. Showing saved data.'
            : e instanceof Error
              ? e.message
              : 'Apple updates are unavailable.',
        );
    } finally {
      clearTimeout(deadline);
      if (epoch === generation.current) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, [remember]);
  useEffect(() => {
    if (!ready) return;
    try {
      optOut.current = localStorage.getItem(OPTOUT) === 'true';
      const saved = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (saved && !optOut.current) remember(parseAppleSnapshot(saved, new Date(saved.receivedAt)));
    } catch {
      /* Ignore damaged optional cached snapshots. */
    }
    if (!optOut.current) void refresh();
    else {
      const epoch = generation.current;
      void fetch('/api/apple-sync', {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })
        .then((r) => r.json())
        .then((data) => {
          if (epoch === generation.current) setConfigured(data.configured === true);
        })
        .catch(() => {});
    }
    const timer = setInterval(() => {
      if (enabled.current && document.visibilityState === 'visible') void refresh();
    }, 60000);
    const active = () => {
      if (enabled.current && document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('online', active);
    document.addEventListener('visibilitychange', active);
    return () => {
      generation.current++;
      pending.current?.abort();
      pending.current = null;
      clearInterval(timer);
      window.removeEventListener('online', active);
      document.removeEventListener('visibilitychange', active);
    };
  }, [ready, refresh, remember]);
  const connect = useCallback(
    async (code: string) => {
      const res = await fetch('/api/apple-sync/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Display pairing failed.');
      generation.current++;
      pending.current?.abort();
      pending.current = null;
      optOut.current = false;
      try {
        localStorage.removeItem(OPTOUT);
      } catch {
        /* cookie pairing still works */
      }
      await refresh();
    },
    [refresh],
  );
  const disconnect = useCallback(async () => {
    generation.current++;
    pending.current?.abort();
    pending.current = null;
    enabled.current = false;
    optOut.current = true;
    setPaired(false);
    setLoading(false);
    setError('');
    remember(null);
    try {
      localStorage.setItem(OPTOUT, 'true');
    } catch {
      /* Cookies are also cleared below. */
    }
    try {
      await fetch('/api/apple-sync/session', {
        method: 'DELETE',
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      /* Local disconnect works offline; the opt-out survives reopening. */
    }
  }, [remember]);
  const clearRemote = useCallback(async () => {
    generation.current++;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const res = await fetch('/api/apple-sync', { method: 'DELETE', signal: controller.signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Stored Apple data could not be deleted.');
      remember(null);
    } finally {
      pending.current = null;
      setLoading(false);
    }
  }, [remember]);
  return (
    <Context.Provider
      value={{
        snapshot,
        configured,
        paired,
        loading,
        error,
        refresh,
        connect,
        disconnect,
        clearRemote,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAppleSync() {
  const context = useContext(Context);
  if (!context) throw new Error('Apple sync provider is missing.');
  return context;
}
