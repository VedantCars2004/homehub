'use client';
import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Pencil, Trash2 } from 'lucide-react';
import { localDate, type CalendarEvent } from '../lib/model';
import { useHub } from '../lib/store';
import { useAppleSync } from '../lib/apple-sync-store';
import { isAppleEvent } from '../lib/apple-sync';
import { AppleSyncStatus } from './apple-connection';
import { AddButton, Empty, IconButton, Modal, SectionHeading } from './ui';
export function Calendar({
  compact = false,
  onExpand,
  initialDate = '',
}: {
  compact?: boolean;
  onExpand?: (date?: string) => void;
  initialDate?: string;
}) {
  const { state, setState, now } = useHub();
  const apple = useAppleSync();
  const allEvents = [...state.events, ...(apple.snapshot?.events || [])];
  const [offset, setOffset] = useState(() =>
      initialDate
        ? (new Date(initialDate + 'T12:00').getFullYear() - now.getFullYear()) * 12 +
          new Date(initialDate + 'T12:00').getMonth() -
          now.getMonth()
        : 0,
    ),
    [selected, setSelected] = useState(initialDate),
    [editor, setEditor] = useState<CalendarEvent | null>(null);
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const y = month.getFullYear(),
    m = month.getMonth(),
    start = month.getDay(),
    days = new Date(y, m + 1, 0).getDate(),
    today = localDate(now);
  const events = allEvents
    .filter((e) => e.end >= now.toISOString())
    .sort((a, b) => a.start.localeCompare(b.start));
  const selectedEvents = allEvents
    .filter((e) => localDate(new Date(e.start)) === (selected || today))
    .sort((a, b) => a.start.localeCompare(b.start));
  function newEvent() {
    const date = selected || today;
    setEditor({
      id: crypto.randomUUID(),
      title: '',
      start: date + 'T09:00',
      end: date + 'T10:00',
      notes: '',
    });
  }
  const monthGrid = (
    <>
      <div className="calendar-title">
        <button
          className="month-name"
          onClick={compact ? () => onExpand?.(localDate(month)) : () => setOffset(0)}
        >
          {month.toLocaleDateString('en-US', { month: 'long' })} <span>{y}</span>
        </button>
        <div>
          <IconButton label="Previous month" onClick={() => setOffset((n) => n - 1)}>
            <ChevronLeft size={14} />
          </IconButton>
          <IconButton label="Next month" onClick={() => setOffset((n) => n + 1)}>
            <ChevronRight size={14} />
          </IconButton>
        </div>
      </div>
      <div
        className="month-grid"
        role="group"
        aria-label={month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
      >
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <small key={i}>{d}</small>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <span key={'blank' + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = localDate(new Date(y, m, i + 1));
          const has = allEvents.some((e) => localDate(new Date(e.start)) === date);
          return (
            <button
              key={i}
              className={(date === today ? 'today ' : '') + (date === selected ? 'chosen' : '')}
              aria-label={date + (has ? ' has events' : '')}
              aria-pressed={date === selected}
              onClick={() => {
                setSelected(date);
                if (compact) onExpand?.(date);
              }}
            >
              {i + 1}
              {has && <i />}
            </button>
          );
        })}
      </div>
    </>
  );
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <CalendarDays size={16} />
            Calendar
          </span>
          <button
            className="text-button"
            onClick={() => {
              setOffset(0);
              setSelected(today);
            }}
          >
            Today
          </button>
        </div>
        {monthGrid}
        {events[0] && (
          <button
            className="calendar-next"
            onClick={() => onExpand?.(localDate(new Date(events[0].start)))}
          >
            {events[0].title}
          </button>
        )}
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="Make time for what matters" title="Your calendar">
        <AddButton onClick={newEvent}>{apple.snapshot ? 'New local event' : 'New event'}</AddButton>
      </SectionHeading>
      <AppleSyncStatus />
      {apple.snapshot && (
        <p className="apple-readonly-note">
          Apple events refresh from your iPad automation. Edit them in Apple Calendar; events
          created here are local to HomeHub.
        </p>
      )}
      <div className="calendar-layout">
        <section className="surface calendar-full">
          {monthGrid}
          <button
            className="button subtle"
            onClick={() => {
              setOffset(0);
              setSelected(today);
            }}
          >
            Back to today
          </button>
        </section>
        <div className="calendar-agenda">
          <section className="surface">
            <div className="list-heading">
              <h2>
                {new Date((selected || today) + 'T12:00:00').toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
              </h2>
              <IconButton label="Add event on selected date" onClick={newEvent}>
                <Plus size={18} />
              </IconButton>
            </div>
            {selectedEvents.length ? (
              selectedEvents.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  edit={() =>
                    setEditor({ ...e, start: toLocalInput(e.start), end: toLocalInput(e.end) })
                  }
                  remove={() =>
                    setState((s) => ({ ...s, events: s.events.filter((x) => x.id !== e.id) }))
                  }
                />
              ))
            ) : (
              <p className="muted spacious">Nothing planned. A little breathing room.</p>
            )}
          </section>
          <section className="surface">
            <h2>Coming up</h2>
            {events.length ? (
              events
                .slice(0, 6)
                .map((e) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    edit={() =>
                      setEditor({ ...e, start: toLocalInput(e.start), end: toLocalInput(e.end) })
                    }
                    remove={() =>
                      setState((s) => ({ ...s, events: s.events.filter((x) => x.id !== e.id) }))
                    }
                  />
                ))
            ) : (
              <Empty
                icon={<CalendarDays size={28} />}
                title="An open calendar"
                description="Create local events to see them here."
              />
            )}
            <p className="fine-print">
              {apple.snapshot
                ? 'Apple snapshots and local events · saved on this display'
                : 'Local calendar · saved on this device'}
            </p>
          </section>
        </div>
      </div>
      {editor && (
        <Modal
          title={state.events.some((e) => e.id === editor.id) ? 'Edit event' : 'New event'}
          onClose={() => setEditor(null)}
        >
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editor.title.trim() || new Date(editor.end) < new Date(editor.start)) return;
              const ev = {
                ...editor,
                title: editor.title.trim(),
                start: new Date(editor.start).toISOString(),
                end: new Date(editor.end).toISOString(),
              };
              setState((s) => ({
                ...s,
                events: s.events.some((x) => x.id === ev.id)
                  ? s.events.map((x) => (x.id === ev.id ? ev : x))
                  : [...s.events, ev],
              }));
              setEditor(null);
            }}
          >
            <label>
              Event name
              <input
                autoFocus
                required
                value={editor.title}
                maxLength={300}
                onChange={(e) => setEditor({ ...editor, title: e.target.value })}
              />
            </label>
            <label>
              Starts
              <input
                required
                type="datetime-local"
                value={editor.start}
                onChange={(e) => setEditor({ ...editor, start: e.target.value })}
              />
            </label>
            <label>
              Ends
              <input
                required
                type="datetime-local"
                min={editor.start}
                value={editor.end}
                onChange={(e) => setEditor({ ...editor, end: e.target.value })}
              />
            </label>
            <label>
              Notes
              <textarea
                maxLength={2000}
                value={editor.notes}
                onChange={(e) => setEditor({ ...editor, notes: e.target.value })}
              />
            </label>
            <button className="button primary">Save event</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
function toLocalInput(iso: string) {
  const d = new Date(iso);
  return (
    localDate(d) +
    'T' +
    String(d.getHours()).padStart(2, '0') +
    ':' +
    String(d.getMinutes()).padStart(2, '0')
  );
}
function EventRow({
  event,
  edit,
  remove,
}: {
  event: CalendarEvent;
  edit: () => void;
  remove?: () => void;
}) {
  return (
    <div className="event-row">
      <div className="event-marker" />
      <div>
        <strong>{event.title}</strong>
        <small>
          {new Date(event.start).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            ...(isAppleEvent(event) && event.allDay ? {} : { hour: 'numeric', minute: '2-digit' }),
          })}
          {isAppleEvent(event) && event.allDay ? ' · All day' : ''}
        </small>
        {event.notes && <p>{event.notes}</p>}
      </div>
      {isAppleEvent(event) ? (
        <span className="apple-item-badge">Apple · {event.calendar}</span>
      ) : (
        <IconButton label={'Edit ' + event.title} onClick={edit}>
          <Pencil size={15} />
        </IconButton>
      )}
      {remove && !isAppleEvent(event) && (
        <IconButton label={'Delete ' + event.title} onClick={remove}>
          <Trash2 size={15} />
        </IconButton>
      )}
    </div>
  );
}
