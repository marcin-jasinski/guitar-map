import type { Page } from '@playwright/test';
import { clickCell, dot, drag, expect, loadAudio, neck, played, tab, test } from './fixtures';

const lefty = (page: Page) => page.getByLabel('Left-handed neck');
const fretNumber = (page: Page, fret: number) => neck(page).getByText(String(fret), { exact: true });
const left = async (page: Page, fret: number) => (await fretNumber(page, fret).boundingBox())!.x;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Takes the focus off the checkbox, which keeps the arrow keys to itself. */
const leaveControls = (page: Page) => page.getByRole('heading', { name: 'Guitar Map' }).click();

test('the checkbox mirrors every tab, and clicks, drags and arrows follow the screen', async ({ app }) => {
  await loadAudio(app);
  const frets = (range: string) => expect(app.getByText(`frets ${range}`, { exact: true })).toBeVisible();
  /** Where the window starts on the screen: its leftmost highlighted fret number. */
  const windowLeft = () =>
    neck(app).locator('.fretnum.on').evaluateAll((els) => Math.min(...els.map((el) => el.getBoundingClientRect().x)));
  /** Steps with the control, and expects the window there and further right, or left. */
  const steps = async (go: () => Promise<void>, range: string, way: 1 | -1) => {
    const before = await windowLeft();
    await go();
    await frets(range);
    expect(Math.sign((await windowLeft()) - before)).toBe(way);
  };

  await expect(button(app, 'lower frets')).toHaveText('◄');
  await expect(button(app, 'higher frets')).toHaveText('►');
  await steps(() => app.keyboard.press('ArrowRight'), '6–10', 1);
  await steps(() => button(app, 'lower frets').click(), '5–9', -1);
  await steps(() => button(app, 'higher frets').click(), '6–10', 1);
  await steps(() => app.keyboard.press('ArrowLeft'), '5–9', -1);

  await lefty(app).check();
  await leaveControls(app);
  await expect(button(app, 'higher frets')).toHaveText('◄');
  await expect(button(app, 'lower frets')).toHaveText('►');
  await steps(() => app.keyboard.press('ArrowRight'), '4–8', 1);
  await steps(() => app.keyboard.press('ArrowLeft'), '5–9', -1);
  await steps(() => button(app, 'lower frets').click(), '4–8', 1);
  await steps(() => button(app, 'higher frets').click(), '5–9', -1);

  await dot(app, 'string 1 fret 5').click();
  await expect.poll(async () => (await played(app)).length).toBe(1);
  // A4 is a whole tone above the nearest sample, G4.
  await expect.poll(async () => (await played(app))[0].rate).toBeCloseTo(2 ** (2 / 12), 3);
  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(app.getByText('Showing strings 2–4, frets 5–8.')).toBeVisible();
  await app.keyboard.press('Escape');
  await fretNumber(app, 14).click();
  await frets('12–16');

  // Through a list, → and ► are still "next".
  await button(app, 'Octaves').click();
  await button(app, 'Next').click();
  await expect(app.getByText(/^Root 2 of/)).toBeVisible();
  await app.keyboard.press('ArrowRight');
  await expect(app.getByText(/^Root 3 of/)).toBeVisible();
  // And ← and ◄ still "previous".
  await app.keyboard.press('ArrowLeft');
  await expect(app.getByText(/^Root 2 of/)).toBeVisible();
  await button(app, 'Previous').click();
  await expect(app.getByText(/^Root 1 of/)).toBeVisible();
  await button(app, 'Next').click();
  await app.keyboard.press('ArrowRight');
  await expect(app.getByText(/^Root 3 of/)).toBeVisible();
  await tab(app, 'chord').click();
  await button(app, 'Voicings').click();
  await expect(app.getByText(/^Shape 3 of/)).toBeVisible(); // the step is shared by the tabs
  await button(app, 'Next').click();
  await expect(app.getByText(/^Shape 4 of/)).toBeVisible();
  await app.keyboard.press('ArrowRight');
  await expect(app.getByText(/^Shape 5 of/)).toBeVisible();

  for (const name of ['scale', 'chord', 'arpeggio', 'progression', 'identify', 'practice']) {
    await tab(app, name).click();
    await expect(tab(app, name)).toHaveAttribute('aria-selected', 'true');
    await expect(lefty(app)).toBeChecked();
    expect(await left(app, 0), name).toBeGreaterThan(await left(app, 24));
  }

  // On Identify a click is read from its position alone.
  await tab(app, 'identify').click();
  await clickCell(app, 6, 12, true);
  await expect(app.getByLabel('String 6 fret', { exact: true })).toHaveValue('12');
});

test('the setting survives a refresh, and favorites, links, the session and a backup neither hold nor change it', async ({ app }) => {
  const store = () => app.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/v1')!));
  const favorites = app.getByTitle('Load this view');
  const heading = app.locator('main').getByRole('heading', { level: 2 });
  const save = button(app, '★ Save this view');

  await save.click(); // saved right-handed
  await lefty(app).check();
  await app.getByLabel('Root note').selectOption('G');
  await save.click(); // saved left-handed
  await expect.poll(async () => (await store()).settings).toEqual({ lefty: true });
  expect(JSON.stringify((await store()).favorites)).not.toContain('lefty');

  await favorites.first().click();
  await expect(heading).toHaveText('C Major (Ionian)');
  await expect(lefty(app)).toBeChecked();

  const session = () => app.evaluate(() => localStorage.getItem('guitar-map/session') ?? '');
  await expect.poll(session).toContain('"root":"C"');
  expect(await session()).not.toContain('lefty');

  // Without a clipboard the link is shown.
  await app.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
  await button(app, 'Copy link').click();
  const link = await app.getByLabel('Link to this view').inputValue();
  const view = Buffer.from(link.split('#v1=')[1], 'base64url').toString('utf8');
  expect(view).toContain('"kind":"scale"');
  expect(view).not.toContain('lefty');

  const [first] = (await store()).favorites;
  const backup = { app: 'guitar-map', version: 1, favorites: [{ ...first, id: 'other' }], customTunings: [], settings: { lefty: false } };
  await app.getByLabel('Backup file to import').setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(app.getByText('Added 1 favorite and 0 tunings.')).toBeVisible();
  await expect(lefty(app)).toBeChecked();
  await expect.poll(async () => (await store()).favorites.length).toBe(3);

  await app.reload();
  await expect(lefty(app)).toBeChecked();
  expect(await left(app, 0)).toBeGreaterThan(await left(app, 24));

  await lefty(app).uncheck();
  await favorites.nth(1).click();
  await expect(heading).toHaveText('G Major (Ionian)');
  await expect(lefty(app)).not.toBeChecked();
  expect(await left(app, 0)).toBeLessThan(await left(app, 24));
  await expect.poll(async () => (await store()).settings).toEqual({ lefty: false });
  await app.reload();
  await expect(lefty(app)).not.toBeChecked();
});

test('a neck wider than the screen starts at its nut', async ({ app }) => {
  // Tall, so that the neck and the checkbox are on the screen together.
  await app.setViewportSize({ width: 700, height: 2400 });
  const atNut = async () => {
    await expect(fretNumber(app, 0)).toBeInViewport();
    await expect(fretNumber(app, 24)).not.toBeInViewport();
  };
  await atNut();
  await lefty(app).check();
  await atNut();
  await tab(app, 'progression').click(); // a neck mounted anew
  await atNut();
  await app.reload();
  await atNut();
  await lefty(app).uncheck();
  await atNut();
});
