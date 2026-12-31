import type { Page } from '@playwright/test';
import { PAGES, pageOf } from '../src/lib/pages';
import { STANDARD, expect, hashOf, loadAudio, openInTab, tab, test } from './fixtures';

// The addresses of the tabs (TICKET-046).

const title = (page: Page) => page.locator('main').getByRole('heading', { level: 2 });
const selected = (page: Page) => page.getByRole('tab', { selected: true });
const session = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null'));

test('each address serves its own title and heading before any script, and opens its tab', async ({ app, request }) => {
  for (const page of PAGES.slice(1)) {
    const html = await (await request.get(page.path)).text();
    expect(html).toContain(`<h1>${page.heading}</h1>`);

    await app.goto(page.path);
    await expect(selected(app)).toHaveText(page.tab!);
    await expect(app).toHaveTitle(page.title);
    // One of each: the app took the place of the served heading.
    await expect(app.getByRole('heading', { level: 1 })).toHaveText([page.heading]);
    await expect(app.getByRole('link', { name: 'How to use Guitar Map' })).toHaveCount(1);
  }
});

test('from the home page on, the address and heading follow the tab, and the title stays', async ({ app }) => {
  await app.goto('/?from=test');
  await expect(app).toHaveURL(/:\d+\/\?from=test$/);
  // Scale last, since it is the tab that is open.
  for (const page of [...PAGES.slice(2), PAGES[1]]) {
    await tab(app, page.tab!).click();
    await expect(app).toHaveURL(new RegExp(`:\\d+${page.path}\\?from=test$`));
    await expect(app.getByRole('heading', { level: 1 })).toHaveText(page.heading);
    await expect(app).toHaveTitle(PAGES[0].title);
  }
  await tab(app, 'practice').click();
  await app.reload();
  await expect(selected(app)).toHaveText('practice');
  await expect(app).toHaveTitle(PAGES[0].title);
});

test('from the address of a tab, a switch brings the title of the app', async ({ app }) => {
  await app.goto('/chord');
  await tab(app, 'identify').click();
  await expect(app).toHaveURL(/\/identify-chords$/);
  await expect(app).toHaveTitle(PAGES[0].title);
});

test('a chord opened from a scale changes the address too', async ({ app }) => {
  await app.getByRole('button', { name: /^ii/ }).first().click();
  await app.getByRole('button', { name: 'Open in Chord tab' }).click();
  await expect(app).toHaveURL(/\/chord$/);
  await expect(app.getByRole('heading', { level: 1 })).toHaveText(pageOf('chord').heading);
});

test('an address brings back the last view of its tab, and keeps the tuning on another', async ({ app }) => {
  await app.getByLabel('Root note').selectOption('G');
  await app.getByLabel('Capo').selectOption('2');
  await expect.poll(async () => (await session(app))?.tuning.capo).toBe(2);
  await app.goto('/scale');
  await expect(title(app)).toContainText('G Major (Ionian)');

  await app.goto('/chord');
  await expect(selected(app)).toHaveText('chord');
  await expect(app.getByLabel('Capo')).toHaveValue('2');
  // The scale is still there, one tab away.
  await tab(app, 'scale').click();
  await expect(title(app)).toContainText('G Major (Ionian)');
});

test('a link beats the address, at startup and in a running tab', async ({ app }) => {
  const link = (content: unknown) => hashOf({ tuning: STANDARD, content });
  await app.goto('about:blank');
  await app.goto(`/scale${link({ kind: 'arpeggio', root: 'A', chord: 'min7' })}`);
  await expect(title(app)).toHaveText('Am7 arpeggio');
  await expect(app).toHaveURL(/\/arpeggio$/);

  await openInTab(app, link({ kind: 'scale', root: 'E', scale: 'Dorian', degree: null }));
  await expect(title(app)).toHaveText('E Dorian');
  await expect(app).toHaveURL(/\/scale$/);
});

test('on a desktop the page never scrolls, and controls that do not fit can be reached', async ({ app }) => {
  for (const [width, height] of [[1920, 950], [1366, 640]]) {
    await app.setViewportSize({ width, height });
    for (const page of PAGES) {
      await app.goto(page.path);
      const size = await app.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
      expect(size, `${page.path} at ${width}x${height}`).toEqual([width, height]);
      await expect(app.getByRole('link', { name: 'Privacy' })).toBeInViewport({ ratio: 1 });
      if (page.tab === 'practice') continue; // no favorites there
      const last = app.getByRole('button', { name: 'Import' });
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport({ ratio: 1 });
    }
  }
});

test('the guide opens from the app, leads to a tab, and fits a phone', async ({ app }) => {
  await app.setViewportSize({ width: 360, height: 740 });
  await app.getByRole('link', { name: 'How to use Guitar Map' }).click();
  await expect(app).toHaveURL(/\/how-to-use$/);
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('How to use Guitar Map');
  expect(await app.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await app.getByRole('link', { name: 'chord finder' }).click();
  await expect(selected(app)).toHaveText('chord');
});

test('the footer leads to the privacy page, and that page back to the app', async ({ app }) => {
  await app.getByRole('link', { name: 'Privacy' }).click();
  await expect(app).toHaveURL(/\/privacy$/);
  await expect(app.getByRole('heading', { level: 1 })).toHaveText('Privacy');
  await app.getByRole('link', { name: '← Guitar Map' }).click();
  await expect(app.getByRole('tab', { selected: true })).toBeVisible();
});

test('the page keeps the promise of the privacy page: no cookies, and nothing from other hosts', async ({ app, context }) => {
  const hosts = new Set<string>();
  app.on('request', (r) => hosts.add(new URL(r.url()).hostname));
  await app.reload();
  await loadAudio(app);
  expect([...hosts]).toEqual(['localhost']);
  expect(await context.cookies()).toEqual([]);
});
