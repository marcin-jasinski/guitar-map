import { STANDARD, clickCell, dot, drag, expect, hashOf, loadAudio, neck, openInTab, played, tab, test } from './fixtures';
import type { Page } from '@playwright/test';

const shape = (page: Page) => page.getByRole('heading', { level: 2 });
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
