'use client';
import { useState } from 'react';
import { CalendarDays, RefreshCw, Link2, Unlink, ShieldCheck } from 'lucide-react';
import { useAppleSync } from '../lib/apple-sync-store';
import { useHub } from '../lib/store';
export function AppleSyncStatus() {
  const { snapshot, paired, error } = useAppleSync();
  if (!snapshot) return null;
  const received = new Date(snapshot.receivedAt);
  return (
    <span
      className="apple-sync-status"
      title={error || 'Apple items are read-only snapshots from your iPad automation.'}
    >
      <span className={'sync-dot ' + (paired && !error ? 'connected' : '')} />
      {paired && !error ? 'Apple update' : 'Saved Apple data'} ·{' '}
      {received.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })}
    </span>
  );
}
export function AppleConnection() {
  const apple = useAppleSync();
  const { notify } = useHub();
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function action(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="surface settings-group" id="apple-sync">
      <h2>
        <span>
          <CalendarDays size={19} />
        </span>
        Apple Calendar & Reminders
      </h2>
      <p className="muted">
        Automatic, scheduled updates from this iPad. Your selected Apple items appear alongside
        local plans as read-only entries.
      </p>
      <div className="apple-connection-state">
        <ShieldCheck size={19} />
        <div>
          <strong>
            {apple.paired
              ? 'Display paired'
              : apple.configured
                ? 'Ready to pair this display'
                : 'Private sync setup required'}
          </strong>
          <small>
            {apple.paired
              ? apple.snapshot
                ? 'Your iPad automation sends updates; HomeHub checks every minute while open.'
                : 'Waiting for the first iPad automation export.'
              : 'No always-on Mac or native app installation is needed.'}
          </small>
        </div>
      </div>
      {apple.snapshot && (
        <>
          <AppleSyncStatus />
          <p className="fine-print">
            {apple.snapshot.reminders?.length || 0} Apple reminders ·{' '}
            {apple.snapshot.events?.length || 0} Apple events
            <br />
            Exported by {apple.snapshot.device} at{' '}
            {new Date(apple.snapshot.exportedAt).toLocaleString()}
          </p>
        </>
      )}
      {!apple.paired && (
        <form
          className="apple-pair-form"
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              await apple.connect(code);
              setCode('');
              notify('Display paired. Run the iPad export Shortcut once to verify your setup.');
            });
          }}
        >
          <label>
            Display pairing code
            <input
              aria-label="Apple sync pairing code"
              type="password"
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="From your private deployment setup"
              required
              maxLength={500}
            />
          </label>
          <button className="button primary" disabled={busy || !code.trim()}>
            <Link2 size={16} />
            Pair display
          </button>
        </form>
      )}
      {apple.paired && (
        <div className="data-actions">
          <button
            className="button subtle"
            disabled={busy || apple.loading}
            onClick={() => void action(apple.refresh)}
          >
            <RefreshCw size={16} />
            Check for updates
          </button>
          <button
            className="button subtle"
            disabled={busy}
            onClick={() => void action(apple.disconnect)}
          >
            <Unlink size={16} />
            Disconnect display
          </button>
        </div>
      )}
      {(error || apple.error) && (
        <p className="inline-notice">
          {error || apple.error} {apple.snapshot ? 'Showing the last saved Apple snapshot.' : ''}
        </p>
      )}
      <details className="setup-help">
        <summary>Set up scheduled iPad updates</summary>
        <ol>
          <li>
            Configure a private sync endpoint and a free storage tier on your HomeHub deployment.
            Generate separate display-pairing and Shortcut-upload secrets using the setup script in
            the repository.
          </li>
          <li>
            On the iPad, create a Shortcut named <strong>HomeHub Sync</strong>. Use{' '}
            <strong>Find Reminders</strong> and <strong>Find Calendar Events</strong> to select the
            lists/calendars you want displayed.
          </li>
          <li>
            Build the documented JSON dictionary and use <strong>Get Contents of URL → POST</strong>{' '}
            to send it to your deployment’s <code>/api/apple-sync</code> endpoint with the private
            upload token.
          </li>
          <li>
            Run it once, allow Calendar/Reminders/network prompts, and verify the imported titles
            and last-update time here.
          </li>
          <li>
            Create <strong>Time of Day</strong> automations that run this Shortcut automatically.
            Choose <strong>Run Immediately</strong> (or disable Ask Before Running). Add a trigger
            for opening Calendar/Reminders or connecting the charger if useful.
          </li>
        </ol>
        <p>
          Choose explicit times—for example 8 AM, noon, 4 PM and 8 PM—or create additional times for
          hourly updates. Shortcuts does not provide a guaranteed continuous polling service.
        </p>
        <p>
          Apple controls whether an automation can run, particularly while locked or suspended.
          Updates are scheduled snapshots, not instant two-way sync. Edit Apple items in Apple’s
          apps; HomeHub’s local items remain separate.
        </p>
        <a
          href="https://github.com/VedantCars2004/homehub/blob/main/docs/APPLE_SYNC.md"
          target="_blank"
          rel="noreferrer"
        >
          Complete private setup and Shortcut instructions ↗
        </a>
      </details>
      {apple.paired && (
        <details className="danger-zone">
          <summary>Delete the stored Apple snapshot</summary>
          <p>
            Deletes the server copy and this display’s cached copy. Your native Apple data is
            untouched. Disable your export automation first if you do not want the next run to
            upload a fresh copy.
          </p>
          <button
            className="button danger"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  'Delete the private server snapshot and this display’s cached Apple items? Native Apple data will remain unchanged.',
                )
              )
                void action(async () => {
                  await apple.clearRemote();
                  notify('Stored Apple snapshot deleted.');
                });
            }}
          >
            Delete stored snapshot
          </button>
        </details>
      )}
      <p className="fine-print">
        The export contains private calendar/reminder information. Only select data you want on this
        display. The cloud snapshot is encrypted by HomeHub before storage and expires after seven
        days without a new export. Disconnecting clears this display; use Delete stored snapshot to
        remove the server copy.
      </p>
    </section>
  );
}
