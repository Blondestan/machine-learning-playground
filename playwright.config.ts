import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const PAGE = 'http://127.0.0.1:4173';
const STORE = 'http://127.0.0.1:8787';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  workers: 2,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    viewport: { width: 800, height: 520 },
    baseURL: PAGE,
    launchOptions: {
      // Lets a machine without Playwright's own download use the browser it has.
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: [
    {
      command: 'npm run build -- --outDir test-results/site && npm run preview -- --outDir test-results/site',
      env: { VITE_STORE_URL: STORE },
      url: PAGE,
      reuseExistingServer: false,
    },
    {
      // The real store, with an empty database for every run.
      command: `npx wrangler dev --port 8787 --var ALLOWED_ORIGIN:${PAGE} --persist-to ${mkdtempSync(join(tmpdir(), 'store-'))}`,
      env: { WRANGLER_SEND_METRICS: 'false' },
      port: 8787,
      reuseExistingServer: false,
    },
  ],
});
