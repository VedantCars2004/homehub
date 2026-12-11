import type { CalendarEvent, Task } from './model';

// Transport shared by approved Apple exporters. These are read-only snapshots,
// never a claim that the browser can query or change Apple's native databases.
export type AppleReminder = Task & { source: 'apple'; sourceId: string };
export type AppleEvent = CalendarEvent & {
  source: 'apple';
  calendar: string;
  allDay: boolean;
  sourceId: string;
};
export type AppleSnapshot = {
  version: 1;
  exportedAt: string;
  receivedAt: string;
  device: string;
  reminders?: AppleReminder[];
  events?: AppleEvent[];
};
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
function string(value: unknown, label: string, max = 500, optional = false): string {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new Error(`${label} must be text of at most ${max} characters.`);
  return value.trim();
}
function timestamp(value: unknown, label: string): string {
  const raw = string(value, label, 50);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) ||
    !/(Z|[+-]\d{2}:\d{2})$/.test(raw) ||
    !Number.isFinite(Date.parse(raw))
  )
    throw new Error(`${label} must be an ISO date/time including a time-zone offset.`);
  return new Date(raw).toISOString();
}
function dueDate(value: unknown) {
  if (value === undefined || value === null || value === '') return '';
  const raw = string(value, 'Reminder due date', 50);
  const day = raw.slice(0, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    new Date(day + 'T12:00:00Z').toISOString().slice(0, 10) !== day
  )
    throw new Error('Reminder due date must be YYYY-MM-DD.');
  return day;
}
function priority(value: unknown): Task['priority'] {
  if (value === undefined || value === null || value === '' || value === 0 || value === '0')
    return 'none';
  if (value === 1 || value === '1') return 'high';
  if (value === 5 || value === '5') return 'medium';
  if (value === 9 || value === '9') return 'low';
  if (typeof value === 'string' && ['none', 'low', 'medium', 'high'].includes(value.toLowerCase()))
    return value.toLowerCase() as Task['priority'];
  throw new Error('Reminder priority must be none/low/medium/high or Apple priority 0/1/5/9.');
}
function rows(value: unknown, label: string, max: number): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length > max || !value.every(record))
    throw new Error(`${label} must be a list of at most ${max} objects.`);
  return value;
}
export function parseAppleSnapshot(value: unknown, receivedAt = new Date()): AppleSnapshot {
  if (!record(value) || value.version !== 1 || (!('reminders' in value) && !('events' in value)))
    throw new Error('Provide a version 1 Apple snapshot with reminders or events.');
  const exportedAt = timestamp(value.exportedAt, 'Export time');
  if (Date.parse(exportedAt) > receivedAt.getTime() + 5 * 60000)
    throw new Error('Export time is in the future. Check the exporting device clock.');
  const snapshot: AppleSnapshot = {
    version: 1,
    exportedAt,
    receivedAt: receivedAt.toISOString(),
    device: string(value.device ?? 'My iPad', 'Device name', 80),
  };
  if ('reminders' in value)
    snapshot.reminders = rows(value.reminders, 'Reminders', 1000).map((row, i) => {
      if (typeof row.completed !== 'boolean' && typeof row.done !== 'boolean')
        throw new Error('Each reminder needs a completed boolean.');
      const sourceId = string(row.sourceId ?? row.id ?? String(i), 'Reminder identifier', 500);
      return {
        id: 'apple-reminder:' + sourceId,
        source: 'apple',
        sourceId,
        text: string(row.title ?? row.text, 'Reminder title', 500),
        done: (row.completed ?? row.done) as boolean,
        due: dueDate(row.due),
        priority: priority(row.priority),
        list: string(row.list ?? 'Reminders', 'Reminder list', 100),
      };
    });
  if ('events' in value)
    snapshot.events = rows(value.events, 'Events', 1000).map((row, i) => {
      const start = timestamp(row.start, 'Event start'),
        end = timestamp(row.end, 'Event end');
      if (end < start) throw new Error('An event cannot end before it starts.');
      if (row.allDay !== undefined && typeof row.allDay !== 'boolean')
        throw new Error('Event allDay must be a boolean.');
      const sourceId = string(row.sourceId ?? row.id ?? String(i), 'Event identifier', 500);
      return {
        id: 'apple-event:' + sourceId,
        source: 'apple',
        sourceId,
        title: string(row.title, 'Event title', 500),
        start,
        end,
        notes: string(row.notes, 'Event notes', 1000, true),
        calendar: string(row.calendar ?? 'Calendar', 'Calendar name', 100),
        allDay: row.allDay === true,
      };
    });
  // Reject ambiguous identifiers; repeated refreshes replace a snapshot, not append it.
  for (const section of [snapshot.reminders, snapshot.events])
    if (section && new Set(section.map((row) => row.id)).size !== section.length)
      throw new Error('Snapshot identifiers must be unique within each section.');
  return snapshot;
}

export function isAppleReminder(item: Task): item is AppleReminder {
  return 'source' in item && item.source === 'apple';
}
export function isAppleEvent(item: CalendarEvent): item is AppleEvent {
  return 'source' in item && item.source === 'apple';
}
