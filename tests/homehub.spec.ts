import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import {
  defaults,
  initialState,
  parseSettings,
  parseState,
  safeURL,
  nextAlarm,
  shortcutURL,
  remainingTime,
} from '../lib/model';
const day = '2026-12-11';
const forecast = {
  current: {
    temperature_2m: 38,
    apparent_temperature: 33,
    relative_humidity_2m: 65,
    weather_code: 2,
    wind_speed_10m: 8,
    is_day: 1,
    time: day + 'T09:00',
  },
  daily: {
    time: Array.from({ length: 7 }, (_, i) => `2026-12-${11 + i}`),
    temperature_2m_max: [42, 41, 40, 39, 38, 37, 36],
    temperature_2m_min: [25, 26, 27, 28, 29, 30, 31],
    weather_code: [2, 3, 0, 61, 3, 0, 2],
    sunrise: Array(7).fill(day + 'T07:12'),
    sunset: Array(7).fill(day + 'T16:22'),
    precipitation_probability_max: [5, 10, 15, 70, 10, 0, 15],
  },
  hourly: {
    time: Array.from(
      { length: 72 },
      (_, i) => `2026-12-${11 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`,
    ),
    temperature_2m: Array(72).fill(38),
    weather_code: Array(72).fill(2),
    precipitation_probability: Array(72).fill(5),
  },
  timezone: 'America/Chicago',
  utc_offset_seconds: -21600,
};
async function setup(page: Page) {
  await page.route('**/api/weather?*', (route) => route.fulfill({ json: forecast }));
  await page.route('**/api/news?*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            title: 'Test fixture headline — automated browser verification',
            url: 'https://www.bbc.com/news',
            published: day + 'T08:00:00Z',
            publisher: 'BBC News',
            image: '',
          },
        ],
        source: 'Test fixture',
        fetchedAt: day,
      },
    }),
  );
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open your settings' })).toHaveText(/^[A-Z]$/);
  // Wait for the live clock so assertions cannot inspect the pre-hydration shell.
  await expect(page.locator('.clock-digits').first()).toHaveText(/\d/);
}
async function nav(page: Page, name: string) {
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('button', { name, exact: true })
    .click();
}

test('validated backups reject unsafe URLs and malformed records', () => {
  expect(safeURL('javascript:alert(1)')).toBe('');
  expect(safeURL('https://evil.test', true)).toBe('');
  expect(safeURL('https://music.amazon.com/playlists/test', true)).toContain('music.amazon.com');
  expect(() => parseState({})).toThrow();
  const settings = parseSettings({
    idle: -1,
    slide: 0,
    tickers: ['AAPL', '<script>', 'AAPL'],
    widgets: [{ id: 'photos', visible: true, size: 'large' }, { id: 'photos' }],
    zones: ['Not/AZone'],
  });
  expect(settings.idle).toBe(0);
  expect(settings.slide).toBe(5);
  expect(settings.tickers).toEqual(['AAPL']);
  expect(settings.widgets).toHaveLength(9);
  expect(settings.zones).toEqual([]);
});
test('timestamp timers and alarm URL encoding preserve values', () => {
  expect(
    remainingTime(
      {
        id: 'a',
        label: 'Tea',
        duration: 60000,
        remaining: 60000,
        deadline: 110000,
        finished: false,
      },
      100000,
    ),
  ).toBe(10000);
  const a = {
    id: 'a',
    time: '07:30',
    label: 'Morning & coffee',
    days: [1, 2, 3, 4, 5],
    enabled: true,
    requestedAt: 0,
  };
  const next = nextAlarm(a, new Date('2026-12-11T08:00:00'));
  expect(next?.getDay()).toBe(1);
  const u = new URL(shortcutURL('HomeHub & Alarm', a.time, a.label, a.days));
  expect(u.searchParams.get('name')).toBe('HomeHub & Alarm');
  expect(JSON.parse(u.searchParams.get('text')!)).toEqual({
    time: a.time,
    label: a.label,
    days: a.days,
  });
});

test('dashboard fits iPad landscape, paginates, and navigates', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await setup(page);
  await expect(page.locator('.widget')).toHaveCount(7);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
    true,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `artifacts/screenshots/${testInfo.project.name}-dashboard.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Dashboard page 2' }).click();
  await expect(page.locator('.widget')).toHaveCount(2);
  await expect(page.getByText('Test fixture headline', { exact: false })).toBeVisible();
  await expect(page.getByText('Connect market data in Settings')).toBeVisible();
  expect(errors).toEqual([]);
});

test('task CRUD, priority, due date, completion and undo persist', async ({ page }) => {
  await setup(page);
  await nav(page, 'Tasks');
  await page.getByRole('button', { name: 'New reminder' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Make afternoon tea');
  await dialog.getByLabel('Due date').fill('2020-01-01');
  await dialog.getByLabel('Priority').selectOption('high');
  await dialog.getByLabel('List', { exact: true }).fill('Home');
  await dialog.getByRole('button', { name: 'Save reminder' }).click();
  await expect(page.getByText('Overdue', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Make afternoon tea' }).click();
  await dialog.getByLabel('Title').fill('Make green tea');
  await dialog.getByRole('button', { name: 'Save reminder' }).click();
  await page.reload();
  await expect(page.getByText('Make green tea', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Complete Make green tea' }).click();
  await page.locator('.task-filters').getByRole('button', { name: 'Completed' }).click();
  await page.getByRole('button', { name: 'Undo completion of Make green tea' }).click();
  await page.locator('.task-filters').getByRole('button', { name: 'All reminders' }).click();
  await page.getByRole('button', { name: 'Delete Make green tea' }).click();
  await expect(page.getByText('Make green tea', { exact: true })).toHaveCount(0);
});

test('photo import persists in IndexedDB and bulk deletion removes it', async ({ page }) => {
  await setup(page);
  await nav(page, 'Photos');
  await page.getByLabel('Import photos', { exact: true }).setInputFiles([
    {
      name: 'mountain.jpg',
      mimeType: 'image/jpeg',
      buffer: await (
        await import('node:fs/promises')
      ).readFile(path.join(process.cwd(), 'public/landscape.jpg')),
    },
    {
      name: 'unsupported.heic',
      mimeType: 'image/heic',
      buffer: Buffer.from('not a supported image'),
    },
  ]);
  await expect(page.getByText('1 photo · Private, on this device')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('1 could not be imported');
  await page.reload();
  await expect(page.getByText('1 photo · Private, on this device')).toBeVisible();
  await page.getByRole('button', { name: 'Photo frame', exact: true }).click();
  await expect(page.locator('.frame .photo-current')).toBeVisible();
  await page.keyboard.press('Escape');
  await nav(page, 'Photos');
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: 'Select mountain.jpg', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete 1', exact: true }).click();
  await expect(page.getByText('0 photos · Private, on this device')).toBeVisible();
});

test('calendar local events create, edit and delete', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => (location.hash = 'Calendar'));
  await expect(page.getByRole('heading', { name: 'Your calendar' })).toBeVisible();
  await page.getByRole('button', { name: 'New event', exact: true }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Event name').fill('Coffee with a friend');
  await d.getByLabel('Starts').fill('2030-12-11T09:00');
  await d.getByLabel('Ends').fill('2030-12-11T10:00');
  await d.getByRole('button', { name: 'Save event' }).click();
  await page.reload();
  await expect(page.getByText('Coffee with a friend', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Coffee with a friend' }).first().click();
  await d.getByLabel('Event name').fill('Coffee and a walk');
  await d.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByText('Coffee and a walk', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Coffee and a walk' }).first().click();
  await expect(page.getByText('Coffee and a walk', { exact: true })).toHaveCount(0);
});

test('music validates links and saves an editable playlist', async ({ page }) => {
  await setup(page);
  await nav(page, 'Music');
  await page.getByRole('button', { name: 'Add playlist', exact: true }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Playlist name').fill('Quiet mornings');
  await d.getByLabel('Amazon Music share URL').fill('https://evil.test/playlist');
  await d.getByRole('button', { name: 'Save shortcut' }).click();
  await expect(d.getByRole('alert')).toContainText('Amazon Music');
  await d.getByLabel('Amazon Music share URL').fill('https://music.amazon.com/playlists/test');
  await d.getByRole('button', { name: 'Save shortcut' }).click();
  await expect(
    page.getByRole('link', { name: 'Open Quiet mornings in Amazon Music' }),
  ).toHaveAttribute('href', 'https://music.amazon.com/playlists/test');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quiet mornings' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Quiet mornings' }).click();
  await d.getByLabel('Playlist name').fill('Quiet evenings');
  await d.getByRole('button', { name: 'Save shortcut' }).click();
  await page.getByRole('button', { name: 'Remove Quiet evenings' }).click();
  await expect(page.getByRole('heading', { name: 'Keep your favorites close.' })).toBeVisible();
});

test('timer pause, resume, reload and expiry are timestamp based', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await nav(page, 'Clock');
  await page.getByLabel('Custom timer minutes').fill('0.1');
  await page.getByLabel('Timer label', { exact: true }).fill('Tea');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(2000);
  await page.getByRole('button', { name: 'Pause Tea' }).click();
  const saved = await page.locator('.timer-row>b').textContent();
  await page.clock.fastForward(3000);
  await expect(page.locator('.timer-row>b')).toHaveText(saved!);
  await page.getByRole('button', { name: 'Start Tea' }).click();
  await page.reload();
  await page.clock.fastForward(7000);
  await expect(page.locator('.timer-banner')).toContainText('Tea — time’s up');
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await expect(page.locator('.timer-banner')).toHaveCount(0);
});

test('stopwatch laps and pause persist across reloads', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await nav(page, 'Clock');
  await page.getByRole('tab', { name: 'Stopwatch' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(5000);
  await page.getByRole('button', { name: 'Lap', exact: true }).click();
  await expect(page.getByText('Lap 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const paused = await page.getByRole('timer').textContent();
  await page.reload();
  await page.getByRole('tab', { name: 'Stopwatch' }).click();
  await expect(page.getByRole('timer')).toHaveText(paused!);
  await expect(page.getByText('Lap 1', { exact: true })).toBeVisible();
});

test('alarm bridge encodes JSON and records requests without claiming native sync', async ({
  page,
}) => {
  await setup(page);
  await nav(page, 'Clock');
  await page.getByRole('tab', { name: 'Alarms' }).click();
  await page.getByRole('button', { name: 'New alarm' }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Time', { exact: true }).fill('07:15');
  await d.getByLabel('Label', { exact: true }).fill('Coffee & breakfast');
  await d.getByRole('button', { name: 'Monday', exact: true }).click();
  const link = d.getByRole('link', { name: 'Open Shortcut' });
  const href = await link.getAttribute('href');
  const u = new URL(href!);
  expect(u.protocol).toBe('shortcuts:');
  expect(JSON.parse(u.searchParams.get('text')!)).toEqual({
    time: '07:15',
    label: 'Coffee & breakfast',
    days: [1],
  });
  await link.evaluate((el) =>
    el.addEventListener('click', (e) => e.preventDefault(), { once: true }),
  );
  await link.click();
  await expect(page.getByText('Local request record', { exact: false }).first()).toBeVisible();
  await expect(
    page.getByText('HomeHub cannot read or confirm native alarms.', { exact: false }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Alarms' }).click();
  await expect(page.getByText('Coffee & breakfast', { exact: true })).toBeVisible();
});

test('settings, city search, theme and widget visibility persist', async ({ page }) => {
  await setup(page);
  await nav(page, 'Settings');
  await page.getByLabel('Your name', { exact: true }).fill('Alex');
  await page.getByLabel('timeFormat', { exact: true }).selectOption('24');
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.route('**/api/geocode?*', (r) =>
    r.fulfill({
      json: {
        results: [
          {
            name: 'Chicago',
            region: 'Illinois',
            country: 'United States',
            lat: 41.88,
            lon: -87.63,
          },
        ],
      },
    }),
  );
  await page.getByLabel('Search weather city').fill('Chicago');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('button', { name: 'Chicago Illinois, United States' }).click();
  await page.getByRole('switch', { name: 'Show Monthly calendar' }).click();
  await page.reload();
  await expect(page.getByLabel('Your name', { exact: true })).toHaveValue('Alex');
  await expect(page.getByRole('switch', { name: 'Show Monthly calendar' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await nav(page, 'Home');
  await expect(page.locator('.home-heading h1')).toContainText('Alex');
  await expect(page.locator('.widget-calendar')).toHaveCount(0);
});

test('widget keyboard moves and sizes paginate without overflow', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Edit widgets' }).click();
  const d = page.getByRole('dialog');
  await d.getByRole('button', { name: 'Move Clock & greeting down', exact: true }).click();
  await expect(d.locator('.widget-editor-row').first()).toContainText('Weather forecast');
  await d.getByLabel('Personal photos size', { exact: true }).selectOption('small');
  await d.getByRole('button', { name: 'Done', exact: true }).click();
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
    true,
  );
  await expect(page.locator('.widget-photos')).toHaveClass(/size-small/);
});

test('old HomeHub tasks and settings migrate safely', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('homehub-state-v2')) {
      localStorage.setItem(
        'hub-settings',
        JSON.stringify({
          name: 'Legacy',
          city: 'Naperville',
          lat: 41.75,
          lon: -88.15,
          slide: 15,
          music: 'https://music.amazon.com/playlists/legacy',
        }),
      );
      localStorage.setItem(
        'hub-tasks',
        JSON.stringify([{ id: 'original', text: 'Keep my original reminder', done: false }]),
      );
    }
  });
  await setup(page);
  await expect(page.locator('.home-heading h1')).toContainText('Legacy');
  await nav(page, 'Tasks');
  await expect(page.getByText('Keep my original reminder', { exact: true })).toBeVisible();
  await nav(page, 'Music');
  await expect(
    page.getByRole('link', { name: 'Open Your Amazon Music in Amazon Music' }),
  ).toHaveAttribute('href', 'https://music.amazon.com/playlists/legacy');
});

test.describe('production offline support', () => {
  test.use({ serviceWorkers: 'allow' });
  test('PWA shell opens offline and retains saved reminders', async ({ page, context }) => {
    await setup(page);
    await page.getByLabel('Quick add task').fill('Available offline');
    await page.getByLabel('Quick add task').press('Enter');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.home-heading h1')).toBeVisible();
    await expect(page.getByText('Available offline', { exact: true })).toBeVisible();
    await expect(page.getByText('Offline · saved data')).toBeVisible();
    await nav(page, 'Settings');
    await expect(page.getByLabel('Your name', { exact: true })).toBeVisible();
    await context.setOffline(false);
  });
});

test('idle mode starts after inactivity and a tap returns home', async ({ page }) => {
  await page.clock.install();
  await setup(page);
  await nav(page, 'Settings');
  await page.getByLabel('Idle timeout minutes').fill('1');
  await page.getByLabel('idleMode', { exact: true }).selectOption('bedside');
  await nav(page, 'Home');
  await page.clock.fastForward(61000);
  await expect(page.locator('.bedside')).toBeVisible();
  await page.locator('.bedside').click();
  await expect(page.locator('.home-heading')).toBeVisible();
});

test('phone layout has no horizontal overflow', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `artifacts/screenshots/${testInfo.project.name}-phone.png`,
    fullPage: true,
  });
  await nav(page, 'Settings');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('weather renders hourly and seven-day details and handles refresh errors', async ({
  page,
}) => {
  await setup(page);
  await page.getByRole('button', { name: 'Open weather forecast' }).click();
  await expect(page.getByRole('heading', { name: 'The next seven days' })).toBeVisible();
  await expect(page.locator('.daily-forecast>div')).toHaveCount(7);
  await expect(page.getByText('Humidity', { exact: true })).toBeVisible();
  await page.route('**/api/weather?*', (r) =>
    r.fulfill({ status: 502, json: { error: 'Provider test outage' } }),
  );
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByText('Provider test outage Showing saved weather.')).toBeVisible();
  await expect(page.locator('.weather-big')).toHaveText('38°');
});

test('API routes validate parameters and do not expose configuration secrets', async ({
  request,
}) => {
  expect((await request.get('/api/weather?lat=200&lon=1&units=celsius')).status()).toBe(400);
  expect((await request.get('/api/geocode?q=x')).status()).toBe(400);
  expect((await request.get('/api/news?category=untrusted')).status()).toBe(400);
  expect((await request.get('/api/stocks?symbols=INVALID!')).status()).toBe(400);
  const res = await request.get('/api/stocks?symbols=AAPL');
  expect(res.ok()).toBe(true);
  const json = await res.json();
  expect(json.configured).toBe(false);
  expect(json.quotes).toEqual([]);
  expect(await res.text()).not.toContain('apikey=');
});

test('backup import, export and explicit deletion preserve the right data', async ({ page }) => {
  await setup(page);
  await nav(page, 'Settings');
  const backup = {
    ...initialState,
    settings: { ...defaults, name: 'Restored Home' },
    tasks: [
      {
        id: 'restore-task',
        text: 'From my backup',
        done: false,
        due: '',
        priority: 'high',
        list: 'Home',
      },
    ],
  };
  page.once('dialog', (d) => d.accept());
  await page.getByLabel('Import HomeHub backup').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByLabel('Your name', { exact: true })).toHaveValue('Restored Home');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^homehub-backup-.*\.json$/);
  await page.reload();
  await nav(page, 'Tasks');
  await expect(page.getByText('From my backup', { exact: true })).toBeVisible();
  await nav(page, 'Settings');
  await page.getByText('Clear all local HomeHub data', { exact: true }).click();
  const remove = page.getByRole('button', { name: 'Delete all local data', exact: true });
  await expect(remove).toBeDisabled();
  await page.getByLabel('Type DELETE to clear local data').fill('DELETE');
  await remove.click();
  await expect(page.getByRole('status')).toHaveText('Local HomeHub data cleared.');
  await page.reload();
  await expect(page.getByLabel('Your name', { exact: true })).toHaveValue('Vedant');
  await nav(page, 'Tasks');
  await expect(page.getByText('From my backup', { exact: true })).toHaveCount(0);
});

test('invalid persisted state is preserved until explicit backup recovery', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('homehub-state-v2', 'invalid JSON to recover');
      sessionStorage.setItem('seeded', 'true');
    }
  });
  await setup(page);
  await expect(page.locator('.storage-warning')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('homehub-state-v2'))).toBe(
    'invalid JSON to recover',
  );
  await nav(page, 'Settings');
  page.once('dialog', (d) => d.accept());
  await page.getByLabel('Import HomeHub backup').setInputFiles({
    name: 'recovery.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ ...initialState, settings: { ...defaults, name: 'Recovered' } }),
    ),
  });
  await expect(page.locator('.storage-warning')).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Your name', { exact: true })).toHaveValue('Recovered');
});

test('calendar includes all dates in a six-week month without clipping', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-11T12:00:00-06:00') });
  await setup(page);
  await page
    .locator('.widget-calendar')
    .getByRole('button', { name: 'Next month', exact: true })
    .click();
  await expect(page.locator('.widget-calendar .month-name')).toContainText('January');
  // Inspect every date rectangle; rendered-but-clipped dates must count as failures.
  expect(
    await page.locator('.widget-calendar').evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('.month-grid button')].every((b) => {
        const r = b.getBoundingClientRect();
        return r.bottom <= box.bottom && r.top >= box.top;
      });
    }),
  ).toBe(true);
});

test('smaller landscape iPad fits without document scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await setup(page);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollHeight <= innerHeight &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('dark theme applies readable foreground colors to inherited headings', async ({ page }) => {
  await setup(page);
  const toggle = page.getByRole('button', { name: 'Switch to dark theme' });
  if (await toggle.count()) await toggle.click();
  await expect(page.locator('.app')).toHaveClass(/theme-dark/);
  const colors = await page.evaluate(() => ({
    heading: getComputedStyle(document.querySelector('.home-heading h1')!).color,
    clock: getComputedStyle(document.querySelector('.clock-digits')!).color,
  }));
  expect(colors.heading).toBe(colors.clock);
  expect(colors.heading).not.toBe('rgb(38, 53, 66)');
});

test('analog clock keeps its hour markers centered on its face', async ({ page }) => {
  await setup(page);
  await nav(page, 'Settings');
  await page.getByLabel('clockStyle', { exact: true }).selectOption('analog');
  await nav(page, 'Home');
  await expect(page.locator('.analog-clock')).toBeVisible();
  expect(
    await page.locator('.analog-clock').evaluate((el) => {
      const face = el.getBoundingClientRect(),
        x = (face.left + face.right) / 2,
        y = (face.top + face.bottom) / 2;
      return [...el.querySelectorAll('.hour-mark')].every((mark) => {
        const r = mark.getBoundingClientRect();
        return Math.abs((r.left + r.right) / 2 - x) < 2 && Math.abs((r.top + r.bottom) / 2 - y) < 2;
      });
    }),
  ).toBe(true);
});

test('first render hydrates cleanly across server and device time zones', async ({ browser }) => {
  const context = await browser.newContext({
    timezoneId: 'Asia/Tokyo',
    viewport: { width: 1194, height: 834 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await setup(page);
    await expect(page.locator('.home-heading')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
