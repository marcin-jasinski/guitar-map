import type { BrowserContext, Page, Route } from '@playwright/test';
import { join } from 'node:path';
import { createServer } from 'vite';
import { dot, expect, loadAudio, played, test } from './fixtures';

// The service worker (TICKET-044). The other specs block it, see playwright.config.ts.
test.use({ serviceWorkers: 'allow' });

/** The worker takes the page over only once the whole app is stored. */
const controlled = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null);

async function playsANote(page: Page) {
  await loadAudio(page);
  await dot(page, 'string 1 fret 5').click();
  await expect.poll(async () => (await played(page)).length).toBeGreaterThan(0);
}

test('the tab of the first visit plays offline, without a reload', async ({ app, context }) => {
  await controlled(app);
  await context.setOffline(true);
  await playsANote(app);
});

test('after one visit the app loads and plays offline', async ({ app, context }) => {
  await controlled(app);
  await context.setOffline(true);
  await app.reload();
  await expect(app.getByRole('heading', { name: 'Guitar Map' })).toBeVisible();
  await playsANote(app);
});

/** Reloads with every request for the page itself given to `answer`: the saved copy must show. */
async function opensSavedCopy(app: Page, context: BrowserContext, answer: (route: Route) => unknown) {
  await controlled(app);
  let asked = 0;
  // Not app.route, which does not see the worker's own requests.
  await context.route((url) => url.pathname === '/', (route) => {
    asked++;
    return answer(route);
  });
  await app.reload();
  await expect(app.getByRole('heading', { name: 'Guitar Map' })).toBeVisible({ timeout: 10_000 });
  expect(asked).toBeGreaterThan(0);
}

// Two tests, because while one request for an address is held, the next one for it waits as well.
test('a page that never arrives gives way to the saved copy', async ({ app, context }) => {
  await opensSavedCopy(app, context, () => {});
});

test('a server error gives way to the saved copy', async ({ app, context }) => {
  await opensSavedCopy(app, context, (route) => route.fulfill({ status: 503 }));
});

test('the production app registers a service worker, the dev server none', async ({ page }, testInfo) => {
  await page.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  // What analytics loads in development, from the internet.
  await page.route('https://va.vercel-scripts.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.addInitScript(() => {
    const w = window as unknown as { __registered: number };
    w.__registered = 0;
    const register = navigator.serviceWorker.register;
    navigator.serviceWorker.register = function (...args) {
      w.__registered++;
      return register.apply(this, args);
    };
  });
  const registered = () => page.evaluate(() => (window as unknown as { __registered: number }).__registered);
  const heading = page.getByRole('heading', { name: 'Guitar Map' });

  const server = await createServer({
    root: join(import.meta.dirname, '..'),
    cacheDir: testInfo.outputPath('vite'),
    server: { port: 4181, strictPort: false },
    logLevel: 'error',
  });
  try {
    await server.listen();
    // Waits for `load`, whose handler would register the worker.
    await page.goto(server.resolvedUrls!.local[0]);
    await expect(heading).toBeVisible();
    expect(await registered()).toBe(0);
  } finally {
    await server.close();
  }

  await page.goto('/');
  await expect(heading).toBeVisible();
  await expect.poll(registered).toBe(1);
});
