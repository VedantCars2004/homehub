export type Page =
  | 'Home'
  | 'Photos'
  | 'Music'
  | 'Tasks'
  | 'Clock'
  | 'Settings'
  | 'Calendar'
  | 'Weather'
  | 'News'
  | 'Markets';
export type DisplayMode = 'dashboard' | 'frame' | 'bedside' | 'clock' | 'music';
export const widgetIds = [
  'clock',
  'weather',
  'calendar',
  'photos',
  'tasks',
  'music',
  'timers',
  'news',
  'stocks',
] as const;
export type WidgetId = (typeof widgetIds)[number];
export type Widget = { id: WidgetId; visible: boolean; size: 'small' | 'medium' | 'large' };
export type Settings = {
  name: string;
  city: string;
  lat: number;
  lon: number;
  units: 'fahrenheit' | 'celsius';
  timeFormat: '12' | '24';
  seconds: boolean;
  clockStyle: 'digital' | 'analog';
  zones: string[];
  theme: 'light' | 'dark' | 'system' | 'auto';
  palette: 'ocean' | 'sage' | 'rose';
  nightStart: number;
  nightEnd: number;
  bedsideColor: 'red' | 'amber' | 'white';
  dim: number;
  idle: number;
  idleMode: DisplayMode;
  slide: number;
  shuffle: boolean;
  photoFit: 'contain' | 'cover';
  portraitBlur: boolean;
  overlays: boolean;
  wallpaper: string;
  shortcut: string;
  newsCategory: string;
  newsRefresh: number;
  tickers: string[];
  wakeLock: boolean;
  widgets: Widget[];
};
export type Task = {
  id: string;
  text: string;
  done: boolean;
  due: string;
  priority: 'none' | 'low' | 'medium' | 'high';
  list: string;
};
export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  notes: string;
};
export type Alarm = {
  id: string;
  time: string;
  label: string;
  days: number[];
  requestedAt: number;
  enabled: boolean;
};
export type Timer = {
  id: string;
  label: string;
  duration: number;
  remaining: number;
  deadline: number | null;
  finished: boolean;
};
export type Playlist = { id: string; title: string; url: string; artwork: string; color: string };
export type Stopwatch = { start: number | null; elapsed: number; laps: number[] };
export type State = {
  version: 2;
  settings: Settings;
  tasks: Task[];
  events: CalendarEvent[];
  alarms: Alarm[];
  timers: Timer[];
  playlists: Playlist[];
  stopwatch: Stopwatch;
};
export const defaults: Settings = {
  name: 'Vedant',
  city: 'Naperville',
  lat: 41.75,
  lon: -88.15,
  units: 'fahrenheit',
  timeFormat: '12',
  seconds: false,
  clockStyle: 'digital',
  zones: [],
  theme: 'auto',
  palette: 'ocean',
  nightStart: 22,
  nightEnd: 7,
  bedsideColor: 'red',
  dim: 0,
  idle: 5,
  idleMode: 'frame',
  slide: 15,
  shuffle: false,
  photoFit: 'contain',
  portraitBlur: true,
  overlays: true,
  wallpaper: '',
  shortcut: 'HomeHub Alarm',
  newsCategory: 'general',
  newsRefresh: 30,
  tickers: ['VOO', 'SPY', 'QQQ', 'AAPL', 'AMZN', 'MSFT', 'NVDA'],
  wakeLock: true,
  widgets: widgetIds.map((id) => ({
    id,
    visible: true,
    size: id === 'photos' ? 'large' : id === 'clock' || id === 'weather' ? 'medium' : 'small',
  })),
};
export const initialState: State = {
  version: 2,
  settings: defaults,
  tasks: [],
  events: [],
  alarms: [],
  timers: [],
  playlists: [],
  stopwatch: { start: null, elapsed: 0, laps: [] },
};
const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v.slice(0, 2000) : fallback);
const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
export function safeURL(value: string, amazon = false): string {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      (!amazon ||
        /^(music\.amazon\.(com|co\.uk|de|co\.jp|ca|com\.au|in|fr|it|es)|music\.a2z\.com)$/.test(
          url.hostname,
        ))
      ? url.href
      : '';
  } catch {
    return '';
  }
}
export function parseSettings(value: unknown): Settings {
  const s = obj(value) ? value : {};
  const result = { ...defaults };
  for (const key of ['name', 'city', 'shortcut'] as const)
    result[key] = str(s[key], defaults[key]).slice(0, 100);
  for (const [key, choices] of Object.entries({
    units: ['fahrenheit', 'celsius'],
    timeFormat: ['12', '24'],
    clockStyle: ['digital', 'analog'],
    theme: ['light', 'dark', 'system', 'auto'],
    palette: ['ocean', 'sage', 'rose'],
    bedsideColor: ['red', 'amber', 'white'],
    idleMode: ['dashboard', 'frame', 'bedside', 'clock', 'music'],
    photoFit: ['contain', 'cover'],
    newsCategory: ['general', 'technology', 'business', 'finance', 'science', 'sports'],
  })) {
    if (typeof s[key] === 'string' && choices.includes(s[key] as string))
      Object.assign(result, { [key]: s[key] });
  }
  for (const key of ['seconds', 'shuffle', 'portraitBlur', 'overlays', 'wakeLock'] as const)
    if (typeof s[key] === 'boolean') result[key] = s[key];
  result.lat = num(s.lat, defaults.lat, -90, 90);
  result.lon = num(s.lon, defaults.lon, -180, 180);
  result.nightStart = num(s.nightStart, 22, 0, 23);
  result.nightEnd = num(s.nightEnd, 7, 0, 23);
  result.dim = num(s.dim, 0, 0, 0.7);
  result.idle = num(s.idle, 5, 0, 120);
  result.slide = num(s.slide, 15, 5, 3600);
  result.newsRefresh = num(s.newsRefresh, 30, 15, 240);
  result.wallpaper = str(s.wallpaper).slice(0, 100);
  result.zones = Array.isArray(s.zones)
    ? s.zones.filter((z): z is string => typeof z === 'string' && validZone(z)).slice(0, 4)
    : [];
  result.tickers = Array.isArray(s.tickers)
    ? [
        ...new Set(
          s.tickers.filter(
            (t): t is string => typeof t === 'string' && /^[A-Z][A-Z0-9.\-]{0,9}$/.test(t),
          ),
        ),
      ].slice(0, 10)
    : defaults.tickers;
  if (Array.isArray(s.widgets)) {
    const seen = new Set<string>();
    const widgets: Widget[] = [];
    for (const w of s.widgets)
      if (obj(w) && widgetIds.includes(w.id as WidgetId) && !seen.has(w.id as string)) {
        seen.add(w.id as string);
        widgets.push({
          id: w.id as WidgetId,
          visible: w.visible !== false,
          size: ['small', 'medium', 'large'].includes(w.size as string)
            ? (w.size as Widget['size'])
            : 'small',
        });
      }
    result.widgets = [...widgets, ...defaults.widgets.filter((w) => !seen.has(w.id))];
  }
  return result;
}
export function validZone(zone: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format();
    return true;
  } catch {
    return false;
  }
}
export function parseState(value: unknown): State {
  if (!obj(value) || value.version !== 2) throw new Error('This is not a HomeHub v2 backup.');
  const rows = (key: string) =>
    Array.isArray(value[key]) ? (value[key] as unknown[]).filter(obj).slice(0, 5000) : [];
  const tasks: Task[] = rows('tasks')
    .filter((t) => typeof t.id === 'string' && typeof t.text === 'string')
    .map((t) => ({
      id: str(t.id),
      text: str(t.text),
      done: t.done === true,
      due: /^\d{4}-\d{2}-\d{2}$/.test(str(t.due)) ? str(t.due) : '',
      priority: ['low', 'medium', 'high'].includes(str(t.priority))
        ? (t.priority as Task['priority'])
        : 'none',
      list: str(t.list, 'Personal').slice(0, 80),
    }));
  const events = rows('events')
    .filter(
      (e) =>
        typeof e.id === 'string' &&
        typeof e.title === 'string' &&
        !Number.isNaN(Date.parse(str(e.start))) &&
        !Number.isNaN(Date.parse(str(e.end))),
    )
    .map((e) => ({
      id: str(e.id),
      title: str(e.title),
      start: str(e.start),
      end: str(e.end),
      notes: str(e.notes),
    }));
  const alarms = rows('alarms')
    .filter((a) => typeof a.id === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(str(a.time)))
    .map((a) => ({
      id: str(a.id),
      time: str(a.time),
      label: str(a.label),
      days: Array.isArray(a.days)
        ? a.days.filter((d): d is number => Number.isInteger(d) && Number(d) >= 0 && Number(d) <= 6)
        : [],
      requestedAt: num(a.requestedAt, Date.now(), 0, 9e15),
      enabled: a.enabled !== false,
    }));
  const timers = rows('timers')
    .filter((t) => typeof t.id === 'string')
    .slice(0, 12)
    .map((t) => ({
      id: str(t.id),
      label: str(t.label),
      duration: num(t.duration, 300000, 1000, 86400000),
      remaining: num(t.remaining, 300000, 0, 86400000),
      deadline: typeof t.deadline === 'number' ? num(t.deadline, 0, 0, 9e15) : null,
      finished: t.finished === true,
    }));
  const playlists = rows('playlists')
    .filter((p) => typeof p.id === 'string' && safeURL(str(p.url), true))
    .slice(0, 50)
    .map((p) => ({
      id: str(p.id),
      title: str(p.title),
      url: safeURL(str(p.url), true),
      artwork: safeURL(str(p.artwork)),
      color: ['ocean', 'sage', 'rose', 'amber'].includes(str(p.color)) ? str(p.color) : 'ocean',
    }));
  const sw = obj(value.stopwatch) ? value.stopwatch : {};
  return {
    version: 2,
    settings: parseSettings(value.settings),
    tasks,
    events,
    alarms,
    timers,
    playlists,
    stopwatch: {
      start: typeof sw.start === 'number' ? num(sw.start, 0, 0, 9e15) : null,
      elapsed: num(sw.elapsed, 0, 0, 9e15),
      laps: Array.isArray(sw.laps)
        ? sw.laps
            .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0)
            .slice(0, 500)
        : [],
    },
  };
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function timeText(date: Date, settings: Settings, zone?: string) {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    ...(settings.seconds ? { second: '2-digit' } : {}),
    hour12: settings.timeFormat === '12',
    ...(zone ? { timeZone: zone } : {}),
  });
}
export function durationText(ms: number, hundredths = false) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600),
    m = Math.floor((total % 3600) / 60),
    s = total % 60;
  return `${h ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${hundredths ? '.' + String(Math.floor((ms % 1000) / 10)).padStart(2, '0') : ''}`;
}
export function remainingTime(timer: Timer, now: number) {
  return timer.deadline !== null ? Math.max(0, timer.deadline - now) : timer.remaining;
}
export function nextAlarm(alarm: Alarm, now: Date) {
  if (!alarm.enabled) return null;
  const [h, m] = alarm.time.split(':').map(Number);
  if (!alarm.days.length) {
    const requested = new Date(alarm.requestedAt || now.getTime());
    const next = new Date(requested);
    next.setHours(h, m, 0, 0);
    if (next <= requested) next.setDate(next.getDate() + 1);
    return next > now ? next : null;
  }
  for (let i = 0; i < 8; i++) {
    const next = new Date(now);
    next.setDate(next.getDate() + i);
    next.setHours(h, m, 0, 0);
    if (next > now && (!alarm.days.length || alarm.days.includes(next.getDay()))) return next;
  }
  return null;
}
export function shortcutURL(name: string, time: string, label: string, days: number[]) {
  return (
    'shortcuts://run-shortcut?name=' +
    encodeURIComponent(name) +
    '&input=text&text=' +
    encodeURIComponent(JSON.stringify({ time, label, days }))
  );
}
