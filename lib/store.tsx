'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from 'react';
import { defaults, initialState, parseState, type State, type Settings } from './model';
import { readPhotos, type Photo } from './photos';
import { validLiveData } from './validate-live';
const KEY = 'homehub-state-v2';
type Hub = {
  state: State;
  setState: Dispatch<SetStateAction<State>>;
  setting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  ready: boolean;
  now: Date;
  photos: Photo[];
  reloadPhotos: () => Promise<void>;
  photosLoading: boolean;
  busy: boolean;
  setBusy: Dispatch<SetStateAction<boolean>>;
  notify: (text: string) => void;
  message: string;
  audio: () => void;
  storageError: boolean;
  wakeStatus: string;
  restoreState: (next: State) => void;
};
const Context = createContext<Hub | null>(null);
function migrate(): State {
  const saved = localStorage.getItem(KEY);
  if (saved) return parseState(JSON.parse(saved));
  const settings = JSON.parse(localStorage.getItem('hub-settings') || '{}');
  const tasks = JSON.parse(localStorage.getItem('hub-tasks') || '[]');
  const deadline = Number(localStorage.getItem('hub-timer') || 0);
  return parseState({
    ...initialState,
    settings: {
      ...defaults,
      ...settings,
      theme: settings.theme === 'auto' ? 'auto' : settings.theme,
      widgets: defaults.widgets.map((w) => ({
        ...w,
        visible: !(settings.hidden || []).some(
          (s: string) => s.toLowerCase() === w.id || (s === 'Reminders' && w.id === 'tasks'),
        ),
      })),
    },
    playlists:
      typeof settings.music === 'string' && settings.music !== 'https://music.amazon.com/'
        ? [
            {
              id: 'migrated-amazon',
              title: 'Your Amazon Music',
              url: settings.music,
              artwork: '',
              color: 'ocean',
            },
          ]
        : [],
    tasks: Array.isArray(tasks)
      ? tasks.map((t) => ({ ...t, due: '', priority: 'none', list: 'Personal' }))
      : [],
    timers: deadline
      ? [
          {
            id: 'migrated',
            label: 'Timer',
            duration: 300000,
            remaining: 300000,
            deadline,
            finished: false,
          },
        ]
      : [],
  });
}
export function HubProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initialState),
    [ready, setReady] = useState(false),
    [now, setNow] = useState(new Date(0)),
    [photos, setPhotos] = useState<Photo[]>([]),
    [photosLoading, setPhotosLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [storageError, setStorageError] = useState(false),
    [wakeStatus, setWakeStatus] = useState('Off');
  const photoURLs = useRef<string[]>([]),
    audioCtx = useRef<AudioContext | null>(null),
    timeout = useRef<ReturnType<typeof setTimeout> | null>(null),
    photoGeneration = useRef(0);
  const notify = useCallback((text: string) => {
    setMessage(text);
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setMessage(''), 7000);
  }, []);
  const reloadPhotos = useCallback(async () => {
    const generation = ++photoGeneration.current;
    try {
      const rows = await readPhotos();
      if (generation !== photoGeneration.current) return;
      const old = photoURLs.current;
      const next = rows.map((p) => ({
        id: p.id,
        name: p.name,
        width: p.width,
        height: p.height,
        added: p.added,
        url: URL.createObjectURL(p.blob),
      }));
      photoURLs.current = next.map((p) => p.url);
      setPhotos(next);
      old.forEach(URL.revokeObjectURL);
    } finally {
      if (generation === photoGeneration.current) setPhotosLoading(false);
    }
  }, []);
  const restoreState = useCallback((next: State) => {
    // Explicit restore/reset can recover after a corrupt or previously full store.
    localStorage.setItem(KEY, JSON.stringify(next));
    setStorageError(false);
    setState(next);
  }, []);
  const audio = useCallback(() => {
    try {
      audioCtx.current ??= new AudioContext();
      void audioCtx.current.resume();
    } catch {
      /* audio is optional */
    }
  }, []);
  useEffect(() => {
    try {
      setState(migrate());
    } catch {
      notify(
        'Saved data could not be read. Export or recover your browser data before clearing it.',
      );
      setStorageError(true);
    }
    setNow(new Date());
    setReady(true);
    void reloadPhotos().catch(() =>
      notify('Photo storage is unavailable. Check Safari storage permissions.'),
    );
    const tick = setInterval(() => setNow(new Date()), 250);
    return () => {
      clearInterval(tick);
      photoGeneration.current++;
      photoURLs.current.forEach(URL.revokeObjectURL);
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, [notify, reloadPhotos]);
  useEffect(() => {
    if (!ready || storageError) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      setStorageError(true);
      notify(
        'Local storage is full or unavailable. Your latest changes could not be saved. Export a backup.',
      );
    }
  }, [state, ready, notify, storageError]);
  useEffect(() => {
    if (!ready) return;
    const completed = state.timers.filter(
      (t) => t.deadline !== null && !t.finished && t.deadline <= now.getTime(),
    );
    if (!completed.length) return;
    setState((s) => ({
      ...s,
      timers: s.timers.map((t) =>
        completed.some((c) => c.id === t.id)
          ? { ...t, deadline: null, remaining: 0, finished: true }
          : t,
      ),
    }));
    notify(completed.map((t) => t.label || 'Timer').join(', ') + ' finished');
    try {
      const ctx = audioCtx.current;
      if (ctx?.state === 'running') {
        for (let i = 0; i < 3; i++) {
          const o = ctx.createOscillator(),
            g = ctx.createGain();
          o.connect(g);
          g.connect(ctx.destination);
          o.frequency.value = 740;
          g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.45);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.45 + 0.3);
          o.start(ctx.currentTime + i * 0.45);
          o.stop(ctx.currentTime + i * 0.45 + 0.32);
        }
      }
    } catch {
      /* visual notification remains available */
    }
  }, [now, state.timers, ready, notify]);
  useEffect(() => {
    if (!ready || !state.settings.wakeLock) {
      setWakeStatus('Off');
      return;
    }
    let lock: WakeLockSentinel | undefined;
    let active = true;
    let pending = false;
    async function request() {
      if (pending || (lock && !lock.released) || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        if (!('wakeLock' in navigator)) {
          setWakeStatus('Not supported');
          return;
        }
        const result = await navigator.wakeLock.request('screen');
        if (!active) {
          await result.release();
          return;
        }
        lock = result;
        setWakeStatus('Keeping display awake');
        lock.addEventListener('release', () => {
          if (active) setWakeStatus('Released by device');
        });
      } catch {
        if (active) setWakeStatus('Unavailable · check device settings');
      } finally {
        pending = false;
      }
    }
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      active = false;
      void lock?.release();
      document.removeEventListener('visibilitychange', request);
    };
  }, [ready, state.settings.wakeLock]);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker
      .register('/sw.js')
      .catch(() => notify('Offline setup could not finish. Reconnect and reopen HomeHub.'));
  }, [notify]);
  const setting = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) =>
      setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } })),
    [],
  );
  return (
    <Context.Provider
      value={{
        state,
        setState,
        setting,
        ready,
        now,
        photos,
        reloadPhotos,
        photosLoading,
        busy,
        setBusy,
        notify,
        message,
        audio,
        storageError,
        wakeStatus,
        restoreState,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useHub() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('HomeHub provider is missing');
  return ctx;
}
export type Cached<T> = {
  data: T | null;
  loading: boolean;
  error: string;
  updated: number;
  refresh: () => void;
  cached: boolean;
};
export function useLiveData<T>(url: string, interval: number): Cached<T> {
  const [result, setResult] = useState({
    data: null as T | null,
    loading: true,
    error: '',
    updated: 0,
    cached: false,
  });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const key = 'homehub-cache:' + url;
    setResult({ data: null, loading: true, error: '', updated: 0, cached: false });
    try {
      const raw = JSON.parse(localStorage.getItem(key) || 'null');
      if (raw?.data && typeof raw.updated === 'number' && validLiveData(url, raw.data))
        setResult({
          data: raw.data,
          updated: raw.updated,
          loading: false,
          error: '',
          cached: true,
        });
    } catch {
      /* network will refresh */
    }
    async function update() {
      try {
        const res = await fetch(url, { signal: controller.signal });
        const json = await res.json();
        if (!res.ok || json.error) throw new Error(json.error || 'Service unavailable.');
        if (!validLiveData(url, json))
          throw new Error('The provider returned incomplete data. Try again later.');
        if (!active) return;
        const updated = Date.now();
        setResult({ data: json, loading: false, error: '', updated, cached: false });
        try {
          localStorage.setItem(key, JSON.stringify({ data: json, updated }));
        } catch {
          /* the main data save reports storage failures */
        }
      } catch (e) {
        if (active)
          setResult((r) => ({
            ...r,
            loading: false,
            cached: !!r.data,
            error: e instanceof Error ? e.message : 'Network unavailable.',
          }));
      }
    }
    void update();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void update();
    }, interval);
    function online() {
      void update();
    }
    window.addEventListener('online', online);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('online', online);
    };
  }, [url, interval, revision]);
  return { ...result, refresh: () => setRevision((n) => n + 1) };
}
