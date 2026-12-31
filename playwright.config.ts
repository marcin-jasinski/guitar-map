import { defineConfig, devices } from '@playwright/test'

const PORT = 4180

/** Browser tests run against the production build, which is what users get. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0, // a flaky test is a defect to fix, not to hide
  timeout: 20_000,
  reporter: 'line',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1600, height: 1000 },
    trace: 'retain-on-failure',
    // A page's requests that a worker answers escape page.route; only offline.spec.ts allows one (TICKET-044).
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false, // never test a stale build
    timeout: 60_000,
  },
})
