'use client';
import { useState } from 'react';
import {
  Plus,
  ListTodo,
  Trash2,
  Pencil,
  CalendarDays,
  Flag,
  CircleCheck,
  Inbox,
  ArrowRight,
} from 'lucide-react';
import { useHub } from '../lib/store';
import { useAppleSync } from '../lib/apple-sync-store';
import { isAppleReminder } from '../lib/apple-sync';
import { AppleSyncStatus } from './apple-connection';
import { localDate, type Task } from '../lib/model';
import { AddButton, CheckButton, Empty, IconButton, Modal, SectionHeading } from './ui';
export function Tasks({ compact = false, onExpand }: { compact?: boolean; onExpand?: () => void }) {
  const { state, setState, now, notify } = useHub();
  const [filter, setFilter] = useState('all'),
    [editor, setEditor] = useState<Task | null>(null),
    [draft, setDraft] = useState('');
  const apple = useAppleSync();
  const tasks = [...state.tasks, ...(apple.snapshot?.reminders || [])];
  const today = localDate(now);
  const active = tasks.filter((t) => !t.done);
  const counts = {
    all: active.length,
    today: active.filter((t) => t.due && t.due <= today).length,
    upcoming: active.filter((t) => t.due > today).length,
    completed: tasks.filter((t) => t.done).length,
  };
  const filtered = tasks
    .filter((t) =>
      filter === 'completed'
        ? t.done
        : !t.done &&
          (filter === 'all' || (filter === 'today' ? t.due && t.due <= today : t.due > today)),
    )
    .sort((a, b) => {
      const priority = { high: 0, medium: 1, low: 2, none: 3 };
      return (
        (a.due || '9999').localeCompare(b.due || '9999') ||
        priority[a.priority] - priority[b.priority]
      );
    });
  function save(task: Task) {
    setState((s) => ({
      ...s,
      tasks: s.tasks.some((t) => t.id === task.id)
        ? s.tasks.map((t) => (t.id === task.id ? task : t))
        : [...s.tasks, task],
    }));
    setEditor(null);
  }
  function toggle(task: Task) {
    if (isAppleReminder(task)) return;
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
    }));
    if (!task.done) notify('Task completed. Open Completed to undo.');
  }
  function add() {
    if (!draft.trim()) return;
    save({
      id: crypto.randomUUID(),
      text: draft.trim(),
      done: false,
      due: '',
      priority: 'none',
      list: 'Personal',
    });
    setDraft('');
  }
  if (compact)
    return (
      <>
        <div className="widget-top">
          <span className="widget-label">
            <ListTodo size={16} />
            Reminders
          </span>
          <button className="count-badge" onClick={onExpand} aria-label="Open all tasks">
            {active.length}
          </button>
        </div>
        <h3 className="widget-title">A little more done.</h3>
        <div className="compact-tasks">
          {active.slice(0, 3).map((t) => (
            <div className="task-row" key={t.id}>
              <CheckButton
                checked={false}
                disabled={isAppleReminder(t)}
                onClick={() => toggle(t)}
                label={(isAppleReminder(t) ? 'Apple reminder: ' : 'Complete ') + t.text}
              />
              <span className="task-text">{t.text}</span>
              {isAppleReminder(t) && <span className="apple-item-badge">Apple</span>}
              {t.due && t.due < today && <span className="overdue-dot" title="Overdue" />}
            </div>
          ))}
          {!active.length && <p className="muted">A clear list. A clear mind.</p>}
        </div>
        <form
          className="quick-add"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Plus size={16} />
          <input
            aria-label="Quick add task"
            placeholder={apple.snapshot ? 'Add a local reminder' : 'Add a reminder'}
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
          />
        </form>
      </>
    );
  return (
    <div className="page-content">
      <SectionHeading eyebrow="A little space for your plans" title="Reminders">
        <AddButton
          onClick={() =>
            setEditor({
              id: crypto.randomUUID(),
              text: '',
              done: false,
              due: '',
              priority: 'none',
              list: 'Personal',
            })
          }
        >
          {apple.snapshot ? 'New local reminder' : 'New reminder'}
        </AddButton>
      </SectionHeading>
      <AppleSyncStatus />
      {apple.snapshot && (
        <p className="apple-readonly-note">
          Apple reminders refresh from your iPad automation. Edit them in Apple Reminders; new
          reminders here are local to HomeHub.
        </p>
      )}
      <div className="task-workspace">
        <aside className="task-filters">
          {(
            [
              { id: 'all', name: 'All reminders', icon: Inbox },
              { id: 'today', name: 'Today', icon: CalendarDays },
              { id: 'upcoming', name: 'Upcoming', icon: Flag },
              { id: 'completed', name: 'Completed', icon: CircleCheck },
            ] as const
          ).map((f) => (
            <button
              className={filter === f.id ? 'selected' : ''}
              onClick={() => setFilter(f.id)}
              key={f.id}
            >
              <f.icon size={20} />
              <span>{f.name}</span>
              <b>{counts[f.id]}</b>
            </button>
          ))}
          <div className="sidebar-note">
            Your lists stay on this device.
            <br />
            Export a backup in Settings.
          </div>
        </aside>
        <section className="surface task-main">
          <div className="list-heading">
            <h2>
              {filter === 'all' ? 'All reminders' : filter[0].toUpperCase() + filter.slice(1)}
            </h2>
            <span className="muted">
              {filtered.length} {filtered.length === 1 ? 'reminder' : 'reminders'}
            </span>
          </div>
          {filtered.length ? (
            <div className="full-task-list">
              {filtered.map((t) => (
                <div className={'task-row full ' + (t.done ? 'done' : '')} key={t.id}>
                  <CheckButton
                    checked={t.done}
                    disabled={isAppleReminder(t)}
                    onClick={() => toggle(t)}
                    label={
                      (isAppleReminder(t)
                        ? 'Apple reminder: '
                        : t.done
                          ? 'Undo completion of '
                          : 'Complete ') + t.text
                    }
                  />
                  <div className="task-info">
                    <span>{t.text}</span>
                    <small>
                      <span>
                        {isAppleReminder(t) ? 'Apple · ' : ''}
                        {t.list}
                      </span>
                      {t.due && (
                        <span className={t.due < today && !t.done ? 'danger-text' : ''}>
                          {new Date(t.due + 'T12:00:00').toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                          {t.due < today && !t.done ? ' · Overdue' : ''}
                        </span>
                      )}
                      {t.priority !== 'none' && (
                        <span className={'priority ' + t.priority}>
                          <Flag size={11} />
                          {t.priority}
                        </span>
                      )}
                    </small>
                  </div>
                  {!isAppleReminder(t) && (
                    <>
                      <IconButton label={'Edit ' + t.text} onClick={() => setEditor(t)}>
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton
                        label={'Delete ' + t.text}
                        onClick={() =>
                          setState((s) => ({ ...s, tasks: s.tasks.filter((x) => x.id !== t.id) }))
                        }
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <Empty
              icon={<CircleCheck size={34} />}
              title={filter === 'completed' ? 'A fresh start' : 'All clear here'}
              description={
                filter === 'completed'
                  ? 'Completed reminders will appear here.'
                  : 'Add a reminder and make room for what matters.'
              }
            />
          )}
          <form
            className="quick-add full-add"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <Plus size={18} />
            <input
              aria-label="New reminder title"
              placeholder="Add a reminder…"
              maxLength={500}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button className="icon-button" aria-label="Add reminder" disabled={!draft.trim()}>
              <ArrowRight size={18} />
            </button>
          </form>
          {filter === 'completed' && state.tasks.some((t) => t.done) && (
            <button
              className="button subtle danger-text"
              onClick={() => {
                if (confirm('Permanently delete all completed reminders?'))
                  setState((s) => ({ ...s, tasks: s.tasks.filter((t) => !t.done) }));
              }}
            >
              <Trash2 size={16} />
              Clear completed
            </button>
          )}
        </section>
      </div>
      {editor && (
        <Modal
          title={state.tasks.some((t) => t.id === editor.id) ? 'Edit reminder' : 'New reminder'}
          onClose={() => setEditor(null)}
        >
          <form
            className="editor-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (editor.text.trim()) save({ ...editor, text: editor.text.trim() });
            }}
          >
            <label>
              Title
              <input
                autoFocus
                required
                maxLength={500}
                value={editor.text}
                onChange={(e) => setEditor({ ...editor, text: e.target.value })}
              />
            </label>
            <div className="form-grid">
              <label>
                Due date
                <input
                  type="date"
                  value={editor.due}
                  onChange={(e) => setEditor({ ...editor, due: e.target.value })}
                />
              </label>
              <label>
                Priority
                <select
                  value={editor.priority}
                  onChange={(e) =>
                    setEditor({ ...editor, priority: e.target.value as Task['priority'] })
                  }
                >
                  {['none', 'low', 'medium', 'high'].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              List
              <input
                maxLength={80}
                value={editor.list}
                onChange={(e) => setEditor({ ...editor, list: e.target.value })}
                placeholder="Personal"
              />
            </label>
            <button className="button primary" type="submit">
              Save reminder
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
