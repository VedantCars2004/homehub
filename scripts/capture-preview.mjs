import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
process.env.PLAYWRIGHT_BROWSERS_PATH = './artifacts/browsers';
const baseURL = process.env.HOMEHUB_PREVIEW_URL || 'http://127.0.0.1:3110';
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({
  viewport: { width: 1194, height: 834 },
  deviceScaleFactor: 1,
  timezoneId: 'America/Chicago',
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(baseURL);
  await page.waitForFunction(() =>
    document.querySelector('.clock-digits')?.textContent?.includes(':'),
  );
  const smoke = await Promise.all(
    [
      '/api/weather?lat=41.75&lon=-88.15&units=fahrenheit',
      '/api/geocode?q=Naperville',
      '/api/news?category=general',
      '/api/stocks?symbols=AAPL',
    ].map(async (endpoint) => {
      const response = await page.request.get(baseURL + endpoint);
      const data = await response.json();
      return {
        endpoint,
        status: response.status(),
        valid: response.ok(),
        count:
          data.items?.length ||
          data.results?.length ||
          data.daily?.time?.length ||
          data.quotes?.length ||
          0,
        configured: data.configured,
        error: data.error,
      };
    }),
  );
  // Wait for either a real forecast or its honest unavailable state; never seed example prices/weather.
  await page.waitForFunction(
    () =>
      document.querySelector('.weather-current') ||
      document.querySelector('.weather-placeholder strong')?.textContent === 'Weather unavailable',
  );
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Home', exact: true }).click();
  mkdirSync('docs/screenshots', { recursive: true });
  mkdirSync('artifacts', { recursive: true });
  await settle();
  await page.screenshot({ path: 'docs/screenshots/home-light.png', fullPage: true });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await settle();
  await page.screenshot({ path: 'docs/screenshots/home-dark.png', fullPage: true });
  await page.getByRole('navigation').getByRole('button', { name: 'Music', exact: true }).click();
  await settle();
  await page.screenshot({ path: 'docs/screenshots/music.png', fullPage: true });
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click();
  await settle();
  await page.screenshot({ path: 'docs/screenshots/settings.png', fullPage: true });
  writeFileSync('artifacts/live-smoke.json', JSON.stringify({ smoke, errors }, null, 2) + '\n');
  console.log(JSON.stringify({ smoke, errors, screenshots: 'docs/screenshots/' }, null, 2));
} finally {
  await browser.close();
}

async function settle() {
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
    await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
  });
}
