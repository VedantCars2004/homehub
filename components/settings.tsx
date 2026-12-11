'use client';
import { useRef, useState, type ReactNode } from 'react';
import {
  UserRound,
  Palette,
  CloudSun,
  Clock3,
  Images,
  LayoutGrid,
  Music2,
  Newspaper,
  HardDrive,
  Download,
  Upload,
  MapPin,
  Search,
  ArrowUp,
  ArrowDown,
  GripVertical,
  RotateCcw,
  Trash2,
  Plus,
  Sun,
  Moon,
  Monitor,
  Check,
  Smartphone,
} from 'lucide-react';
import {
  defaults,
  initialState,
  parseState,
  validZone,
  type Settings,
  type WidgetId,
} from '../lib/model';
import { clearPhotos } from '../lib/photos';
import { useHub } from '../lib/store';
import { useAppleSync } from '../lib/apple-sync-store';
import { AppleConnection } from './apple-connection';
import { IconButton, SectionHeading, Toggle } from './ui';
import { ShortcutHelp } from './clock';
const widgetNames: Record<WidgetId, string> = {
  clock: 'Clock & greeting',
  weather: 'Weather forecast',
  calendar: 'Monthly calendar',
  photos: 'Personal photos',
  tasks: 'Reminders',
  music: 'Amazon Music',
  timers: 'Timers & alarms',
  news: 'Latest headlines',
  stocks: 'Market watchlist',
};
export function WidgetEditor() {
  const { state, setting } = useHub();
  const drag = useRef<WidgetId | null>(null);
  const pointer = useRef<{ id: WidgetId; el: HTMLElement; x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState<WidgetId | null>(null);
  function move(id: WidgetId, direction: number) {
    const widgets = [...state.settings.widgets];
    const i = widgets.findIndex((w) => w.id === id),
      target = i + direction;
    if (target < 0 || target >= widgets.length) return;
    [widgets[i], widgets[target]] = [widgets[target], widgets[i]];
    setting('widgets', widgets);
  }
  function drop(id: WidgetId, target: WidgetId) {
    if (id === target) return;
    const widgets = [...state.settings.widgets];
    const from = widgets.findIndex((w) => w.id === id);
    const [item] = widgets.splice(from, 1);
    widgets.splice(
      widgets.findIndex((w) => w.id === target),
      0,
      item,
    );
    setting('widgets', widgets);
  }
  return (
    <>
      <p className="muted">
        Drag a handle to rearrange, or use the arrow buttons. Larger layouts flow onto additional
        dashboard pages.
      </p>
      <div className="widget-editor">
        {state.settings.widgets.map((w, i) => (
          <div
            key={w.id}
            data-widget={w.id}
            className={
              'widget-editor-row ' +
              (!w.visible ? 'disabled ' : '') +
              (dragging === w.id ? 'dragging' : '')
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (drag.current) drop(drag.current, w.id);
              drag.current = null;
              setDragging(null);
            }}
          >
            <button
              className="drag-handle"
              aria-label={'Drag ' + widgetNames[w.id]}
              draggable
              onDragStart={(e) => {
                drag.current = w.id;
                setDragging(w.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', w.id);
              }}
              onDragEnd={() => {
                drag.current = null;
                setDragging(null);
              }}
              onPointerDown={(e) => {
                if (e.pointerType !== 'touch') return;
                pointer.current = { id: w.id, el: e.currentTarget, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(w.id);
              }}
              onPointerUp={(e) => {
                const p = pointer.current;
                if (!p) return;
                const target = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.closest('[data-widget]')
                  ?.getAttribute('data-widget');
                if (target) drop(p.id, target as WidgetId);
                pointer.current = null;
                setDragging(null);
              }}
              onPointerCancel={() => {
                pointer.current = null;
                setDragging(null);
              }}
            >
              <GripVertical size={19} />
            </button>
            <div className={'widget-preview ' + w.id}>
              {w.id === 'clock' ? (
                '10:09'
              ) : w.id === 'weather' ? (
                '72°'
              ) : w.id === 'photos' ? (
                <Images size={20} />
              ) : w.id === 'tasks' ? (
                <Check size={20} />
              ) : w.id === 'music' ? (
                <Music2 size={20} />
              ) : (
                <LayoutGrid size={20} />
              )}
            </div>
            <span>{widgetNames[w.id]}</span>
            <select
              aria-label={widgetNames[w.id] + ' size'}
              value={w.size}
              onChange={(e) =>
                setting(
                  'widgets',
                  state.settings.widgets.map((x) =>
                    x.id === w.id
                      ? { ...x, size: e.target.value as 'small' | 'medium' | 'large' }
                      : x,
                  ),
                )
              }
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
            <IconButton
              label={'Move ' + widgetNames[w.id] + ' up'}
              disabled={i === 0}
              onClick={() => move(w.id, -1)}
            >
              <ArrowUp size={15} />
            </IconButton>
            <IconButton
              label={'Move ' + widgetNames[w.id] + ' down'}
              disabled={i === state.settings.widgets.length - 1}
              onClick={() => move(w.id, 1)}
            >
              <ArrowDown size={15} />
            </IconButton>
            <Toggle
              label={'Show ' + widgetNames[w.id]}
              checked={w.visible}
              onChange={(value) =>
                setting(
                  'widgets',
                  state.settings.widgets.map((x) => (x.id === w.id ? { ...x, visible: value } : x)),
                )
              }
            />
          </div>
        ))}
      </div>
      <button className="button subtle" onClick={() => setting('widgets', defaults.widgets)}>
        <RotateCcw size={16} />
        Reset default layout
      </button>
    </>
  );
}
function Group({
  icon,
  title,
  children,
  id,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="surface settings-group" id={id}>
      <h2>
        <span>{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
function Row({ label, detail, children }: { label: string; detail?: string; children: ReactNode }) {
  return (
    <div className="setting-row">
      <div>
        <span>{label}</span>
        {detail && <small>{detail}</small>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}
function Select<K extends keyof Settings>({
  name,
  options,
}: {
  name: K;
  options: [string, string][];
}) {
  const { state, setting } = useHub();
  return (
    <select
      aria-label={name}
      value={String(state.settings[name])}
      onChange={(e) => setting(name, e.target.value as Settings[K])}
    >
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
export function SettingsPage({
  navigate,
}: {
  navigate: (page: 'Photos' | 'Music' | 'Markets') => void;
}) {
  const apple = useAppleSync();
  const { state, setting, setState, photos, reloadPhotos, notify, wakeStatus, restoreState } =
    useHub();
  const [city, setCity] = useState(''),
    [searching, setSearching] = useState(false),
    [results, setResults] = useState<
      { name: string; region: string; country: string; lat: number; lon: number }[]
    >([]),
    [zone, setZone] = useState(''),
    [dataConfirm, setDataConfirm] = useState(''),
    [deleting, setDeleting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const s = state.settings;
  async function find() {
    if (city.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch('/api/geocode?q=' + encodeURIComponent(city.trim()));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults(data.results);
      if (!data.results.length) notify('No cities found. Try another name.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'City search is unavailable.');
    } finally {
      setSearching(false);
    }
  }
  function geolocate() {
    if (!navigator.geolocation) {
      notify('Geolocation is unavailable. Search for your city instead.');
      return;
    }
    setSearching(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState((st) => ({
          ...st,
          settings: {
            ...st.settings,
            lat: Number(pos.coords.latitude.toFixed(4)),
            lon: Number(pos.coords.longitude.toFixed(4)),
            city: 'Current location',
          },
        }));
        setSearching(false);
        notify('Using your current coordinates.');
      },
      () => {
        notify('Location was not shared. You can search for a city instead.');
        setSearching(false);
      },
      { timeout: 12000, maximumAge: 300000 },
    );
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'homehub-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Backup exported. Photos are not included; keep your originals.');
  }
  async function importData(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Backup is too large (10 MB maximum).');
      const next = parseState(JSON.parse(await file.text()));
      if (
        !confirm(
          'Replace settings, reminders, events, playlists, timers and alarm records with this backup? Photos stay in your library.',
        )
      )
        return;
      restoreState(next);
      notify('HomeHub backup restored.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Invalid backup file.');
    } finally {
      if (input.current) input.current.value = '';
    }
  }
  async function clearData() {
    if (dataConfirm !== 'DELETE' || deleting) return;
    setDeleting(true);
    try {
      await clearPhotos();
      Object.keys(localStorage)
        .filter((k) => k.startsWith('homehub-') || k.startsWith('hub-'))
        .forEach((k) => localStorage.removeItem(k));
      await apple.disconnect();
      restoreState(initialState);
      await reloadPhotos();
      setDataConfirm('');
      notify('Local HomeHub data cleared.');
    } catch {
      notify('Could not clear all local data. Check browser storage settings.');
    } finally {
      setDeleting(false);
    }
  }
  return (
    <div className="page-content settings-page">
      <SectionHeading eyebrow="Make HomeHub feel like you" title="A place of your own">
        <span className="version-pill">HOMEHUB 2.1</span>
      </SectionHeading>
      <div className="settings-layout">
        <aside className="settings-nav">
          {[
            ['you', 'You & your day'],
            ['appearance', 'Appearance'],
            ['display', 'Display & photos'],
            ['widgets', 'Your widgets'],
            ['connections', 'Connections'],
            ['storage', 'Data & installation'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() =>
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            >
              {label}
            </button>
          ))}
        </aside>
        <div className="settings-sections">
          <Group id="you" icon={<UserRound size={19} />} title="You & your day">
            <Row label="Your name" detail="A familiar hello, every day.">
              <input
                aria-label="Your name"
                value={s.name}
                maxLength={80}
                onChange={(e) => setting('name', e.target.value)}
              />
            </Row>
            <Row label="Time format">
              <Select
                name="timeFormat"
                options={[
                  ['12', '12-hour'],
                  ['24', '24-hour'],
                ]}
              />
            </Row>
            <Row label="Show seconds">
              <Toggle
                label="Show seconds"
                checked={s.seconds}
                onChange={(v) => setting('seconds', v)}
              />
            </Row>
            <Row label="Clock style">
              <Select
                name="clockStyle"
                options={[
                  ['digital', 'Digital'],
                  ['analog', 'Analog'],
                ]}
              />
            </Row>
            <Row label="World clocks" detail="Up to four secondary time zones.">
              <div className="inline-controls">
                <input
                  aria-label="Time zone"
                  placeholder="Europe/London"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                />
                <IconButton
                  label="Add time zone"
                  onClick={() => {
                    if (validZone(zone) && !s.zones.includes(zone) && s.zones.length < 4) {
                      setting('zones', [...s.zones, zone]);
                      setZone('');
                    } else
                      notify('Enter a valid IANA time zone, such as Europe/London (four maximum).');
                  }}
                >
                  <Plus size={17} />
                </IconButton>
              </div>
            </Row>
            {s.zones.length > 0 && (
              <div className="ticker-tags">
                {s.zones.map((z) => (
                  <button
                    key={z}
                    onClick={() =>
                      setting(
                        'zones',
                        s.zones.filter((x) => x !== z),
                      )
                    }
                    aria-label={'Remove time zone ' + z}
                  >
                    {z} ×
                  </button>
                ))}
              </div>
            )}
          </Group>
          <Group icon={<CloudSun size={19} />} title="A look outside">
            <Row
              label="Weather location"
              detail={`${s.city} · ${s.lat.toFixed(2)}, ${s.lon.toFixed(2)}`}
            >
              <button className="button subtle" disabled={searching} onClick={geolocate}>
                <MapPin size={16} />
                Use my location
              </button>
            </Row>
            <form
              className="city-search"
              onSubmit={(e) => {
                e.preventDefault();
                void find();
              }}
            >
              <Search size={17} />
              <input
                aria-label="Search weather city"
                placeholder="Search city or town"
                value={city}
                minLength={2}
                maxLength={100}
                onChange={(e) => setCity(e.target.value)}
              />
              <button className="button primary" disabled={searching || city.trim().length < 2}>
                {searching ? 'Searching…' : 'Search'}
              </button>
            </form>
            {results.length > 0 && (
              <div className="city-results">
                {results.map((r) => (
                  <button
                    key={r.lat + ',' + r.lon}
                    onClick={() => {
                      setState((st) => ({
                        ...st,
                        settings: { ...st.settings, city: r.name, lat: r.lat, lon: r.lon },
                      }));
                      setResults([]);
                      setCity('');
                      notify('Weather location updated.');
                    }}
                  >
                    <MapPin size={16} />
                    <span>
                      {r.name}
                      <small>
                        {r.region}, {r.country}
                      </small>
                    </span>
                    <Plus size={17} />
                  </button>
                ))}
              </div>
            )}
            <Row label="Temperature">
              <Select
                name="units"
                options={[
                  ['fahrenheit', 'Fahrenheit · °F'],
                  ['celsius', 'Celsius · °C'],
                ]}
              />
            </Row>
            <p className="fine-print">
              Geolocation is requested only when you tap “Use my location”. Weather coordinates are
              sent to Open-Meteo.
            </p>
          </Group>
          <Group id="appearance" icon={<Palette size={19} />} title="A change of atmosphere">
            <div className="appearance-choices">
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                  { id: 'auto', label: 'Scheduled', icon: Clock3 },
                ] as const
              ).map((a) => (
                <button
                  key={a.id}
                  className={s.theme === a.id ? 'selected' : ''}
                  onClick={() => setting('theme', a.id)}
                >
                  <span className={'theme-preview ' + a.id}>
                    <a.icon size={24} />
                  </span>
                  <span>{a.label}</span>
                  {s.theme === a.id && <Check size={14} />}
                </button>
              ))}
            </div>
            <Row label="Accent color">
              <div className="swatches">
                {(['ocean', 'sage', 'rose'] as const).map((p) => (
                  <button
                    key={p}
                    className={p + (s.palette === p ? ' selected' : '')}
                    aria-label={p + ' accent'}
                    aria-pressed={s.palette === p}
                    onClick={() => setting('palette', p)}
                  >
                    {s.palette === p && <Check size={15} />}
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Night schedule" detail="Used by Scheduled appearance.">
              <div className="inline-controls">
                <input
                  aria-label="Night starts at hour"
                  type="number"
                  min="0"
                  max="23"
                  value={s.nightStart}
                  onChange={(e) =>
                    setting('nightStart', Math.min(23, Math.max(0, Number(e.target.value))))
                  }
                />
                <span>to</span>
                <input
                  aria-label="Night ends at hour"
                  type="number"
                  min="0"
                  max="23"
                  value={s.nightEnd}
                  onChange={(e) =>
                    setting('nightEnd', Math.min(23, Math.max(0, Number(e.target.value))))
                  }
                />
              </div>
            </Row>
            <Row label="Bedside clock color">
              <Select
                name="bedsideColor"
                options={[
                  ['red', 'Soft red'],
                  ['amber', 'Warm amber'],
                  ['white', 'White'],
                ]}
              />
            </Row>
            <Row
              label="Visual dimming"
              detail="Darkens the app visually; device brightness stays the same."
            >
              <input
                aria-label="Visual dimming"
                type="range"
                min="0"
                max="0.7"
                step="0.05"
                value={s.dim}
                onChange={(e) => setting('dim', Number(e.target.value))}
              />
            </Row>
          </Group>
          <Group id="display" icon={<Images size={19} />} title="Your display, at ease">
            <Row label="When you step away">
              <Select
                name="idleMode"
                options={[
                  ['frame', 'Photo frame'],
                  ['bedside', 'Bedside clock'],
                  ['clock', 'Large clock'],
                  ['music', 'Music launcher'],
                  ['dashboard', 'Stay on dashboard'],
                ]}
              />
            </Row>
            <Row
              label="Idle timeout"
              detail="Minutes · 0 disables. Pauses while editing or importing."
            >
              <input
                aria-label="Idle timeout minutes"
                type="number"
                min="0"
                max="120"
                value={s.idle}
                onChange={(e) =>
                  setting('idle', Math.min(120, Math.max(0, Number(e.target.value))))
                }
              />
            </Row>
            <Row label="Keep display awake" detail={wakeStatus}>
              <Toggle
                label="Keep display awake"
                checked={s.wakeLock}
                onChange={(v) => setting('wakeLock', v)}
              />
            </Row>
            <Row label="Slideshow interval" detail="Seconds between your moments.">
              <input
                aria-label="Slideshow interval seconds"
                type="number"
                min="5"
                max="3600"
                value={s.slide}
                onChange={(e) =>
                  setting('slide', Math.min(3600, Math.max(5, Number(e.target.value))))
                }
              />
            </Row>
            <Row label="Shuffle photos">
              <Toggle
                label="Shuffle photos"
                checked={s.shuffle}
                onChange={(v) => setting('shuffle', v)}
              />
            </Row>
            <Row label="Photo fit">
              <Select
                name="photoFit"
                options={[
                  ['contain', 'Show whole photo'],
                  ['cover', 'Fill the frame'],
                ]}
              />
            </Row>
            <Row label="Blur background behind portraits">
              <Toggle
                label="Blur portrait backgrounds"
                checked={s.portraitBlur}
                onChange={(v) => setting('portraitBlur', v)}
              />
            </Row>
            <Row label="Photo frame clock, date & weather">
              <Toggle
                label="Photo frame overlays"
                checked={s.overlays}
                onChange={(v) => setting('overlays', v)}
              />
            </Row>
            <Row label="Dashboard wallpaper">
              <select
                aria-label="Dashboard wallpaper"
                value={s.wallpaper}
                onChange={(e) => setting('wallpaper', e.target.value)}
              >
                <option value="">Time-of-day atmosphere</option>
                {photos.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    {p.name || 'Photo ' + (i + 1)}
                  </option>
                ))}
              </select>
            </Row>
            <button className="button subtle" onClick={() => navigate('Photos')}>
              Manage photo library <Images size={16} />
            </button>
          </Group>
          <Group id="widgets" icon={<LayoutGrid size={19} />} title="Just what you need">
            <WidgetEditor />
          </Group>
          <Group id="connections" icon={<Music2 size={19} />} title="Music & native alarms">
            <Row
              label="Amazon Music playlists"
              detail={`${state.playlists.length} favorites · opens Amazon Music`}
            >
              <button className="button subtle" onClick={() => navigate('Music')}>
                Manage shortcuts
              </button>
            </Row>
            <Row label="Apple Shortcut name">
              <input
                aria-label="Apple Shortcut name"
                value={s.shortcut}
                maxLength={100}
                onChange={(e) => setting('shortcut', e.target.value)}
              />
            </Row>
            <ShortcutHelp />
          </Group>
          <AppleConnection />
          <Group icon={<Newspaper size={19} />} title="News & your watchlist">
            <Row label="News category">
              <Select
                name="newsCategory"
                options={['general', 'technology', 'business', 'finance', 'science', 'sports'].map(
                  (c) => [c, c[0].toUpperCase() + c.slice(1)],
                )}
              />
            </Row>
            <Row
              label="Refresh headlines"
              detail="Minutes · minimum 15 to respect publisher feeds."
            >
              <input
                aria-label="News refresh minutes"
                type="number"
                min="15"
                max="240"
                value={s.newsRefresh}
                onChange={(e) =>
                  setting('newsRefresh', Math.min(240, Math.max(15, Number(e.target.value))))
                }
              />
            </Row>
            <Row label="Stock watchlist" detail={s.tickers.join(', ')}>
              <button className="button subtle" onClick={() => navigate('Markets')}>
                Manage tickers
              </button>
            </Row>
            <p className="fine-print">
              Stock prices require a server-side <code>ALPHA_VANTAGE_API_KEY</code>. Free quotes are
              end-of-day; no private keys are entered here.
            </p>
          </Group>
          <Group id="storage" icon={<HardDrive size={19} />} title="Yours, on this device">
            <p className="muted">
              Photos, settings, events and reminders stay in your browser. No account or database is
              required. A JSON backup includes your settings and local records, but not photo files.
            </p>
            <div className="data-actions">
              <button className="button subtle" onClick={exportData}>
                <Download size={16} />
                Export backup
              </button>
              <button className="button subtle" onClick={() => input.current?.click()}>
                <Upload size={16} />
                Import backup
              </button>
              <input
                ref={input}
                hidden
                type="file"
                accept="application/json,.json"
                aria-label="Import HomeHub backup"
                onChange={(e) => void importData(e.target.files?.[0])}
              />
            </div>
            <Row label="Reset preferences" detail="Keeps photos, reminders and local records.">
              <button
                className="button subtle"
                onClick={() => {
                  if (confirm('Reset all display and widget preferences to their defaults?')) {
                    setting('name', defaults.name);
                    setState((st) => ({ ...st, settings: defaults }));
                    notify('Preferences reset.');
                  }
                }}
              >
                <RotateCcw size={16} />
                Reset settings
              </button>
            </Row>
            <details className="danger-zone">
              <summary>Clear all local HomeHub data</summary>
              <p>
                This permanently removes photos, tasks, calendar events, timers, alarm request
                records, playlists and settings. It does not remove native Apple Clock alarms.
              </p>
              <label>
                Type DELETE to confirm
                <input
                  aria-label="Type DELETE to clear local data"
                  value={dataConfirm}
                  onChange={(e) => setDataConfirm(e.target.value)}
                />
              </label>
              <button
                className="button danger"
                disabled={dataConfirm !== 'DELETE' || deleting}
                onClick={() => void clearData()}
              >
                <Trash2 size={16} />
                {deleting ? 'Clearing local data…' : 'Delete all local data'}
              </button>
            </details>
          </Group>
          <Group icon={<Smartphone size={19} />} title="Give HomeHub a place to stay">
            <ol className="install-steps">
              <li>Open your HTTPS HomeHub deployment in Safari on your iPad.</li>
              <li>
                Tap Share, then <strong>Add to Home Screen</strong>. Open the new HomeHub icon.
              </li>
              <li>
                Place the iPad on a charging stand in landscape. Enable Keep Display Awake above; if
                needed adjust Auto-Lock in iPad Settings.
              </li>
              <li>
                Visit each page while online to make it available offline. Weather, news and markets
                show their last saved data without a connection.
              </li>
            </ol>
            <p className="fine-print">
              HomeHub 2.1.0 · Local-first, made for your everyday.
              <br />
              iPadOS may suspend the app, release wake lock, or remove browser data under storage
              pressure. Keep original photos and regular JSON backups.
            </p>
          </Group>
        </div>
      </div>
    </div>
  );
}
