import type { Page } from '@playwright/test';
import { STANDARD, dot, drag, expect, hashOf, loadAudio, neck, openInTab, played, tab, test } from './fixtures';

const capo = (page: Page) => page.getByLabel('Capo', { exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);

test('a capo moves the sound and the shapes, stays on through every tuning change, and is saved with a favorite', async ({ app }) => {
  const preset = app.getByLabel('Tuning preset');
  const load = app.getByTitle('Load this view');
  const bar = (n: number) => neck(app).getByText(`Capo ${n}`, { exact: true });

  await loadAudio(app);
  await tab(app, 'chord').click();
  await app.getByLabel('Chord 1 root').selectOption('A');
  await capo(app).selectOption('2');
  await expect(bar(2)).toBeVisible();
  // The frets keep the numbers they have on the guitar.
  await expect(neck(app).locator('.fretnum')).toHaveText(Array.from({ length: 23 }, (_, f) => String(f + 2)));
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('A · G shape, capo 2');
  await expect(app.getByText('5-4-2-2-2-5', { exact: true })).toBeVisible();

  // The favorite brings the capo back, and the tuning list stays as it was.
  const tunings = await preset.locator('option').allTextContents();
  await button(app, '★ Save this view').click();
  await capo(app).selectOption('None');
  await expect(neck(app).getByText(/^Capo/)).toHaveCount(0);
  await button(app, '★ Save this view').click();
  await load.first().click();
  await expect(capo(app)).toHaveValue('2');
  await expect(app.getByText('5-4-2-2-2-5', { exact: true })).toBeVisible();
  await expect(preset).toHaveValue('Standard');
  expect(await preset.locator('option').allTextContents()).toEqual(tunings);
  const { favorites, customTunings } = await stored(app, 'guitar-map/v1');
  expect(favorites.map((f: { tuning: object }) => f.tuning)).toEqual([{ ...STANDARD, capo: 2 }, STANDARD]);
  expect(customTunings).toEqual([]);
  // One saved without a capo takes it off.
  await load.nth(1).click();
  await expect(capo(app)).toHaveValue('0');

  // The open low E sounds F♯2, a semitone below the nearest sample, G2.
  await tab(app, 'identify').click();
  await capo(app).selectOption('2');
  await button(app, 'Clear').click();
  await app.getByLabel('String 6 fret', { exact: true }).selectOption('0');
  await button(app, '▶ Play').click();
  await expect.poll(async () => (await played(app)).length).toBe(1);
  await expect.poll(async () => (await played(app))[0].rate).toBeCloseTo(2 ** (-1 / 12), 3);

  // Drawn on the whole neck it sounds the same. G major has that F♯.
  await tab(app, 'scale').click();
  await app.getByLabel('Root note').selectOption('G');
  await button(app, 'Whole neck').click();
  await dot(app, 'open string 6').click();
  await expect.poll(async () => (await played(app)).length).toBe(2);
  await expect.poll(async () => (await played(app))[1].rate).toBeCloseTo(2 ** (-1 / 12), 3);

  // The control is on every tab, with the same capo.
  for (const name of ['scale', 'chord', 'arpeggio', 'progression', 'identify', 'practice']) {
    await tab(app, name).click();
    await expect(tab(app, name)).toHaveAttribute('aria-selected', 'true');
    await expect(capo(app), name).toHaveValue('2');
  }

  await tab(app, 'scale').click();
  await app.getByText(/^Customise strings/).click();
  const keepsCapo = async (strings: number) => {
    await expect(app.getByText(`Customise strings (${strings})`)).toBeVisible();
    await expect(capo(app)).toHaveValue('2');
    await expect(bar(2)).toBeVisible();
  };
  await preset.selectOption('DADGAD');
  await expect(preset).toHaveValue('DADGAD');
  await keepsCapo(6);
  await app.getByLabel('String 1 note').selectOption('C');
  await expect(preset).toHaveValue('D A D G A C');
  await keepsCapo(6);
  await button(app, '+ Add lower string').click();
  await keepsCapo(7);
  await button(app, 'Remove string 7').click();
  await keepsCapo(6);
  await app.getByLabel('Tuning name').fill('Mine');
  await button(app, 'Save tuning').click();
  await expect(preset).toHaveValue('Mine');
  await keepsCapo(6);
  const [saved] = (await stored(app, 'guitar-map/v1')).customTunings;
  expect(saved).toMatchObject({ name: 'Mine' });
  expect(saved).not.toHaveProperty('capo');
});

test('another capo leaves the window on its frets, or clear of the capo, starts the step over and clears a dragged region, as another string count does, whatever tab is open', async ({ app }) => {
  const heading = app.locator('main').getByRole('heading', { level: 2 });
  const region = app.getByText(/^Showing strings/);
  const frets = (range: string) => app.getByText(`frets ${range}`, { exact: true });

  for (const name of ['progression', 'identify', 'practice']) {
    await openInTab(app, hashOf({
      tuning: STANDARD,
      content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
      window: { startFret: 20, width: 5 },
      labelMode: 'names',
      display: { mode: 'position', octaves: 1, anchor: 2 },
    }));
    await expect(frets('20–24')).toBeVisible();
    await drag(app, 'string 4 fret 21', 'string 2 fret 22');
    await expect(region).toBeVisible();
    await tab(app, name).click();
    await capo(app).selectOption('5');
    await tab(app, 'scale').click();
    await expect(region).toBeHidden();
    await expect(frets('20–24'), name).toBeVisible();
    await button(app, 'Octaves').click();
    await expect(app.getByText(/^Root 1 of/), name).toBeVisible();
    await button(app, 'Position').click();
  }

  // Practice keeps the scale beneath it, so this is the view a refresh has to bring back.
  await capo(app).selectOption('None');
  await expect(frets('20–24')).toBeVisible();
  await tab(app, 'practice').click();
  await capo(app).selectOption('5');
  await expect
    .poll(() => stored(app, 'guitar-map/session'))
    .toMatchObject({ tuning: { capo: 5 }, window: { startFret: 15, width: 5 } });
  await app.reload(); // stays on Practice (TICKET-046)
  await tab(app, 'scale').click();
  await expect(heading).toHaveText('C Major (Ionian) · G shape, capo 5');
  await expect(capo(app)).toHaveValue('5');
  await expect(frets('20–24')).toBeVisible();
  // The window can be stepped no higher than the last fret left.
  await button(app, 'higher frets').click();
  await expect(frets('20–24')).toBeVisible();

  // On the tab with the region itself. Another tuning with the same capo leaves the region alone.
  await drag(app, 'string 4 fret 21', 'string 2 fret 22');
  await expect(region).toBeVisible();
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await expect(region).toBeVisible();
  await capo(app).selectOption('None');
  await expect(region).toBeHidden();
  // Another string count clears it with the same capo: its strings may be gone.
  await drag(app, 'string 2 fret 20', 'string 1 fret 24');
  await expect(region).toBeVisible();
  await app.getByLabel('Tuning preset').selectOption('Bass — standard');
  await expect(region).toBeHidden();

  // A window behind the capo moves just clear of it, and stays there when the capo comes off.
  for (let i = 0; i < 18; i++) await button(app, 'lower frets').click();
  await expect(frets('2–6')).toBeVisible();
  await capo(app).selectOption('5');
  await expect(frets('5–9')).toBeVisible();
  await capo(app).selectOption('None');
  await expect(frets('5–9')).toBeVisible();

  // The Progression tab has a region of its own.
  await app.getByLabel('Tuning preset').selectOption('Standard');
  await tab(app, 'progression').click();
  await drag(app, 'string 4 fret 2', 'string 2 fret 5');
  await expect(region).toBeVisible();
  await capo(app).selectOption('2');
  await expect(region).toBeHidden();
  await capo(app).selectOption('None');
  await drag(app, 'string 4 fret 2', 'string 2 fret 5');
  await expect(region).toBeVisible();
  await app.getByLabel('Tuning preset').selectOption('Bass — standard');
  await expect(region).toBeHidden();
});
