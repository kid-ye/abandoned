import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/warmup.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 }, // dev server: first navigations to a route can take several seconds
  retries: 1, // outside services are faked (e2e/fixtures.ts); the retry only covers map rendering timing
  use: { baseURL: 'http://localhost:3100', trace: 'retain-on-failure' },
  // Tests run against a production build on its own port (fast, like real users; the dev server on 3000 stays free).
  webServer: { command: 'npm run build:test && npm run start:test', url: 'http://localhost:3100', reuseExistingServer: false, timeout: 400_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
