import { readFile } from 'node:fs/promises';
import { STANDARD, clickCell, dot, drag, expect, hashOf, loadAudio, neck, openInTab, played, tab, test } from './fixtures';
import type { Page } from '@playwright/test';

const shape = (page: Page) => page.locator('main').getByRole('heading', { level: 2 });
/** Exact, because the label of a note on that string holds the same words. */
const fretOf = (page: Page, string: number) => page.getByLabel(`String ${string} fret`, { exact: true });

test('frets are set and muted on the neck, by keyboard and by the selects, and the Scale tab keeps its view', async ({ app }) => {
  const notes = neck(app).getByRole('button');
  const play = app.getByRole('button', { name: '▶ Play', exact: true });
  const region = app.getByText('Showing strings 3–5, frets 3–5.');

  await loadAudio(app);
  await app.getByRole('button', { name: 'Octaves' }).click();
  await drag(app, 'string 5 fret 3', 'string 3 fret 5');
  await expect(region).toBeVisible();

  // Neither the region nor Octaves reaches the set frets.
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-3-2-0-1-0');
  await expect(notes).toHaveCount(5);
  await expect(app.getByRole('button', { name: /^Start the shape/ })).toHaveCount(0);
  await expect(region).toBeHidden();
  await expect(app.getByText('Drag across the neck')).toBeHidden();
  // One select per string, each offering a mute and every fret.
  await expect(app.getByLabel(/^String \d fret$/)).toHaveCount(6);
  await expect(fretOf(app, 1).locator('option')).toHaveText(['×', ...Array.from({ length: 25 }, (_, f) => String(f))]);

  await clickCell(app, 6, 12);
  await expect(shape(app)).toHaveText('12-3-2-0-1-0');
  await expect(fretOf(app, 6)).toHaveValue('12');
  await clickCell(app, 6, 3);
  await expect(shape(app)).toHaveText('3-3-2-0-1-0');
  await dot(app, 'string 6 fret 3').click();
  await expect(shape(app)).toHaveText('x-3-2-0-1-0');
  await expect(fretOf(app, 6)).toHaveValue('');
  await expect(fretOf(app, 6)).not.toBeFocused();
  await drag(app, 'string 5 fret 3', 'string 2 fret 1');
  await expect(app.getByText(/^Showing strings/)).toBeHidden();
  await app.keyboard.press('Escape');
  await app.keyboard.press('ArrowRight');
  await expect(shape(app)).toHaveText('x-3-2-0-1-0');

  await dot(app, 'string 2 fret 1').press('Enter');
  await expect(shape(app)).toHaveText('x-3-2-0-x-0');
  await expect(fretOf(app, 2)).toBeFocused();
  await dot(app, 'string 4 fret 2').press('Space');
  await expect(shape(app)).toHaveText('x-3-x-0-x-0');
  await expect(fretOf(app, 4)).toBeFocused();

  await fretOf(app, 1).selectOption('3');
  await expect(shape(app)).toHaveText('x-3-x-0-x-3');
  await expect(dot(app, 'string 1 fret 3')).toBeVisible();
  expect(await played(app)).toHaveLength(0);
  await play.click();
  await expect.poll(async () => (await played(app)).length).toBe(3);
  await app.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(shape(app)).toHaveText('x-x-x-x-x-x');
  await expect(notes).toHaveCount(0);
  await expect(play).toBeDisabled();
  await expect(neck(app).getByText('×', { exact: true })).toHaveCount(6);

  await tab(app, 'scale').click();
  await expect(region).toBeVisible();
  await app.getByRole('button', { name: 'Position', exact: true }).click();
  await expect(app.getByText('frets 5–9', { exact: true })).toBeVisible();

  // In Position the arrows move the window itself, so this is where Identify must ignore them.
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    await tab(app, 'identify').click();
    await app.keyboard.press(key);
    await tab(app, 'scale').click();
    await expect(app.getByText('frets 5–9', { exact: true })).toBeVisible();
  }
});

test('an Identify view is saved, restored and fitted to the string count', async ({ app }) => {
  const tuning = app.getByLabel('Tuning preset');

  await tab(app, 'identify').click();
  await fretOf(app, 6).selectOption('0');
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await clickCell(app, 1, 3);
  await expect(shape(app)).toHaveText('0-3-2-0-1-3');
  await tuning.selectOption('DADGAD'); // as many strings, so the frets stay
  await expect(shape(app)).toHaveText('0-3-2-0-1-3');

  await tab(app, 'chord').click();
  await app.getByTitle('Load this view').click();
  await expect(tab(app, 'identify')).toHaveAttribute('aria-selected', 'true');
  await expect(shape(app)).toHaveText('0-3-2-0-1-0');
  await expect(tuning).toHaveValue('Standard');
  await expect
    .poll(() => app.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null')))
    .toEqual({ tuning: expect.objectContaining({ name: 'Standard' }), content: { kind: 'identify', frets: [0, 3, 2, 0, 1, 0] } });
  await app.reload();
  await expect(tab(app, 'identify')).toHaveAttribute('aria-selected', 'true');
  await expect(shape(app)).toHaveText('0-3-2-0-1-0');

  await tab(app, 'scale').click();
  await tuning.selectOption('7-string standard');
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-x-x-x-x-x-x');
  await expect(fretOf(app, 7)).toHaveValue('');
  await tuning.selectOption('DADGAD'); // changed on the tab itself
  await expect(shape(app)).toHaveText('x-3-2-0-1-0');

  // Parked frets stay through a tuning with as many strings.
  await clickCell(app, 6, 3);
  await tab(app, 'scale').click();
  await tuning.selectOption('Standard');
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('3-3-2-0-1-0');

  // The Progression tab has its own way to the tuning picker.
  await tab(app, 'progression').click();
  await tuning.selectOption('7-string standard');
  await tuning.selectOption('Standard');
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-3-2-0-1-0');

  // A link with another string count resets the parked frets, whatever it shows.
  await clickCell(app, 6, 3);
  await tab(app, 'scale').click();
  const bass = { strings: STANDARD.strings.slice(0, 4) };
  await openInTab(app, hashOf({ tuning: bass, content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null } }));
  await expect(tuning).not.toHaveValue('Standard');
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-x-x-x');

  // So does loading a favorite of another count while on Identify itself.
  await app.getByTitle('Load this view').click();
  await expect(shape(app)).toHaveText('0-3-2-0-1-0');
});

test('the whole tab works from the keyboard: name a shape, strum it, open it in the Chord tab, clear it', async ({ app }) => {
  const best = app.locator('section strong');
  const openAs = (chord: string) => app.getByRole('button', { name: `Open in Chord tab: ${chord}`, exact: true });
  const play = app.getByRole('button', { name: '▶ Play', exact: true });

  // The first key loads the samples, as a click does.
  const loaded = app.waitForResponse((r) => r.url().endsWith('/D5.mp3'));
  await tab(app, 'identify').press('Enter');
  await loaded;
  await expect(app.getByText('Loading guitar sounds…')).toBeHidden();
  await expect(best).toHaveText('C');
  await expect(neck(app).getByRole('button', { name: 'C, R, string 5 fret 3' })).toBeVisible();

  await fretOf(app, 6).focus();
  await app.keyboard.press('0'); // typing picks the option in a select
  await expect(shape(app)).toHaveText('0-3-2-0-1-0');
  await expect(best).toHaveText('C/E');
  await play.press('Enter');
  await expect.poll(async () => (await played(app)).length).toBe(6);

  // The exported title names the chord too, while the heading above keeps the frets alone.
  const [download] = await Promise.all([
    app.waitForEvent('download'),
    app.getByRole('button', { name: 'SVG', exact: true }).press('Enter'),
  ]);
  expect(await readFile(await download.path(), 'utf8')).toContain('>C/E (0-3-2-0-1-0) — Standard</text>');

  // The printed heading holds only the frets, so the name stays, without its button.
  await app.emulateMedia({ media: 'print' });
  await expect(best).toBeVisible();
  await expect(openAs('C/E')).toBeHidden();
  await app.emulateMedia({ media: null });

  await openAs('C/E').press('Enter');
  await expect(tab(app, 'chord')).toHaveAttribute('aria-selected', 'true');
  await expect(shape(app)).toHaveText('C/E');
  await expect(app.getByLabel('Bass note', { exact: true })).toHaveValue('4');
  await expect(app.getByText(/^Shape 1 of/)).toBeVisible();

  await tab(app, 'identify').press('Enter');
  await expect(shape(app)).toHaveText('0-3-2-0-1-0');

  // Any match opens, not only the best one.
  await fretOf(app, 6).focus();
  await app.keyboard.press('Home'); // the first option mutes the string
  await fretOf(app, 5).focus();
  await app.keyboard.press('0');
  await expect(best).toHaveText('Am7');
  await openAs('C6/A').press('Enter');
  await expect(shape(app)).toHaveText('C6/A');
  await expect(app.getByLabel('Bass note', { exact: true })).toHaveValue('9');
  await expect(app.getByText(/^Shape 1 of/)).toBeVisible();
  await tab(app, 'identify').press('Enter');
  await expect(shape(app)).toHaveText('x-0-2-0-1-0');

  await app.getByRole('button', { name: 'Clear', exact: true }).press('Enter');
  await expect(shape(app)).toHaveText('x-x-x-x-x-x');
  await expect(app.getByText('Add at least three different notes')).toBeVisible();
  await expect(best).toHaveCount(0);
});

test('a capo mutes the strings set above the new last fret, parked or on screen, and shortens the selects', async ({ app }) => {
  const openWithCapo = async (capo: number) => {
    await openInTab(app, hashOf({
      tuning: { ...STANDARD, capo },
      content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
    }));
    await expect(neck(app).getByText(`Capo ${capo}`, { exact: true })).toBeVisible();
  };

  await tab(app, 'identify').click();
  await fretOf(app, 1).selectOption('22');
  await expect(shape(app)).toHaveText('x-3-2-0-1-22');
  await tab(app, 'scale').click();
  await openWithCapo(5);
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-8-7-5-6-x');
  await expect(fretOf(app, 1)).toHaveValue('');
  await expect(fretOf(app, 5)).toHaveValue('3');
  await expect(fretOf(app, 1).locator('option')).toHaveText(['×', ...Array.from({ length: 20 }, (_, f) => String(f + 5))]);

  // The link comes while Identify is on screen.
  await fretOf(app, 1).selectOption('19');
  await openWithCapo(11);
  await expect(tab(app, 'scale')).toHaveAttribute('aria-selected', 'true');
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('x-14-13-11-12-x');
  await expect(fretOf(app, 1)).toHaveValue('');
});

test('a capo that arrives before Identify was ever left mutes too, and removing it brings no string back', async ({ app }) => {
  const openScale = async (capo?: number) => {
    await openInTab(app, hashOf({
      tuning: { ...STANDARD, capo },
      content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
    }));
    await expect(tab(app, 'scale')).toHaveAttribute('aria-selected', 'true');
    await expect(neck(app).getByText(/^Capo \d+$/)).toHaveCount(capo ? 1 : 0);
  };

  await tab(app, 'identify').click();
  await fretOf(app, 1).selectOption('22');
  // The 19th fret from the capo is the last with capo 5, so it stays.
  await fretOf(app, 6).selectOption('19');
  await openScale(5);
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('24-8-7-5-6-x');

  await tab(app, 'scale').click();
  await openScale();
  await tab(app, 'identify').click();
  await expect(shape(app)).toHaveText('19-3-2-0-1-x');
  await expect(fretOf(app, 1)).toHaveValue('');
  await expect(fretOf(app, 1).locator('option')).toHaveCount(26);

  // The same with the "Capo" select, on the tab itself.
  const capo = app.getByLabel('Capo', { exact: true });
  await fretOf(app, 1).selectOption('22');
  await expect(shape(app)).toHaveText('19-3-2-0-1-22');
  await capo.selectOption('5');
  await expect(fretOf(app, 1)).toHaveValue('');
  await expect(fretOf(app, 5)).toHaveValue('3');
  await expect(shape(app)).toHaveText('24-8-7-5-6-x');
  await expect
    .poll(() => app.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null')))
    .toMatchObject({ tuning: { capo: 5 }, content: { kind: 'identify', frets: [19, 3, 2, 0, 1, null] } });
  await app.reload();
  await expect(capo).toHaveValue('5');
  await expect(shape(app)).toHaveText('24-8-7-5-6-x');
  await capo.selectOption('None');
  await expect(fretOf(app, 1).locator('option')).toHaveCount(26);
  await expect(shape(app)).toHaveText('19-3-2-0-1-x');
});
