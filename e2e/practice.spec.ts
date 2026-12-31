import { readFile } from 'node:fs/promises';
import { STANDARD, clickCell, dot, expect, hashOf, loadAudio, neck, openInTab, played, press, tab, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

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
  const shape = app.locator('main').getByRole('heading', { level: 2 });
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

  // A refresh stays on Practice (TICKET-046) and keeps the last content view, with a tuning changed here.
  await tab(app, 'practice').click();
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await expect
    .poll(() => app.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null')))
    .toMatchObject({ tuning: { name: 'DADGAD' }, content: { kind: 'scale', root: 'D' } });
  await app.reload();
  await expect(tab(app, 'practice')).toHaveAttribute('aria-selected', 'true');
  await tab(app, 'scale').click();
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

type Place = { string: number; fret: number };
const INTERVALS = ['♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7', '8'];
/** Open strings in standard tuning, string 1 first. */
const OPEN = [64, 59, 55, 50, 45, 40];

/** Reads the open question of "Find the interval" off the page, and works out its cells, string 6 fret 12 first. */
async function findQuestion(page: Page) {
  const root = neck(page).getByRole('button');
  await expect(root).toHaveCount(1);
  const [, open, string, fret] = (await root.getAttribute('aria-label'))!.match(/, root, (open )?string (\d)(?: fret (\d+))?$/)!;
  const at: Place = { string: +string, fret: open ? 0 : +fret };
  const interval = (await status(page).textContent())!.match(/^Find the ([♭\d]+)\./)![1];
  const target = OPEN[at.string - 1] + at.fret + INTERVALS.indexOf(interval) + 1;
  const cells = OPEN.flatMap((_, i) => Array.from({ length: 13 }, (_, f) => ({ string: i + 1, fret: f })))
    .reverse()
    .filter((c) => c.string !== at.string || c.fret !== at.fret);
  const isRight = (c: Place) => (OPEN[c.string - 1] + c.fret - target) % 12 === 0;
  return { root, at, interval, right: cells.filter(isRight), wrong: cells.filter((c) => !isRight(c)) };
}

/** Sets a select with the keyboard alone. */
async function choose(select: Locator, index: number) {
  await select.press('Home');
  for (let i = 0; i < index; i++) await select.press('ArrowDown');
}

test('"Find the interval" is played with the selects and on the neck, and the root and far frets are no answers', async ({ app }) => {
  const stringSelect = app.getByRole('combobox', { name: 'String', exact: true });
  const fretSelect = app.getByRole('combobox', { name: 'Fret', exact: true });
  const check = app.getByRole('button', { name: 'Check', exact: true });
  const quiz = (name: string) => app.getByRole('group', { name: 'Quiz' }).getByRole('button', { name });
  const rootMessage = (interval: string) => `That is the root. Pick another cell. Find the ${interval}.`;

  await loadAudio(app);
  await app.clock.install();
  await app.clock.pauseAt(Date.now() + 60_000);
  await practise(app);

  // The quiz is changed while a right answer waits: the score starts over and the old timer asks nothing.
  await note(app, 'E').click();
  await score(app, 'Score: 1 / 1 · Streak: 1');
  await quiz('Find the interval').click();
  await expect(app.getByRole('heading', { name: 'Find the interval' })).toBeVisible();
  await score(app, 'Score: 0 / 0 · Streak: 0');
  const first = await findQuestion(app);
  const asked = await drawn(app);
  await app.clock.runFor(2000);
  expect(await drawn(app)).toBe(asked);

  // By keyboard: "Check" on the root is no answer, and the wrong cell after it counts.
  await stringSelect.focus();
  await choose(stringSelect, first.at.string - 1);
  await app.keyboard.press('Tab');
  await choose(fretSelect, first.at.fret);
  await app.keyboard.press('Tab');
  await expect(check).toBeFocused();
  await app.keyboard.press('Enter');
  await expect(status(app)).toHaveText(rootMessage(first.interval));
  await score(app, 'Score: 0 / 0 · Streak: 0');
  await expect(next(app)).toBeHidden();

  const [wrong] = first.wrong;
  await choose(stringSelect, wrong.string - 1);
  await choose(fretSelect, wrong.fret);
  await check.press('Enter');
  await expect(status(app)).toHaveText(/^Wrong: /);
  await expect(next(app)).toBeFocused();
  await score(app, 'Score: 0 / 1 · Streak: 0');
  const labels = await neck(app).getByRole('button').evaluateAll((dots) => dots.map((d) => d.getAttribute('aria-label')!));
  const places = labels.map((l) => l.replace(/^.*, (?=open string|string)/, '')).sort();
  expect(places).toEqual(
    [...first.right, first.at].map((c) => (c.fret ? `string ${c.string} fret ${c.fret}` : `open string ${c.string}`)).sort(),
  );

  // Only the first answer counts, and the root has nothing more to say.
  await clickCell(app, first.right[0].string, first.right[0].fret);
  await clickCell(app, first.at.string, first.at.fret);
  await check.click();
  await expect(status(app)).toHaveText(/^Wrong: /);
  await score(app, 'Score: 0 / 1 · Streak: 0');
  await next(app).press('Enter');
  await expect(stringSelect).toBeFocused();
  await expect(stringSelect).toHaveValue(String(wrong.string));
  await expect(fretSelect).toHaveValue(String(wrong.fret));

  // With the mouse: neither the root nor a fret beyond the range is an answer, and a right cell is.
  const second = await findQuestion(app);
  await clickCell(app, 1, 14);
  await expect(status(app)).toHaveText(/^Find the /);
  await second.root.click();
  await expect(status(app)).toHaveText(rootMessage(second.interval));
  await clickCell(app, 1, 13);
  await expect(status(app)).toHaveText(rootMessage(second.interval));
  await score(app, 'Score: 0 / 1 · Streak: 0');
  await expect(next(app)).toBeHidden();
  await clickCell(app, second.right[0].string, second.right[0].fret);
  await expect(status(app)).toHaveText(/^Right: /);
  await expect(next(app)).toBeHidden();
  await score(app, 'Score: 1 / 2 · Streak: 1');
  await app.clock.runFor(699);
  await expect(status(app)).toHaveText(/^Right: /);
  await app.clock.runFor(1);
  await expect(status(app)).toHaveText(/^Find the /);

  // Enter or Space on the root's dot, then another octave at the range's last fret.
  const third = await findQuestion(app);
  await third.root.press('Enter');
  await expect(status(app)).toHaveText(rootMessage(third.interval));
  await third.root.press('Space');
  await expect(status(app)).toHaveText(rootMessage(third.interval));
  await score(app, 'Score: 1 / 2 · Streak: 1');
  const far = third.right[0];
  expect(far.fret).toBe(12);
  await clickCell(app, far.string, far.fret);
  await expect(status(app)).toHaveText(/^Right: /);
  await score(app, 'Score: 2 / 3 · Streak: 2');

  // The selects follow the range and the tuning.
  await app.getByRole('button', { name: '0–4', exact: true }).click();
  await score(app, 'Score: 0 / 0 · Streak: 0');
  await expect(fretSelect.getByRole('option')).toHaveText(['0', '1', '2', '3', '4']);
  await expect(fretSelect).toHaveValue('4');
  await expect(neck(app).locator('text.fretnum.on')).toHaveText(['0', '1', '2', '3', '4']);
  await clickCell(app, 1, 5);
  await expect(status(app)).toHaveText(/^Find the /);
  await score(app, 'Score: 0 / 0 · Streak: 0');
  await expect(next(app)).toBeHidden();
  await app.getByText('Customise strings (6)').click();
  await app.getByRole('button', { name: 'Remove string 1', exact: true }).click();
  await expect(stringSelect.getByRole('option')).toHaveText(['1', '2', '3', '4', '5']);
  await expect(stringSelect).toHaveValue('5');
  await expect(status(app)).toHaveText(/^Find the /);

  await quiz('Name the note').click();
  await expect(status(app)).toHaveText(/^Which note is /);
  expect(await played(app)).toHaveLength(0);
});

test('"Hear the interval" is played from the keyboard, replays with R, and is cut when it is left', async ({ app }) => {
  const quiz = (name: string) => app.getByRole('group', { name: 'Quiz' }).getByRole('button', { name });
  const replay = app.getByRole('button', { name: 'Replay', exact: true });
  const dots = neck(app).getByRole('button');
  const question = 'Which interval do you hear?';
  let before = 0;
  /** Waits for the two notes that were just asked for: the second is `semitones` higher, and comes 0.6 s later. */
  const heard = async (semitones: number) => {
    const latest = async () => (await played(app)).slice(before);
    await expect.poll(async () => (await latest()).length).toBe(2);
    // The pitch shift is applied just after the start. Both notes come from one sample, so the rates compare.
    await expect
      .poll(async () => {
        const [low, high] = await latest();
        return 12 * Math.log2(high.rate / low.rate);
      })
      .toBeCloseTo(semitones, 2);
    const [low, high] = await latest();
    expect(high.at - low.at).toBeCloseTo(0.6, 1);
    before += 2;
  };

  // With chance fixed near 1 the questions take turns: string 1 fret 11 to 12, then fret 10 to 12.
  await loadAudio(app);
  await practise(app);
  await app.getByText('Customise strings (6)').click();
  await quiz('Hear the interval').press('Enter');
  await heard(1);
  await expect(status(app)).toHaveText(question);
  await expect(dots).toHaveCount(0);

  await app.keyboard.press('r');
  await heard(1);
  await app.keyboard.press('Shift+R');
  await heard(1);

  // Pressed between the two notes, a replay would start the first one again.
  await replay.press('Enter');
  await expect.poll(async () => (await played(app)).length).toBe(before + 1);
  await app.getByLabel('Tuning preset').press('r');
  await app.getByLabel('Tuning name').press('r');
  for (const keys of ['Control+r', 'Meta+r', 'Alt+r']) await note(app, '5').press(keys);
  await heard(1);
  await expect(dots).toHaveCount(0);

  await note(app, '5').press('Enter');
  await expect(status(app)).toHaveText('Wrong: the interval is ♭2, from D♯/E♭ to E.');
  await expect(next(app)).toBeFocused();
  await expect(dots).toHaveCount(2);
  await expect(dot(app, 'D♯/E♭, root, string 1 fret 11')).toBeVisible();
  await expect(dot(app, 'E, ♭2, string 1 fret 12')).toBeVisible();
  await score(app, 'Score: 0 / 1 · Streak: 0');
  await app.keyboard.press('r');
  await heard(1);
  await expect(dots).toHaveCount(2);
  await replay.press('Enter');
  await heard(1);

  await next(app).press('Enter');
  await expect(note(app, '5')).toBeFocused();
  await expect(status(app)).toHaveText(question);
  await expect(dots).toHaveCount(0);
  await heard(2);

  // A right answer moves on by itself, and the next question is heard.
  await note(app, '2').press('Enter');
  await expect(status(app)).toHaveText('Right: the interval is 2, from D to E.');
  await expect(next(app)).toBeHidden();
  await expect(status(app)).toHaveText(question);
  await expect(dots).toHaveCount(0);
  await score(app, 'Score: 1 / 2 · Streak: 1');
  await heard(1);

  // A changed setting or tuning brings a new question, which is heard too.
  await app.getByRole('button', { name: '0–4', exact: true }).click();
  await heard(1);
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await heard(1);
  await expect(dots).toHaveCount(0);

  // Left between the two notes: the sound is cut (a 40 ms fade) and the second note never comes.
  // `press` listens for a second, so neither does the question that a right answer would bring.
  for (const way of [quiz('Name the note'), tab(app, 'scale')]) {
    await tab(app, 'practice').click();
    await quiz('Hear the interval').click();
    await note(app, '♭2').click();
    await replay.click();
    const { rang, started } = await press(way);
    expect(rang).toBeLessThan(0.25);
    expect(started).toBe(0);
  }
});
