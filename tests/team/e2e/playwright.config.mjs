import { defineConfig } from '@playwright/test';

// One worker: the use cases share one seeded company, and some specs reset the system.
export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: process.env.PW_REPORT_DIR ?? 'playwright-report', open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL_UI ?? 'http://localhost:3000',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Section 4: with ZAP_PROXY set, all browser traffic goes through OWASP ZAP (passive scan).
    ...(process.env.ZAP_PROXY ? { proxy: { server: process.env.ZAP_PROXY }, ignoreHTTPSErrors: true } : {}),
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
