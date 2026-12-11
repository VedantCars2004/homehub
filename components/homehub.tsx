'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Home,
  Images,
  Music2,
  ListTodo,
  Clock3,
  Settings2,
  Sun,
  Moon,
  LayoutGrid,
  Check,
  WifiOff,
  Bell,
  Maximize2,
  AlarmClock,
} from 'lucide-react';
import { HubProvider, useHub } from '../lib/store';
import { AppleSyncProvider } from '../lib/apple-sync-store';
import { weatherKind } from '../lib/weather';
import { nextAlarm, type DisplayMode, type Page, type Widget } from '../lib/model';
import { ClockFace, ClockPage, TimerWidget } from './clock';
import { Calendar } from './calendar';
import { Tasks } from './tasks';
import { Frame, PhotosPage, PhotoWidget } from './photos';
import { Music } from './music';
import { News, Stocks, useWeather, Weather } from './live';
import { SettingsPage, WidgetEditor } from './settings';
import { IconButton, Modal, WeatherIcon } from './ui';
const nav = [
  { name: 'Home', icon: Home },
  { name: 'Photos', icon: Images },
  { name: 'Music', icon: Music2 },
  { name: 'Tasks', icon: ListTodo },
  { name: 'Clock', icon: Clock3 },
  { name: 'Settings', icon: Settings2 },
] as const;
type Placement = { widget: Widget; x: number; y: number; w: number; h: number };
export function paginate(widgets: Widget[]) {
  const pages: Placement[][] = [[]];
  let grid = Array.from({ length: 3 }, () => Array<boolean>(4).fill(false));
  for (const widget of widgets.filter((w) => w.visible)) {
    let w = widget.size === 'small' ? 1 : 2,
      h = widget.size === 'large' ? 2 : 1;
    if (widget.id === 'weather' && widget.size === 'medium') {
      w = 1;
      h = 2;
    }
    if (widget.id === 'photos' && widget.size === 'medium') {
      w = 2;
      h = 1;
    }
    let spot: { x: number; y: number } | null = null;
    function find() {
      for (let y = 0; y <= 3 - h; y++)
        for (let x = 0; x <= 4 - w; x++)
          if (
            Array.from({ length: h }, (_, dy) =>
              Array.from({ length: w }, (_, dx) => !grid[y + dy][x + dx]).every(Boolean),
            ).every(Boolean)
          )
            return { x, y };
      return null;
    }
    spot = find();
    if (!spot) {
      grid = Array.from({ length: 3 }, () => Array<boolean>(4).fill(false));
      pages.push([]);
      spot = find();
    }
    if (!spot) continue;
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) grid[spot.y + dy][spot.x + dx] = true;
    pages[pages.length - 1].push({ widget, x: spot.x, y: spot.y, w, h });
  }
  return pages;
}
export default function HomeHub() {
  return (
    <HubProvider>
      <AppleSyncProvider>
        <App />
      </AppleSyncProvider>
    </HubProvider>
  );
}
function App() {
  const { state, setState, setting, now, ready, photos, busy, message, notify, storageError } =
    useHub();
  const [page, setPage] = useState<Page>('Home'),
    [mode, setMode] = useState<DisplayMode>('dashboard'),
    [edit, setEdit] = useState(false),
    [dashboardPage, setDashboardPage] = useState(0),
    [online, setOnline] = useState(true),
    [systemDark, setSystemDark] = useState(false);
  const [framePhoto, setFramePhoto] = useState<string>();
  const [calendarDate, setCalendarDate] = useState('');
  const last = useRef(0);
  const weather = useWeather();
  const s = state.settings;
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const media = matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(media.matches);
    const change = () => setSystemDark(media.matches);
    media.addEventListener('change', change);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      media.removeEventListener('change', change);
    };
  }, []);
  useEffect(() => {
    function hash() {
      const value = decodeURIComponent(location.hash.slice(1));
      if (
        [
          'Home',
          'Photos',
          'Music',
          'Tasks',
          'Clock',
          'Settings',
          'Calendar',
          'Weather',
          'News',
          'Markets',
        ].includes(value)
      )
        setPage(value as Page);
    }
    hash();
    window.addEventListener('hashchange', hash);
    return () => window.removeEventListener('hashchange', hash);
  }, []);
  useEffect(() => {
    function activity() {
      last.current = Date.now();
    }
    last.current = Date.now();
    for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'])
      window.addEventListener(event, activity, { passive: true });
    return () => {
      for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'])
        window.removeEventListener(event, activity);
    };
  }, []);
  useEffect(() => {
    if (
      !ready ||
      mode !== 'dashboard' ||
      page !== 'Home' ||
      edit ||
      busy ||
      !s.idle ||
      s.idleMode === 'dashboard'
    )
      return;
    const focused = document.activeElement;
    if (
      focused?.matches('input,textarea,select,[contenteditable="true"]') ||
      document.querySelector('dialog[open]')
    )
      return;
    if (Date.now() - last.current > s.idle * 60000) setMode(s.idleMode);
  }, [now, ready, page, mode, edit, busy, s.idle, s.idleMode]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && mode !== 'dashboard') exitMode();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [mode]);
  const dark =
    s.theme === 'dark' ||
    (s.theme === 'system' && systemDark) ||
    (s.theme === 'auto' &&
      (s.nightStart > s.nightEnd
        ? now.getHours() >= s.nightStart || now.getHours() < s.nightEnd
        : now.getHours() >= s.nightStart && now.getHours() < s.nightEnd));
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);
  function navigate(next: Page) {
    last.current = Date.now();
    setMode('dashboard');
    setPage(next);
    history.replaceState(null, '', '#' + next);
  }
  function exitMode() {
    last.current = Date.now();
    setMode('dashboard');
    setPage('Home');
    history.replaceState(null, '', '#Home');
  }
  const greeting =
    now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const wallpaper = photos.find((p) => p.id === s.wallpaper);
  const pages = paginate(s.widgets);
  const currentPage = Math.min(dashboardPage, pages.length - 1);
  const date = ready
    ? now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    : 'Welcome home';
  function widgetBody(w: Widget) {
    switch (w.id) {
      case 'clock':
        return (
          <>
            <div className="widget-top">
              <span className="widget-label">
                <Clock3 size={16} />
                {ready ? now.toLocaleDateString('en-US', { weekday: 'long' }) : 'Your day'}
              </span>
              <IconButton label="Full-screen clock" onClick={() => setMode('clock')}>
                <Maximize2 size={15} />
              </IconButton>
            </div>
            <button
              className="clock-expand"
              aria-label="Open clock and timers"
              onClick={() => navigate('Clock')}
            >
              <ClockFace />
            </button>
            <div className="clock-date">
              {ready
                ? now.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'A little space for your everyday.'}
              <span className="clock-location">{s.city}</span>
            </div>
            {s.zones.slice(0, 2).map((z) => (
              <div className="clock-zone" key={z}>
                {z.split('/').pop()?.replaceAll('_', ' ')}{' '}
                <b>
                  {now.toLocaleTimeString('en-US', {
                    timeZone: z,
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: s.timeFormat === '12',
                  })}
                </b>
              </div>
            ))}
          </>
        );
      case 'weather':
        return <Weather compact resource={weather} onExpand={() => navigate('Weather')} />;
      case 'calendar':
        return (
          <Calendar
            compact
            onExpand={(date) => {
              setCalendarDate(date || '');
              navigate('Calendar');
            }}
          />
        );
      case 'photos':
        return (
          <PhotoWidget onExpand={() => setMode('frame')} onImport={() => navigate('Photos')} />
        );
      case 'tasks':
        return <Tasks compact onExpand={() => navigate('Tasks')} />;
      case 'music':
        return <Music compact onExpand={() => navigate('Music')} />;
      case 'timers':
        return <TimerWidget onExpand={() => navigate('Clock')} />;
      case 'news':
        return <News compact onExpand={() => navigate('News')} />;
      case 'stocks':
        return <Stocks compact onExpand={() => navigate('Markets')} />;
    }
  }
  // A device-local clock/calendar must not render during SSR: the hosting server
  // and iPad can have different time zones, even for a fixed initial timestamp.
  if (!ready)
    return (
      <main className="app loading-screen" aria-busy="true">
        <div className="loading-brand">
          <span className="brand-mark">
            <Home size={23} />
          </span>
          <h1>HomeHub</h1>
        </div>
        <p>Make yourself at home.</p>
      </main>
    );
  return (
    <main
      className={
        'app theme-' +
        (dark ? 'dark' : 'light') +
        ' palette-' +
        s.palette +
        ' atmosphere-' +
        (now.getHours() < 10 ? 'morning' : now.getHours() < 17 ? 'day' : 'evening') +
        ' mode-' +
        mode +
        (wallpaper ? ' has-wallpaper' : '')
      }
      style={
        wallpaper
          ? {
              backgroundImage: `linear-gradient(${dark ? '#101923b0,#101923c0' : '#e8f0f3b0,#e8f0f3c0'}),url("${wallpaper.url}")`,
            }
          : undefined
      }
    >
      {mode === 'frame' ? (
        <>
          <Frame onExit={exitMode} initialId={framePhoto} />
          {s.overlays && weather.data && (
            <div className="frame-weather">
              <WeatherIcon code={weather.data.current.weather_code} />
              <span>
                {Math.round(weather.data.current.temperature_2m)}° · {s.city}
                {weather.cached ? ' · Saved' : ''}
              </span>
            </div>
          )}
        </>
      ) : mode === 'bedside' || mode === 'clock' ? (
        <div
          className={
            'standby ' + (mode === 'bedside' ? 'bedside color-' + s.bedsideColor : 'full-clock')
          }
          role="button"
          tabIndex={0}
          aria-label="Return to dashboard"
          onClick={exitMode}
          onKeyDown={(e) => {
            if (e.key === 'Enter') exitMode();
          }}
        >
          <div className="standby-date">{date}</div>
          <ClockFace large />
          {(() => {
            const next = state.alarms
              .map((a) => ({ a, date: nextAlarm(a, now) }))
              .filter((x) => x.date)
              .sort((a, b) => a.date!.getTime() - b.date!.getTime())[0];
            return next ? (
              <div className="standby-alarm">
                <AlarmClock size={19} />
                {next.a.time} · {next.a.label}
                <small>Local request record</small>
              </div>
            ) : null;
          })()}
          {s.overlays && weather.data && (
            <p>
              {Math.round(weather.data.current.temperature_2m)}° · {s.city}
              {weather.cached ? ' · Saved' : ''}
            </p>
          )}
          <span className="tap-to-return">Tap anywhere to return home</span>
        </div>
      ) : mode === 'music' ? (
        <div className="music-mode">
          <button className="button subtle mode-back" onClick={exitMode}>
            <Home size={17} />
            Back home
          </button>
          <Music onImmersive={exitMode} />
        </div>
      ) : (
        <>
          <header className="app-header">
            <button className="brand" onClick={() => navigate('Home')} aria-label="HomeHub home">
              <span className="brand-mark">
                <Home size={21} strokeWidth={2} />
              </span>
              HomeHub<span className="brand-caption">A LITTLE MORE AT HOME</span>
            </button>
            <div className="header-right">
              {!online ? (
                <span className="connection offline">
                  <WifiOff size={14} />
                  Offline · saved data
                </span>
              ) : (
                <span className="connection">
                  <i />
                  Your personal space
                </span>
              )}
              <span className="header-date">{date}</span>
              <IconButton
                label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                onClick={() => setting('theme', dark ? 'light' : 'dark')}
              >
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </IconButton>
              <button
                className="avatar"
                aria-label="Open your settings"
                onClick={() => navigate('Settings')}
              >
                {s.name[0]?.toUpperCase() || 'H'}
              </button>
            </div>
          </header>
          <div className={'app-content ' + (page === 'Home' ? 'home-content' : '')}>
            {page === 'Home' ? (
              <>
                <div className="home-heading">
                  <div>
                    <div className="eyebrow">YOUR DAY, AT A GLANCE</div>
                    <h1>
                      {greeting}
                      {s.name ? ', ' + s.name : ''}
                      <span>.</span>
                    </h1>
                    <p>A little space for everything you love.</p>
                  </div>
                  <div className="home-actions">
                    <button
                      className="button subtle"
                      onClick={() => {
                        setEdit(true);
                      }}
                    >
                      <LayoutGrid size={16} />
                      Edit widgets
                    </button>
                  </div>
                </div>
                <div className="dashboard" aria-label={'Dashboard page ' + (currentPage + 1)}>
                  {pages[currentPage]?.map(({ widget: w, x, y, w: width, h }) => (
                    <section
                      className={
                        'widget widget-' +
                        w.id +
                        ' size-' +
                        w.size +
                        ' span-h-' +
                        h +
                        (w.id === 'weather' && weather.data
                          ? ' weather-state-' +
                            weatherKind(weather.data.current.weather_code) +
                            (weather.data.current.is_day ? ' day' : ' night')
                          : '')
                      }
                      key={w.id}
                      style={{
                        gridColumn: `${x + 1} / span ${width}`,
                        gridRow: `${y + 1} / span ${h}`,
                      }}
                    >
                      {widgetBody(w)}
                    </section>
                  ))}
                  {!s.widgets.some((w) => w.visible) && (
                    <div className="no-widgets">
                      <LayoutGrid size={28} />
                      <h2>A blank canvas.</h2>
                      <button className="button primary" onClick={() => setEdit(true)}>
                        Choose your widgets
                      </button>
                    </div>
                  )}
                </div>
                <div className="dashboard-bottom">
                  <span>At home. At your pace.</span>
                  <div className="page-dots" role="group" aria-label="Dashboard pages">
                    {pages.map((_, i) => (
                      <button
                        key={i}
                        aria-label={'Dashboard page ' + (i + 1)}
                        aria-current={i === currentPage ? 'page' : undefined}
                        className={i === currentPage ? 'active' : ''}
                        onClick={() => setDashboardPage(i)}
                      />
                    ))}
                  </div>
                  <div className="dashboard-links">
                    <button onClick={() => navigate('News')}>News</button>
                    <span>·</span>
                    <button onClick={() => navigate('Markets')}>Markets</button>
                  </div>
                </div>
              </>
            ) : page === 'Photos' ? (
              <PhotosPage
                onFrame={(id) => {
                  setFramePhoto(id);
                  setMode('frame');
                }}
              />
            ) : page === 'Music' ? (
              <Music onImmersive={() => setMode('music')} />
            ) : page === 'Tasks' ? (
              <Tasks />
            ) : page === 'Clock' ? (
              <ClockPage onMode={setMode} />
            ) : page === 'Calendar' ? (
              <Calendar initialDate={calendarDate} />
            ) : page === 'Weather' ? (
              <Weather resource={weather} />
            ) : page === 'News' ? (
              <News />
            ) : page === 'Markets' ? (
              <Stocks />
            ) : (
              <SettingsPage navigate={navigate} />
            )}
          </div>
          <nav className="dock" aria-label="Main navigation">
            {nav.map((item) => (
              <button
                key={item.name}
                className={page === item.name ? 'active' : ''}
                aria-current={page === item.name ? 'page' : undefined}
                onClick={() => navigate(item.name)}
              >
                <item.icon size={21} strokeWidth={page === item.name ? 2 : 1.6} />
                <span>{item.name}</span>
                {page === item.name && <i />}
              </button>
            ))}
          </nav>
        </>
      )}
      {edit && (
        <Modal
          title="Make room for your day"
          onClose={() => {
            setEdit(false);
            setDashboardPage(0);
          }}
        >
          <WidgetEditor />
          <button
            className="button primary save-layout"
            onClick={() => {
              setEdit(false);
              setDashboardPage(0);
              notify('Your dashboard is ready.');
            }}
          >
            <Check size={17} />
            Done
          </button>
        </Modal>
      )}
      {state.timers.some((t) => t.finished) && (
        <div className="timer-banner" role="alert">
          <Bell size={18} />
          <span>
            {state.timers
              .filter((t) => t.finished)
              .map((t) => t.label)
              .join(', ')}{' '}
            — time’s up
          </span>
          <button
            onClick={() =>
              setState((st) => ({
                ...st,
                timers: st.timers.map((t) =>
                  t.finished ? { ...t, finished: false, remaining: t.duration } : t,
                ),
              }))
            }
          >
            Dismiss
          </button>
        </div>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {storageError && (
        <div className="storage-warning" role="alert">
          Local data could not be saved. Export a backup in Settings.
        </div>
      )}
      {s.dim > 0 && <div className="dim-overlay" style={{ opacity: s.dim }} aria-hidden="true" />}
    </main>
  );
}
