import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('guitar-map/v1'));
/** The saved lists, parsed: an import may write the same fields in another order. */
const stored = async (page: Page) => JSON.parse((await saved(page))!);
const favorites = async (page: Page) => (await stored(page)).favorites;
const save = (page: Page) => page.getByRole('button', { name: '★ Save this view' });
const exportButton = (page: Page) => page.getByRole('button', { name: 'Export', exact: true });
const status = (page: Page) => page.getByRole('status');

/** Chooses a file the way a person does, through the Import button. */
async function choose(page: Page, content: string | Buffer) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await (await chooser).setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(content) });
}

const STRINGS = [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([note, octave]) => ({ note, octave }));
const favorite = (id: string) => ({
  id,
  name: `Favorite ${id}`,
  tuning: { name: 'Standard', strings: STRINGS },
  content: { kind: 'arpeggio', root: 'F♯', chord: 'min7' },
});
const file = (over: object) =>
  JSON.stringify({ app: 'guitar-map', version: 1, favorites: [], customTunings: [], ...over });

test('a backup moves favorites and tunings to another browser, and adds nothing the second time', async ({ app, browser }) => {
  await expect(exportButton(app)).toBeDisabled();
  await app.getByLabel('Root note').selectOption('G');
  await save(app).click();
  await expect(exportButton(app)).toBeEnabled();
  await app.getByText(/^Customise strings/).click();
  await app.getByLabel('String 1 note').selectOption('E♭');
  await app.getByLabel('Root note').selectOption('A');
  await save(app).click();
  await expect.poll(async () => (await favorites(app)).length).toBe(2);
  const original = await stored(app);

  const today = () => app.evaluate(() => new Date().toLocaleDateString('sv')); // YYYY-MM-DD
  const days = [await today()];
  const [download] = await Promise.all([app.waitForEvent('download'), exportButton(app).click()]);
  days.push(await today()); // the test may run over midnight
  expect(days.map((day) => `guitar-map-backup-${day}.json`)).toContain(download.suggestedFilename());
  const backup = await readFile(await download.path());

  const context = await browser.newContext();
  const other = await context.newPage();
  await other.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await other.goto('/');
  await choose(other, backup);
  await expect(status(other)).toHaveText('Added 2 favorites and 1 tuning.');
  await expect.poll(() => stored(other)).toEqual(original);
  // Playwright fires `change` regardless; a person choosing the same file needs the input emptied.
  const input = other.getByLabel('Backup file to import');
  await expect(input).toHaveValue('');

  await choose(other, backup);
  await expect(status(other)).toHaveText('Added 0 favorites and 0 tunings. 3 were already here.');
  expect(await stored(other)).toEqual(original);

  await other.reload();
  expect(await stored(other)).toEqual(original);
  await other.getByTitle('Load this view').filter({ hasText: 'G Major' }).click();
  await expect(other.locator('main').getByRole('heading', { level: 2 })).toHaveText('G Major (Ionian)');

  // Tunings alone are worth a backup too.
  for (let left = 2; left > 0; left--) await other.getByRole('button', { name: /^Delete / }).first().click();
  await expect(other.getByText(/^Nothing saved yet/)).toBeVisible();
  await expect(exportButton(other)).toBeEnabled();
  await context.close();
});

test('good entries are imported past a corrupt one, and an unusable file changes nothing', async ({ app }) => {
  await choose(app, file({ favorites: [favorite('a'), { ...favorite('bad'), content: null }, favorite('b')] }));
  await expect(status(app)).toHaveText('Added 2 favorites and 0 tunings. 1 could not be read.');
  await expect.poll(() => favorites(app)).toEqual([favorite('a'), favorite('b')]);

  const before = await saved(app);
  const notBackup = '⚠ This file is not a Guitar Map backup, or it comes from a newer version.';
  const tooLarge = '⚠ This file is too large. The limit is 5 MB.';
  const good = file({ favorites: [favorite('c')] });
  /** Spaces after the JSON are valid, so only the size can make this file fail. */
  const goodOfSize = (bytes: number) => good + ' '.repeat(bytes - Buffer.byteLength(good));
  const LIMIT = 5 * 1024 * 1024;
  const refused: [string, string][] = [
    ['not JSON', notBackup],
    [goodOfSize(LIMIT + 1), tooLarge],
    [file({ app: 'piano-map', favorites: [favorite('c')] }), notBackup],
    // Alternating the messages shows that each file gets its own answer.
    [goodOfSize(LIMIT + 1), tooLarge],
    [file({ version: 2, favorites: [favorite('c')] }), notBackup],
    [goodOfSize(LIMIT + 1), tooLarge],
    ['', notBackup],
  ];
  for (const [content, message] of refused) {
    await choose(app, content);
    await expect(status(app)).toHaveText(message);
    expect(await saved(app)).toBe(before);
    await expect(app.getByLabel('Backup file to import')).toHaveValue('');
  }

  // A file the browser cannot read is reported too (the page is reloaded to undo the stub).
  await app.evaluate(() => {
    Blob.prototype.text = () => Promise.reject(new DOMException('gone', 'NotReadableError'));
  });
  await choose(app, good);
  await expect(status(app)).toHaveText('⚠ This file could not be read.');
  await expect(app.getByLabel('Backup file to import')).toHaveValue('');
  expect(await saved(app)).toBe(before);
  await app.reload();

  // Exactly 5 MB is still allowed.
  await choose(app, goodOfSize(LIMIT));
  await expect(status(app)).toHaveText('Added 1 favorite and 0 tunings.');
});

test('an import over the soft cap adds everything and warns', async ({ app }) => {
  await choose(app, file({ favorites: Array.from({ length: 51 }, (_, i) => favorite(`f${i}`)) }));
  await expect(status(app)).toHaveText([
    'Added 51 favorites and 0 tunings.',
    '⚠ You have 51 favorites — over the 50 suggested. Consider deleting a few.',
  ]);
  await expect.poll(async () => (await favorites(app)).length).toBe(51);
});
