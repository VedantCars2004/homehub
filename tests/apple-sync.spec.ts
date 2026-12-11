import { test, expect } from '@playwright/test';
import { parseAppleSnapshot } from '../lib/apple-sync';
const now = new Date('2026-12-11T18:00:00Z');
const snapshot = {
  version: 1,
  device: 'iPad',
  exportedAt: '2026-12-11T11:59:00-06:00',
  reminders: [
    {
      id: 'r1',
      title: 'Read a book',
      completed: false,
      due: '2026-12-12',
      priority: 5,
      list: 'Personal',
    },
  ],
  events: [
    {
      id: 'e1',
      title: 'A walk',
      start: '2026-12-12T09:00:00-06:00',
      end: '2026-12-12T10:00:00-06:00',
      calendar: 'Personal',
    },
  ],
};
test('Apple snapshots validate and normalize device data without creating local items', () => {
  const data = parseAppleSnapshot(snapshot, now);
  expect(data.exportedAt).toBe('2026-12-11T17:59:00.000Z');
  expect(data.reminders?.[0]).toMatchObject({
    id: 'apple-reminder:r1',
    source: 'apple',
    text: 'Read a book',
    priority: 'medium',
    done: false,
  });
  expect(data.events?.[0].start).toBe('2026-12-12T15:00:00.000Z');
});
test('Apple snapshots reject invalid dates, ambiguous records and oversized batches', () => {
  expect(() =>
    parseAppleSnapshot(
      { ...snapshot, events: [{ ...snapshot.events[0], start: '2026-12-12T09:00:00' }] },
      now,
    ),
  ).toThrow('time-zone');
  expect(() =>
    parseAppleSnapshot(
      { ...snapshot, reminders: [snapshot.reminders[0], snapshot.reminders[0]] },
      now,
    ),
  ).toThrow('unique');
  expect(() =>
    parseAppleSnapshot(
      { ...snapshot, reminders: [{ ...snapshot.reminders[0], due: '2026-02-30' }] },
      now,
    ),
  ).toThrow();
  expect(() =>
    parseAppleSnapshot({ ...snapshot, reminders: Array(1001).fill(snapshot.reminders[0]) }, now),
  ).toThrow('1000');
});
test('Apple snapshots allow an explicit empty section and reject missing sections', () => {
  expect(
    parseAppleSnapshot({ version: 1, exportedAt: snapshot.exportedAt, events: [] }, now).events,
  ).toEqual([]);
  expect(() => parseAppleSnapshot({ version: 1, exportedAt: snapshot.exportedAt }, now)).toThrow();
});

import {
  createAppleSyncService,
  decryptSnapshot,
  type AppleSyncStorage,
} from '../lib/apple-sync-server';
function fixture() {
  let saved: string | null = null,
    time = -1,
    attempts = 0;
  const storage: AppleSyncStorage = {
    get: async () => saved,
    version: async () => (time < 0 ? null : time),
    put: async (t, value) => {
      if (t <= time) return false;
      time = t;
      saved = value;
      return true;
    },
    clear: async () => {
      saved = null;
      time = -1;
    },
    allowLogin: async () => ++attempts <= 10,
  };
  const config = {
    uploadToken: 'upload-' + 'u'.repeat(40),
    viewCode: 'view-' + 'v'.repeat(40),
    sessionSecret: 'session-' + 's'.repeat(40),
    namespace: 'test',
  };
  const service = createAppleSyncService(config, storage, () => now);
  return { service, storage, config };
}
const req = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) =>
  new Request('https://homehub.test' + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
async function pair(f: ReturnType<typeof fixture>) {
  const response = await f.service.pair(
    req('/api/apple-sync/session', 'POST', { code: f.config.viewCode }),
  );
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')!;
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('SameSite=Strict');
  expect(cookie).toContain('Secure');
  return cookie.split(';')[0];
}
test('private Apple uploads require the writer token and paired reads require a cookie', async () => {
  const f = fixture();
  expect((await f.service.upload(req('/api/apple-sync', 'POST', snapshot))).status).toBe(401);
  expect(
    (
      await f.service.upload(
        req('/api/apple-sync', 'POST', snapshot, {
          Authorization: 'Bearer ' + f.config.uploadToken,
        }),
      )
    ).status,
  ).toBe(200);
  const unauth = await f.service.status(req('/api/apple-sync'));
  expect((await unauth.json()).snapshot).toBeNull();
  const cookie = await pair(f);
  const read = await f.service.status(req('/api/apple-sync', 'GET', undefined, { Cookie: cookie }));
  const data = await read.json();
  expect(data.snapshot.reminders[0].text).toBe('Read a book');
  expect(data.snapshot.reminders[0].id).toBe('apple-reminder:r1');
  expect(JSON.stringify(data)).not.toContain(f.config.uploadToken);
  const raw = await f.storage.get();
  expect(raw).not.toContain('Read a book');
  expect(decryptSnapshot(raw!, f.config.sessionSecret).events?.[0].title).toBe('A walk');
});
test('Apple uploads reject incomplete, oversized, invalid and out-of-order snapshots', async () => {
  const f = fixture(),
    headers = { Authorization: 'Bearer ' + f.config.uploadToken };
  expect(
    (
      await f.service.upload(
        req('/api/apple-sync', 'POST', { ...snapshot, events: undefined }, headers),
      )
    ).status,
  ).toBe(400);
  expect((await f.service.upload(req('/api/apple-sync', 'POST', snapshot, headers))).status).toBe(
    200,
  );
  expect((await f.service.upload(req('/api/apple-sync', 'POST', snapshot, headers))).status).toBe(
    409,
  );
  expect(
    (
      await f.service.upload(
        req(
          '/api/apple-sync',
          'POST',
          { ...snapshot, exportedAt: '2026-12-10T00:00:00Z' },
          headers,
        ),
      )
    ).status,
  ).toBe(409);
  expect(
    (
      await f.service.upload(
        req('/api/apple-sync', 'POST', { ...snapshot, device: 'x'.repeat(1024 * 1024) }, headers),
      )
    ).status,
  ).toBe(413);
  expect(
    (
      await f.service.upload(
        req(
          '/api/apple-sync',
          'POST',
          { ...snapshot, exportedAt: '2030-01-01T00:00:00Z' },
          headers,
        ),
      )
    ).status,
  ).toBe(400);
});
test('Apple pairing protects origins, limits guessing and rejects forged sessions', async () => {
  const f = fixture();
  expect(
    (
      await f.service.pair(
        req(
          '/api/apple-sync/session',
          'POST',
          { code: f.config.viewCode },
          { Origin: 'https://other.test' },
        ),
      )
    ).status,
  ).toBe(403);
  for (let i = 0; i < 10; i++)
    expect(
      (await f.service.pair(req('/api/apple-sync/session', 'POST', { code: 'wrong' }))).status,
    ).toBe(401);
  expect(
    (await f.service.pair(req('/api/apple-sync/session', 'POST', { code: f.config.viewCode })))
      .status,
  ).toBe(429);
  const other = fixture(),
    cookie = await pair(other);
  const forged = cookie.slice(0, -1) + (cookie.endsWith('x') ? 'y' : 'x');
  expect(
    (
      await (
        await other.service.status(req('/api/apple-sync', 'GET', undefined, { Cookie: forged }))
      ).json()
    ).paired,
  ).toBe(false);
});
test('Apple clear needs pairing and logout expires the display cookie', async () => {
  const f = fixture();
  expect((await f.service.clear(req('/api/apple-sync', 'DELETE'))).status).toBe(401);
  await f.service.upload(
    req('/api/apple-sync', 'POST', snapshot, { Authorization: 'Bearer ' + f.config.uploadToken }),
  );
  const cookie = await pair(f);
  expect(
    (await f.service.clear(req('/api/apple-sync', 'DELETE', undefined, { Cookie: cookie }))).status,
  ).toBe(200);
  expect(await f.storage.get()).toBeNull();
  const logout = await f.service.unpair(req('/api/apple-sync/session', 'DELETE'));
  expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
});
test('unconfigured Apple storage fails closed without exposing any records', async () => {
  const f = fixture();
  const service = createAppleSyncService(null, f.storage, () => now);
  expect(await (await service.status(req('/api/apple-sync'))).json()).toEqual({
    configured: false,
    paired: false,
    snapshot: null,
  });
  expect((await service.upload(req('/api/apple-sync', 'POST', snapshot))).status).toBe(503);
});

test('unchanged Apple snapshots return 304 without downloading the encrypted payload', async () => {
  const f = fixture();
  await f.service.upload(
    req('/api/apple-sync', 'POST', snapshot, { Authorization: 'Bearer ' + f.config.uploadToken }),
  );
  const cookie = await pair(f);
  let fetched = false;
  f.storage.get = async () => {
    fetched = true;
    throw new Error('Should not download unchanged data.');
  };
  const result = await f.service.status(
    req('/api/apple-sync', 'GET', undefined, {
      Cookie: cookie,
      'If-None-Match': '"apple-' + Date.parse(snapshot.exportedAt) + '"',
    }),
  );
  expect(result.status).toBe(304);
  expect(fetched).toBe(false);
  expect(result.headers.get('set-cookie')).toContain('HttpOnly');
});

import type { Page } from '@playwright/test';
async function display(page: Page) {
  await page.goto('/');
  await expect(page.locator('.clock-digits').first()).toHaveText(/\d/);
}
async function navigate(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name, exact: true })
    .click();
}
function liveSnapshot(title = 'Apple reading time') {
  const date = new Date();
  return parseAppleSnapshot(
    {
      version: 1,
      device: 'Test iPad',
      exportedAt: date.toISOString(),
      reminders: [{ id: 'r1', title, completed: false, due: '', list: 'Apple list' }],
      events: [
        {
          id: 'e1',
          title: 'Apple calendar walk',
          start: '2030-12-12T09:00:00-06:00',
          end: '2030-12-12T10:00:00-06:00',
          calendar: 'Apple calendar',
        },
      ],
    },
    date,
  );
}
test('paired Apple items appear in both widgets and pages with read-only controls', async ({
  page,
}) => {
  const data = liveSnapshot();
  await page.route('**/api/apple-sync', (r) =>
    r.fulfill({ json: { configured: true, paired: true, snapshot: data } }),
  );
  await display(page);
  await expect(page.getByText('Apple reading time', { exact: true })).toBeVisible();
  await page.getByLabel('Quick add task').fill('A local reminder');
  await page.getByLabel('Quick add task').press('Enter');
  await navigate(page, 'Tasks');
  await expect(
    page.getByRole('button', { name: 'Apple reminder: Apple reading time', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Edit Apple reading time', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Edit A local reminder', exact: true }),
  ).toBeVisible();
  await page.evaluate(() => (location.hash = 'Calendar'));
  await expect(page.getByText('Apple calendar walk', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Edit Apple calendar walk', exact: true }),
  ).toHaveCount(0);
});
test('scheduled Apple updates replace snapshots without duplicating local reminders', async ({
  page,
}) => {
  await page.clock.install();
  let reads = 0;
  const original = liveSnapshot(),
    updated = liveSnapshot('Apple reading updated');
  await page.route('**/api/apple-sync', (r) => {
    reads++;
    // WebKit cannot intercept a 304; the service-level test covers that response.
    if (reads > 2)
      return r.fulfill({ json: { configured: true, paired: true, snapshot: updated } });
    return r.fulfill({
      json: { configured: true, paired: true, snapshot: reads === 1 ? original : updated },
    });
  });
  await display(page);
  await expect(page.getByText('Apple reading time', { exact: true })).toBeVisible();
  await page.getByLabel('Quick add task').fill('Keep this local');
  await page.getByLabel('Quick add task').press('Enter');
  await page.clock.fastForward(61000);
  await expect(page.getByText('Apple reading updated', { exact: true })).toBeVisible();
  await expect(page.getByText('Apple reading time', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Keep this local', { exact: true })).toBeVisible();
  await page.clock.fastForward(61000);
  await expect(page.getByText('Apple reading updated', { exact: true })).toHaveCount(1);
  expect(reads).toBeGreaterThanOrEqual(3);
});
test('Apple disconnect clears display copies and stays disconnected after reopening', async ({
  page,
}) => {
  const data = liveSnapshot();
  await page.route('**/api/apple-sync', (r) =>
    r.fulfill({ json: { configured: true, paired: true, snapshot: data } }),
  );
  await display(page);
  await expect(page.getByText('Apple reading time', { exact: true })).toBeVisible();
  await navigate(page, 'Settings');
  await page.getByRole('button', { name: 'Disconnect display', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pair display', exact: true })).toBeVisible();
  await navigate(page, 'Home');
  await expect(page.getByText('Apple reading time', { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.clock-digits')).toBeVisible();
  await expect(page.getByText('Apple reading time', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('homehub-apple-cache-v1'))).toBeNull();
});
test('Apple display pairing uses the session endpoint and does not store its code locally', async ({
  page,
}) => {
  let paired = false;
  const data = liveSnapshot();
  await page.route('**/api/apple-sync', (r) =>
    r.fulfill({ json: { configured: true, paired, snapshot: paired ? data : null } }),
  );
  await page.route('**/api/apple-sync/session', async (r) => {
    const input = r.request().postDataJSON();
    expect(input.code).toBe('a-private-display-code-for-testing');
    paired = true;
    await r.fulfill({ json: { ok: true } });
  });
  await display(page);
  await navigate(page, 'Settings');
  await page.getByLabel('Apple sync pairing code').fill('a-private-display-code-for-testing');
  await page.getByRole('button', { name: 'Pair display', exact: true }).click();
  await expect(page.getByText('Display paired', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(
    'a-private-display-code-for-testing',
  );
});
