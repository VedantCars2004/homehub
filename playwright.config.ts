import { defineConfig, devices } from '@playwright/test';
process.env.PLAYWRIGHT_BROWSERS_PATH = './artifacts/browsers';
export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    serviceWorkers: 'block',
    timezoneId: 'America/Chicago',
    baseURL: 'http://127.0.0.1:3100',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium-ipad',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        viewport: { width: 1194, height: 834 },
      },
    },
    {
      name: 'webkit-ipad',
      use: { ...devices['Desktop Safari'], viewport: { width: 1194, height: 834 }, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100',
    reuseExistingServer: false,
    timeout: 120000,
    env: { ALPHA_VANTAGE_API_KEY: '' },
  },
});
