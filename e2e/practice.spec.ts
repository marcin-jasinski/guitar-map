import { readFile } from 'node:fs/promises';
import { STANDARD, dot, expect, hashOf, loadAudio, neck, openInTab, played, tab, test } from './fixtures';
import type { Page } from '@playwright/test';

const status = (page: Page) => page.getByRole('status');
const note = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true });
const score = (page: Page, text: string) => expect(page.getByText(/^Score:/)).toHaveText(text);

/**
 * Opens Practice with chance fixed near 1, which asks for the last cell on offer: string 1
 * fret 12 first, then fret 11, then 12 again, since no question repeats at once. `__drawn`
 * counts the draws of the quiz alone.
 */
async function practise(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __drawn: number };
    w.__drawn = 0;
    Math.random = () => (w.__drawn++, 0.999);
  });
  await tab(page, 'practice').click();
}
const drawn = (page: Page) => page.evaluate(() => (window as unknown as { __drawn: number }).__drawn);

test('"Name the note" is played from the keyboard, and only a changed setting resets the score', async ({ app }) => {
  await loadAudio(app);
  await practise(app);
  const asked = dot(app, 'note to name, string 1 fret 12');
  await expect(status(app)).toHaveText('Which note is string 1 fret 12?');

  // Neither the dot nor the exported title gives the answer away.
  await asked.click();
  await asked.press('Enter');
  await asked.press('Space');
  const [download] = await Promise.all([
    app.waitForEvent('download'),
    app.getByRole('button', { name: 'SVG', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('name-the-note-standard.svg');
  expect(await readFile(await download.path(), 'utf8')).toContain('>Name the note — Standard</text>');
  await score(app, 'Score: 0 / 0 · Streak: 0');

  // A wrong answer, with Enter held down: the repeats must not press Next.
  await note(app, 'C').focus();
  await app.keyboard.down('Enter');
  await expect(next(app)).toBeFocused();
  await app.keyboard.down('Enter');
  await app.keyboard.up('Enter');
  await expect(status(app)).toHaveText('Wrong: string 1 fret 12 is E.');
  await expect(neck(app).getByRole('button', { name: 'E, answer, string 1 fret 12' })).toBeVisible();
  await score(app, 'Score: 0 / 1 · Streak: 0');

  // Held on Next, Enter must not answer the new question either.
  await app.keyboard.down('Enter');
  await expect(note(app, 'C')).toBeFocused();
  await app.keyboard.down('Enter');
  await app.keyboard.up('Enter');
  await expect(status(app)).toHaveText('Which note is string 1 fret 11?');
  await expect(next(app)).toBeHidden();

  // A right answer is announced, and moves on by itself.
  await note(app, 'D♯/E♭').press('Enter');
  await expect(status(app)).toHaveText('Right: string 1 fret 11 is D♯/E♭.');
  await expect(next(app)).toBeHidden();
  await expect(status(app)).toHaveText('Which note is string 1 fret 12?');
  await expect(note(app, 'D♯/E♭')).toBeFocused();
  await score(app, 'Score: 1 / 2 · Streak: 1');

  // Only the first answer counts, and Enter is Next also from elsewhere on the page.
  await note(app, 'F').click();
  await note(app, 'E').click();
  await expect(status(app)).toHaveText('Wrong: string 1 fret 12 is E.');
  await score(app, 'Score: 1 / 3 · Streak: 0');
  await app.getByRole('heading', { name: 'Name the note' }).click();
  await app.keyboard.press('Enter');
  await expect(note(app, 'F')).toBeFocused();
  await expect(status(app)).toHaveText('Which note is string 1 fret 11?');
  await note(app, 'D♯/E♭').click();
  await expect(status(app)).toHaveText('Which note is string 1 fret 12?');

  // The string asked about goes away. The new question is on the one that was string 2.
  await app.getByText('Customise strings (6)').click();
  await app.getByRole('button', { name: 'Remove string 1', exact: true }).click();
  await expect(app.getByText('Customise strings (5)')).toBeVisible();
  await expect(asked).toBeVisible();
  await score(app, 'Score: 2 / 4 · Streak: 1');
  await note(app, 'B').click();
  await expect(status(app)).toHaveText('Right: string 1 fret 12 is B.');
  await score(app, 'Score: 3 / 5 · Streak: 2');

  await app.getByRole('button', { name: '0–4', exact: true }).click();
  await expect(status(app)).toHaveText('Which note is string 1 fret 4?');
  await score(app, 'Score: 0 / 0 · Streak: 0');
  await note(app, 'C').click();
  await score(app, 'Score: 0 / 1 · Streak: 0');
  await app.getByLabel('Natural notes only').check();
  await expect(status(app)).toHaveText('Which note is string 1 fret 3?');
  await score(app, 'Score: 0 / 0 · Streak: 0');

  expect(await played(app)).toHaveLength(0);
});

test('Practice leaves the other tabs, the session and links alone, and stops when left', async ({ app }) => {
  const shape = app.getByRole('heading', { level: 2 });
  const position = app.getByText('frets 5–9', { exact: true });
  const scaleKept = async () => {
    await expect(tab(app, 'scale')).toHaveAttribute('aria-selected', 'true');
    await expect(shape).toHaveText('D Major (Ionian)');
    await expect(position).toBeVisible();
  };

  await app.getByLabel('Root note').selectOption('D');
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    await tab(app, 'practice').click();
    await app.keyboard.press(key);
    await tab(app, 'scale').click();
    await scaleKept();
  }
  // Another tab first: the scale is parked from Practice.
  await tab(app, 'practice').click();
  await tab(app, 'chord').click();
  await expect(shape).toHaveText('C');
  await tab(app, 'practice').click();
  await tab(app, 'scale').click();
  await scaleKept();

  // A refresh brings back the last content view, with a tuning changed on Practice.
  await tab(app, 'practice').click();
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await expect
    .poll(() => app.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null')))
    .toMatchObject({ tuning: { name: 'DADGAD' }, content: { kind: 'scale', root: 'D' } });
  await app.reload();
  await scaleKept();
  await expect(app.getByLabel('Tuning preset')).toHaveValue('DADGAD');

  // A right answer moves on after 700 ms and no sooner, once, however often it is pressed.
  await app.clock.install();
  await app.clock.pauseAt(Date.now() + 60_000);
  await practise(app);
  await note(app, 'D').click();
  await expect(status(app)).toHaveText('Right: string 1 fret 12 is D.');
  const first = await drawn(app);
  await note(app, 'C').click();
  await score(app, 'Score: 1 / 1 · Streak: 1');
  await app.clock.runFor(699);
  expect(await drawn(app)).toBe(first);
  await app.clock.runFor(1);
  await expect(status(app)).toHaveText('Which note is string 1 fret 11?');
  await app.clock.runFor(2000);
  expect(await drawn(app)).toBe(first + 1);

  // A setting changed while a right answer waits: the old timer makes no question.
  await note(app, 'C♯/D♭').click();
  await expect(status(app)).toHaveText('Right: string 1 fret 11 is C♯/D♭.');
  await app.getByRole('button', { name: '0–4', exact: true }).click();
  await expect(status(app)).toHaveText('Which note is string 1 fret 4?');
  const changed = await drawn(app);
  await app.clock.runFor(2000);
  expect(await drawn(app)).toBe(changed);

  // Left while a right answer waits to move on: no further question is made.
  await note(app, 'F♯/G♭').click();
  await expect(status(app)).toHaveText('Right: string 1 fret 4 is F♯/G♭.');
  const before = await drawn(app);
  await tab(app, 'scale').click();
  await scaleKept();
  await app.clock.runFor(2000);
  expect(await drawn(app)).toBe(before);

  // A link opens in the tab of its kind, and the scale is parked.
  await tab(app, 'practice').click();
  await openInTab(app, hashOf({ tuning: STANDARD, content: { kind: 'chord', slots: [{ root: 'A', type: 'major' }] } }));
  await expect(tab(app, 'chord')).toHaveAttribute('aria-selected', 'true');
  await expect(shape).toHaveText('A');
  await tab(app, 'scale').click();
  await scaleKept();
});
