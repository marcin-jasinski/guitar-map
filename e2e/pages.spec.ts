import type { Page } from '@playwright/test';
import { PAGES, aboutHtml, pageOf } from '../src/lib/pages';
import { STANDARD, expect, hashOf, loadAudio, openInTab, tab, test } from './fixtures';

// The addresses of the tabs (TICKET-046).

const title = (page: Page) => page.locator('main').getByRole('heading', { level: 2 });
const selected = (page: Page) => page.getByRole('tab', { selected: true });
const session = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null'));

test('each address serves its own text before any script and opens its tab', async ({ app, request }) => {
  for (const page of PAGES.slice(1)) {
    const html = await (await request.get(page.path)).text();
    expect(html).toContain(aboutHtml(page));

    await app.goto(page.path);
    await expect(selected(app)).toHaveText(page.tab!);
    await expect(app).toHaveTitle(page.title);
    // One of each: the app took the place of the served text.
    await expect(app.getByRole('heading', { level: 1 })).toHaveText([page.heading]);
    await expect(app.locator('.about')).toHaveCount(1);
  }
});

test('on the address of a tab, the address, title and text follow the tab, and a refresh stays there', async ({ app }) => {
  await app.goto('/scale?from=test');
  await app.getByLabel('Root note').selectOption('G');
  await tab(app, 'identify').click();
  const page = pageOf('identify');
  await expect(app).toHaveURL(/\/identify-chords\?from=test$/);
  await expect(app).toHaveTitle(page.title);
  await expect(app.getByRole('heading', { level: 1 })).toHaveText(page.heading);
  await expect(app.locator('.about')).toContainText(page.sections[0].heading);

  await tab(app, 'practice').click();
  await expect(app).toHaveURL(/\/practice\?from=test$/);
  await app.reload();
  await expect(selected(app)).toHaveText('practice');
});

test('the home address stays, whatever the tab', async ({ app }) => {
  await tab(app, 'chord').click();
  await expect(selected(app)).toHaveText('chord');
  await expect(app).toHaveURL(/:\d+\/$/);
  await expect(app).toHaveTitle(PAGES[0].title);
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

test('the text below the app does not widen a phone screen', async ({ app }) => {
  await app.setViewportSize({ width: 360, height: 740 });
  for (const page of PAGES) {
    await app.goto(page.path);
    await expect(app.locator('.about')).toBeVisible();
    expect(await app.evaluate(() => document.documentElement.scrollWidth), page.path).toBeLessThanOrEqual(360);
  }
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
