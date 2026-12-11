'use client';
import { useState } from 'react';
import {
  AlarmClock,
  Timer as TimerIcon,
  Plus,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  Flag,
  ArrowUpRight,
  Moon,
  Maximize2,
} from 'lucide-react';
import { useHub } from '../lib/store';
import {
  durationText,
  nextAlarm,
  remainingTime,
  shortcutURL,
  timeText,
  type Alarm,
  type Timer,
} from '../lib/model';
import { AddButton, Empty, IconButton, Modal, SectionHeading } from './ui';
export function ClockFace({ large = false }: { large?: boolean }) {
  const { state, now, ready } = useHub();
  const s = state.settings;
  const text = ready ? timeText(now, s) : '—:—';
  const [main, period] = text.split(' ');
  return (
    <div className={'clock-face ' + (large ? 'large' : '')}>
      {s.clockStyle === 'analog' ? (
        <div className="analog-clock" role="img" aria-label={text}>
          {Array.from({ length: 12 }, (_, i) => (
            <span
              className="hour-mark"
              key={i}
              style={{ transform: `rotate(${i * 30}deg) translateY(-44%)` }}
            />
          ))}
          <i
            className="hand hour"
            style={{ transform: `rotate(${now.getHours() * 30 + now.getMinutes() * 0.5}deg)` }}
          />
          <i
            className="hand minute"
            style={{ transform: `rotate(${now.getMinutes() * 6 + now.getSeconds() * 0.1}deg)` }}
          />
          {s.seconds && (
            <i
              className="hand second"
              style={{ transform: `rotate(${now.getSeconds() * 6}deg)` }}
            />
          )}
          <i className="clock-pin" />
        </div>
      ) : (
        <div className={'clock-digits ' + (s.seconds ? 'with-seconds' : '')}>
          {main}
          <small>{period}</small>
        </div>
      )}
    </div>
  );
}
export function TimerWidget({ onExpand }: { onExpand: () => void }) {
  const { state, now } = useHub();
  const running =
    state.timers.find((t) => t.deadline !== null) ||
    state.timers.find((t) => t.finished) ||
    state.timers[0];
  const next = state.alarms
    .map((a) => ({ a, date: nextAlarm(a, now) }))
    .filter((x) => x.date)
    .sort((a, b) => a.date!.getTime() - b.date!.getTime())[0];
  return (
    <>
      <div className="widget-top">
        <span className="widget-label">
          <AlarmClock size={16} />A moment of time
        </span>
        <IconButton label="Open clock" onClick={onExpand}>
          <ArrowUpRight size={16} />
        </IconButton>
      </div>
      <button className="timer-summary" onClick={onExpand}>
        {running ? (
          <>
            <span className={'timer-ring ' + (running.finished ? 'finished' : '')}>
              <TimerIcon size={23} />
            </span>
            <div>
              <strong>
                {running.finished
                  ? 'Time’s up'
                  : durationText(remainingTime(running, now.getTime()))}
              </strong>
              <small>
                {running.label || 'Timer'}
                {running.deadline === null && !running.finished ? ' · Paused' : ''}
              </small>
            </div>
          </>
        ) : (
          <>
            <span className="timer-ring">
              <TimerIcon size={23} />
            </span>
            <div>
              <strong>Take your time.</strong>
              <small>Start a timer or set an alarm</small>
            </div>
          </>
        )}
      </button>
      {next && (
        <div className="alarm-summary">
          <AlarmClock size={13} />
          {next.a.time} · {next.a.label || 'Alarm'}
          <span>Local record</span>
        </div>
      )}
    </>
  );
}
export function ClockPage({ onMode }: { onMode: (mode: 'bedside' | 'clock') => void }) {
  const { state, setState, now, audio, notify } = useHub();
  const [tab, setTab] = useState('timers'),
    [minutes, setMinutes] = useState(5),
    [label, setLabel] = useState(''),
    [alarm, setAlarm] = useState<Alarm | null>(null);
  const sw = state.stopwatch;
  const elapsed = sw.elapsed + (sw.start !== null ? Math.max(0, now.getTime() - sw.start) : 0);
  function addTimer(duration: number) {
    if (state.timers.length >= 12) {
      notify('Remove a timer before adding another (12 maximum).');
      return;
    }
    audio();
    setState((s) => ({
      ...s,
      timers: [
        ...s.timers,
        {
          id: crypto.randomUUID(),
          label: label.trim() || 'Timer',
          duration,
          remaining: duration,
          deadline: Date.now() + duration,
          finished: false,
        },
      ],
    }));
    setLabel('');
  }
  function update(timer: Timer, action: 'toggle' | 'reset' | 'delete') {
    audio();
    setState((s) => ({
      ...s,
      timers:
        action === 'delete'
          ? s.timers.filter((t) => t.id !== timer.id)
          : s.timers.map((t) =>
              t.id !== timer.id
                ? t
                : action === 'reset'
                  ? { ...t, deadline: null, remaining: t.duration, finished: false }
                  : t.deadline !== null
                    ? { ...t, remaining: remainingTime(t, Date.now()), deadline: null }
                    : t.finished
                      ? {
                          ...t,
                          deadline: Date.now() + t.duration,
                          remaining: t.duration,
                          finished: false,
                        }
                      : { ...t, deadline: Date.now() + t.remaining },
            ),
    }));
  }
  return (
    <div className="page-content">
      <SectionHeading eyebrow="Be here. In your own time." title="Clock">
        <button className="button subtle" onClick={() => onMode('bedside')}>
          <Moon size={17} />
          Bedside
        </button>
        <button className="button subtle" onClick={() => onMode('clock')}>
          <Maximize2 size={17} />
          Full screen
        </button>
      </SectionHeading>
      <div className="clock-page-layout">
        <section className="surface clock-preview">
          <ClockFace />
          <p>
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          {state.settings.zones.map((z) => (
            <div className="zone-row" key={z}>
              <span>{z.split('/').pop()?.replaceAll('_', ' ')}</span>
              <b>{timeText(now, { ...state.settings, seconds: false }, z)}</b>
            </div>
          ))}
        </section>
        <section className="surface clock-tools">
          <div className="segmented" role="tablist" aria-label="Clock tools">
            {['timers', 'stopwatch', 'alarms'].map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? 'selected' : ''}
                onClick={() => setTab(t)}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {tab === 'timers' && (
            <>
              <div className="timer-presets">
                {[1, 5, 10, 15, 30, 60].map((m) => (
                  <button key={m} onClick={() => addTimer(m * 60000)}>
                    <TimerIcon size={17} />
                    <b>{m}</b>
                    <small>min</small>
                  </button>
                ))}
              </div>
              <form
                className="timer-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (minutes > 0 && minutes <= 1440) addTimer(Math.round(minutes * 60000));
                }}
              >
                <label>
                  Minutes
                  <input
                    aria-label="Custom timer minutes"
                    type="number"
                    min="0.1"
                    max="1440"
                    step="0.1"
                    required
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                  />
                </label>
                <label>
                  Label
                  <input
                    aria-label="Timer label"
                    maxLength={80}
                    value={label}
                    placeholder="Tea, a little focus…"
                    onChange={(e) => setLabel(e.target.value)}
                  />
                </label>
                <button className="button primary">
                  <Plus size={16} />
                  Start
                </button>
              </form>
              <div className="timers-list">
                {state.timers.map((t) => (
                  <div className={'timer-row ' + (t.finished ? 'complete' : '')} key={t.id}>
                    <div>
                      <strong>{t.label}</strong>
                      <small>
                        {t.finished ? 'Finished' : t.deadline ? 'Counting down' : 'Paused'}
                      </small>
                    </div>
                    <b>{durationText(remainingTime(t, now.getTime()))}</b>
                    <IconButton
                      label={(t.deadline ? 'Pause ' : 'Start ') + t.label}
                      onClick={() => update(t, 'toggle')}
                    >
                      {t.deadline ? <Pause size={17} /> : <Play size={17} />}
                    </IconButton>
                    <IconButton label={'Reset ' + t.label} onClick={() => update(t, 'reset')}>
                      <RotateCcw size={15} />
                    </IconButton>
                    <IconButton label={'Delete ' + t.label} onClick={() => update(t, 'delete')}>
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                ))}
              </div>
              <p className="fine-print">
                Timers keep their time after suspension. Sound requires HomeHub to be active and
                audio allowed; iPadOS background alerts are not guaranteed.
              </p>
            </>
          )}
          {tab === 'stopwatch' && (
            <div className="stopwatch">
              <div className="stopwatch-digits" role="timer">
                {durationText(Math.floor(elapsed / 1000) * 1000)}
              </div>
              <div className="center-actions">
                <button
                  className="button primary"
                  onClick={() =>
                    setState((s) => ({
                      ...s,
                      stopwatch: {
                        ...s.stopwatch,
                        start: s.stopwatch.start !== null ? null : Date.now(),
                        elapsed:
                          s.stopwatch.start !== null
                            ? s.stopwatch.elapsed + Date.now() - s.stopwatch.start
                            : s.stopwatch.elapsed,
                      },
                    }))
                  }
                >
                  {sw.start !== null ? <Pause size={17} /> : <Play size={17} />}{' '}
                  {sw.start !== null ? 'Pause' : 'Start'}
                </button>
                <button
                  className="button subtle"
                  disabled={sw.start === null}
                  onClick={() =>
                    setState((s) => ({
                      ...s,
                      stopwatch: {
                        ...s.stopwatch,
                        laps: [elapsed, ...s.stopwatch.laps].slice(0, 500),
                      },
                    }))
                  }
                >
                  <Flag size={16} />
                  Lap
                </button>
                <IconButton
                  label="Reset stopwatch"
                  onClick={() =>
                    setState((s) => ({ ...s, stopwatch: { start: null, elapsed: 0, laps: [] } }))
                  }
                >
                  <RotateCcw size={17} />
                </IconButton>
              </div>
              <div className="laps">
                {sw.laps.map((lap, i) => (
                  <div key={sw.laps.length - i}>
                    <span>Lap {sw.laps.length - i}</span>
                    <b>{durationText(lap - (sw.laps[i + 1] || 0))}</b>
                    <span>{durationText(lap)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {tab === 'alarms' && (
            <>
              <div className="alarm-intro">
                <div>
                  <h2>Native alarms, through Shortcuts.</h2>
                  <p>
                    HomeHub sends a request to your Apple Shortcut. Confirm the alarm in Clock after
                    opening it.
                  </p>
                </div>
                <AddButton
                  onClick={() =>
                    setAlarm({
                      id: crypto.randomUUID(),
                      time: '07:30',
                      label: 'Good morning',
                      days: [],
                      requestedAt: 0,
                      enabled: true,
                    })
                  }
                >
                  New alarm
                </AddButton>
              </div>
              {!state.alarms.length && (
                <Empty
                  icon={<AlarmClock size={30} />}
                  title="A gentler morning"
                  description="Set up the HomeHub Alarm shortcut, then send your first alarm."
                />
              )}
              {state.alarms.map((a) => (
                <div className="alarm-record" key={a.id}>
                  <div>
                    <strong>{a.time}</strong>
                    <span>{a.label}</span>
                    <small>
                      {a.days.length
                        ? a.days
                            .map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d])
                            .join(', ')
                        : 'Next occurrence'}{' '}
                      · Local request record
                    </small>
                  </div>
                  <IconButton label={'Edit alarm ' + a.label} onClick={() => setAlarm(a)}>
                    <Flag size={16} />
                  </IconButton>
                  <IconButton
                    label={'Remove local alarm record ' + a.label}
                    onClick={() =>
                      setState((s) => ({ ...s, alarms: s.alarms.filter((x) => x.id !== a.id) }))
                    }
                  >
                    <Trash2 size={16} />
                  </IconButton>
                </div>
              ))}
              <ShortcutHelp />
              <p className="fine-print">
                Removing a record here does not delete its native Clock alarm. HomeHub cannot read
                or confirm native alarms. Use Apple Clock for critical wake-up alarms.
              </p>
            </>
          )}
        </section>
      </div>
      {alarm && (
        <Modal title="Send alarm to Shortcuts" onClose={() => setAlarm(null)}>
          <form className="editor-form" onSubmit={(e) => e.preventDefault()}>
            <label>
              Time
              <input
                type="time"
                required
                value={alarm.time}
                onChange={(e) => setAlarm({ ...alarm, time: e.target.value })}
              />
            </label>
            <label>
              Label
              <input
                maxLength={100}
                value={alarm.label}
                onChange={(e) => setAlarm({ ...alarm, label: e.target.value })}
              />
            </label>
            <label>Repeat request (configure in your Shortcut)</label>
            <div className="day-picker">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={
                    ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
                      i
                    ]
                  }
                  aria-pressed={alarm.days.includes(i)}
                  className={alarm.days.includes(i) ? 'selected' : ''}
                  onClick={() =>
                    setAlarm({
                      ...alarm,
                      days: alarm.days.includes(i)
                        ? alarm.days.filter((n) => n !== i)
                        : [...alarm.days, i].sort(),
                    })
                  }
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="fine-print">
              This opens Apple Shortcuts and may require confirmation. Recurrence requires choosing
              Repeat weekdays in the native Create Alarm action; verify there.
            </p>
            <a
              className="button primary"
              href={shortcutURL(state.settings.shortcut, alarm.time, alarm.label, alarm.days)}
              onClick={() => {
                const record = { ...alarm, requestedAt: Date.now() };
                setState((s) => ({
                  ...s,
                  alarms: s.alarms.some((a) => a.id === record.id)
                    ? s.alarms.map((a) => (a.id === record.id ? record : a))
                    : [...s.alarms, record],
                }));
                notify('Alarm request recorded. Verify the actual alarm in Apple Clock.');
                setAlarm(null);
              }}
            >
              Open Shortcut <ArrowUpRight size={17} />
            </a>
          </form>
        </Modal>
      )}
    </div>
  );
}
export function ShortcutHelp() {
  return (
    <details className="setup-help">
      <summary>Set up the Apple Shortcut</summary>
      <ol>
        <li>
          Open Apple Shortcuts, create a shortcut, and name it <strong>HomeHub Alarm</strong> (or
          the name in Settings).
        </li>
        <li>
          Add <strong>Get Dictionary from Input</strong> using Shortcut Input. HomeHub sends JSON
          with <code>time</code>, <code>label</code>, and <code>days</code>.
        </li>
        <li>
          Add <strong>Get Dictionary Value</strong> for <code>time</code>. Use a Text action
          containing “Today [time]”, then <strong>Get Dates from Input</strong>.
        </li>
        <li>
          Add <strong>Get Dictionary Value</strong> for <code>label</code> from the original
          dictionary.
        </li>
        <li>
          Add Clock’s <strong>Create Alarm</strong> action, set its time to the parsed date and
          label to the label value. Configure Repeat weekdays manually for recurring alarms;{' '}
          <code>days</code> uses Sunday = 0 through Saturday = 6.
        </li>
        <li>
          Run a test request, allow prompts, and verify time, label and repeat days in Apple Clock.
          Action labels can vary by iPadOS version.
        </li>
      </ol>
      <a
        href="https://support.apple.com/en-ie/guide/shortcuts/apd624386f42/ios"
        target="_blank"
        rel="noreferrer"
      >
        Apple’s documented URL scheme ↗
      </a>
    </details>
  );
}
