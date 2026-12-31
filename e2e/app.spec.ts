import type { Locator, Page } from '@playwright/test';
import { dot, drag, expect, gaps, hashOf, loadAudio, neck, openInTab, openProgression, played, STANDARD, strums, tab, test } from './fixtures';

const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
/** The view a refresh would bring back. It is written a moment after a change, so poll it. */
const session = (page: Page) => stored(page, 'guitar-map/session');

test('clicking a note plays that one note', async ({ app }) => {
  await loadAudio(app);
  await dot(app, 'string 1 fret 5').click();
  await expect.poll(async () => (await played(app)).length).toBe(1);
  // A4 is a whole tone above the nearest sample, G4.
  await expect.poll(async () => (await played(app))[0].rate).toBeCloseTo(2 ** (2 / 12), 3);
});

test('clicking a fret centres the position window on it', async ({ app }) => {
  await expect(app.getByText('frets 5–9', { exact: true })).toBeVisible();
  await neck(app).getByText('14', { exact: true }).click();
  await expect(app.getByText('frets 12–16', { exact: true })).toBeVisible();
});

test('arrow keys move the window', async ({ app }) => {
  await app.keyboard.press('ArrowRight');
  await expect(app.getByText('frets 6–10', { exact: true })).toBeVisible();
});

test('dragging isolates a region, plays nothing, and Escape clears it', async ({ app }) => {
  await loadAudio(app);
  const all = await neck(app).getByRole('button').count();
  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(app.getByText('Showing strings 2–4, frets 5–8.')).toBeVisible();
  expect(await neck(app).getByRole('button').count()).toBeLessThan(all);
  expect(await played(app)).toHaveLength(0);
  await app.keyboard.press('Escape');
  await expect(neck(app).getByRole('button')).toHaveCount(all);
});

test('a scale run can be stopped', async ({ app }) => {
  await loadAudio(app);
  await app.getByRole('button', { name: '▶ Play scale' }).click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(1);
  await app.getByRole('button', { name: '■ Stop' }).click();
  await expect(app.getByRole('button', { name: '▶ Play scale' })).toBeVisible();
  const n = (await played(app)).length;
  await app.waitForTimeout(700); // two more notes would have sounded by now
  expect((await played(app)).length).toBe(n);
});

test('each tab keeps its own content', async ({ app }) => {
  await app.getByLabel('Root note').selectOption('E');
  await tab(app, 'chord').click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C');
  await app.getByLabel('Chord 1 root').selectOption('G');
  await tab(app, 'scale').click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('E Major (Ionian)');
  await tab(app, 'chord').click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('G');
});

test('no tab makes the page wider than a phone screen', async ({ app }) => {
  await app.setViewportSize({ width: 360, height: 800 });
  for (const name of ['scale', 'chord', 'arpeggio', 'progression', 'identify', 'practice']) {
    await tab(app, name).click();
    await expect(tab(app, name)).toHaveAttribute('aria-selected', 'true');
    expect(await app.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(360);
  }
});

test('all three chord-type pickers list the types under six headings', async ({ app }) => {
  const groups = [
    ['Triads', ['major', 'minor', 'dim', 'aug']],
    ['Sevenths', ['maj7', 'min7', 'dom7', 'm7♭5', 'dim7', 'mMaj7']],
    ['Sixth / sus / add', ['6', 'm6', '6/9', 'sus2', 'sus4', '7sus4', '9sus4', 'add9', 'madd9']],
    ['Extended', ['9', 'maj9', 'm9', '11', 'm11', '13']],
    ['Altered', ['maj7♯5', '7♯5', '7♭5', '7♭9', '7♯9']],
    ['Shell', ['maj7 shell', 'dom7 shell', 'min7 shell']],
  ];
  // Each option as its value; one whose text differs from its value shows up as both.
  const expectGroups = async (picker: Locator) => {
    await expect(picker).toBeVisible();
    const read = await picker.locator('optgroup').evaluateAll((gs) =>
      (gs as HTMLOptGroupElement[]).map((g) => [
        g.label,
        [...g.querySelectorAll('option')].map((o) => (o.text === o.value ? o.value : `${o.value}: ${o.text}`)),
      ]),
    );
    expect(read).toEqual(groups);
    await expect(picker.locator('option')).toHaveCount(33); // none outside the groups
  };

  await tab(app, 'arpeggio').click();
  await expectGroups(app.getByLabel('Chord type'));
  await expect(app.getByLabel('Chord type')).toHaveValue('maj7');
  await app.getByLabel('Chord type').selectOption('6/9');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C6/9 arpeggio');
  await expect.poll(() => session(app)).toMatchObject({ content: { kind: 'arpeggio', chord: '6/9' } });
  await app.reload();
  await expect(app.getByLabel('Chord type')).toHaveValue('6/9');

  await tab(app, 'progression').click();
  await app.getByRole('button', { name: 'Edit progression' }).click();
  const quality = app.getByLabel('Quality').first();
  await expectGroups(quality);
  await expect(quality).toHaveValue('major');
  await quality.selectOption('m9');
  await expect(app.getByRole('button', { name: 'Play Cm9' })).toBeVisible();

  await tab(app, 'chord').click();
  const type = app.getByLabel('Chord 1 type');
  await expectGroups(type);
  await expect(type).toHaveValue('major');
  await type.selectOption('13');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C13');
  await expect(type).toHaveValue('13');

  // The view left open comes back with its type selected.
  await expect.poll(() => session(app)).toMatchObject({ content: { kind: 'chord', slots: [{ type: '13' }] } });
  await app.reload();
  await expect(type).toHaveValue('13');
});

test('a favorite survives a refresh and restores its view', async ({ app }) => {
  await tab(app, 'chord').click();
  await app.getByLabel('Chord 1 root').selectOption('A');
  await app.getByLabel('Chord 1 type').selectOption('min7');
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await app.reload();
  // The refresh restores the view by itself, so leave it before loading the favorite.
  await tab(app, 'chord').click();
  await app.getByLabel('Chord 1 root').selectOption('D');
  await app.getByLabel('Tuning preset').selectOption('Standard');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).not.toHaveText('Am7');
  await expect(app.getByLabel('Tuning preset')).toHaveValue('Standard');
  await app.getByTitle('Load this view').click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('Am7');
  await expect(app.getByLabel('Tuning preset')).toHaveValue('DADGAD');
});

test('a refresh brings back the active view, and only that one', async ({ app }) => {
  const heading = app.locator('main').getByRole('heading', { level: 2 });
  const button = (name: string) => app.getByRole('button', { name, exact: true });

  await app.getByLabel('Root note').selectOption('G'); // left behind on the Scale tab
  await tab(app, 'arpeggio').click();
  await app.getByLabel('Root note').selectOption('E');
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await button('6 frets').click();
  await app.keyboard.press('ArrowRight');
  await button('intervals').click();
  await expect.poll(() => session(app)).toMatchObject({
    tuning: { name: 'DADGAD' },
    content: { kind: 'arpeggio', root: 'E' },
    window: { startFret: 6, width: 6 },
    labelMode: 'intervals',
  });
  await app.reload();
  await expect(tab(app, 'arpeggio')).toHaveAttribute('aria-selected', 'true');
  await expect(heading).toHaveText('Emaj7 arpeggio');
  await expect(app.getByLabel('Tuning preset')).toHaveValue('DADGAD');
  await expect(app.getByText('frets 6–11', { exact: true })).toBeVisible();
  await expect(button('intervals')).toHaveAttribute('aria-pressed', 'true');

  await button('Octaves').click();
  await button('2 oct').click();
  await button('Next').click();
  await expect.poll(() => session(app)).toMatchObject({ display: { mode: 'octaves', octaves: 2, anchor: 1 } });
  await app.reload();
  await expect(button('2 oct')).toHaveAttribute('aria-pressed', 'true');
  await expect(app.getByText(/^Root 2 of/)).toBeVisible();

  // The session has its own key; the favorites store keeps its shape.
  expect(await stored(app, 'guitar-map/v1')).toEqual({ version: 1, favorites: [], customTunings: [] });

  await tab(app, 'scale').click();
  await expect(heading).toHaveText('C Major (Ionian)');
});

test('a refresh brings back a progression with its key, chords, step and pin', async ({ app }) => {
  const chords = app.getByRole('button', { name: /in the Chord tab$/ });
  const readout = app.locator('.voicing .readout');

  await tab(app, 'progression').click();
  await app.getByLabel('Key root').selectOption('G');
  await app.getByRole('button', { name: 'Add chord', exact: true }).click();
  await app.getByRole('button', { name: /^V7 D7/ }).click();
  await app.getByRole('button', { name: 'Higher voicing' }).click();
  await expect(app.getByText('· pinned')).toBeVisible();
  const pinned = await readout.innerText();
  await expect.poll(() => session(app)).toMatchObject({
    content: { kind: 'progression', key: { root: 'G' }, step: 2, chords: { 2: { pin: expect.any(Array) }, length: 5 } },
  });
  await app.reload();
  await expect(tab(app, 'progression')).toHaveAttribute('aria-selected', 'true');
  await expect(app.getByLabel('Key root')).toHaveValue('G');
  await expect(chords).toHaveCount(5);
  await expect(app.getByRole('button', { name: 'Play D7' })).toBeVisible();
  await expect(app.getByText('· pinned')).toBeVisible();
  await expect(readout).toHaveText(pinned);
});

test('tempo, meter and chord lengths are set on the Progression tab and saved with it', async ({ app }) => {
  const bpm = app.getByLabel('BPM', { exact: true });
  const slider = app.getByLabel('BPM slider');
  const meter = app.getByLabel('Beats per bar');
  const entries = app.locator('.rail .entry');
  const pinned = app.getByText('· pinned');
  const readout = app.locator('.voicing .readout');
  const save = app.getByRole('button', { name: '★ Save this view' });
  const saved = app.getByTitle('Load this view');
  const showsTempo = async (tempo: string, beatsPerBar: string) => {
    await expect(bpm).toHaveValue(tempo);
    await expect(slider).toHaveValue(tempo);
    await expect(meter).toHaveValue(beatsPerBar);
  };

  await tab(app, 'progression').click();
  await showsTempo('100', '4');
  await save.click(); // a favorite without the new fields

  // The slider follows the content, so it shows that a half-typed tempo stays out of it.
  await bpm.fill('300');
  await expect(slider).toHaveValue('100');
  await bpm.press('Enter');
  await showsTempo('240', '4');
  for (const text of ['300', '']) {
    await bpm.fill(text);
    await bpm.press('Enter');
    await showsTempo('240', '4');
  }
  await slider.fill('120');
  await meter.selectOption('3');
  await showsTempo('120', '3');

  await entries.nth(2).click();
  await app.getByRole('button', { name: 'Higher voicing' }).click();
  await expect(pinned).toBeVisible();
  const shape = await readout.innerText();
  await app.getByRole('button', { name: 'Edit progression' }).click();
  const lengths = app.getByLabel('Beats', { exact: true });
  await expect(lengths).toHaveCount(await entries.count()); // one per chord
  await expect(lengths.nth(2).locator('option')).toHaveText(Array.from({ length: 16 }, (_, n) => String(n + 1)));
  await expect(lengths.nth(2)).toHaveValue('4');
  await lengths.nth(2).selectOption('8');
  await expect(entries.nth(2)).toContainText('8 beats');
  await app.getByRole('button', { name: 'Move up' }).nth(2).click();
  const showsLength = async () => {
    await expect(entries.nth(1)).toHaveText(/^V7\s*G7\s*8 beats/);
    await expect(app.locator('.rail').getByText(/\d beats?$/)).toHaveCount(1);
    await expect(pinned).toBeVisible();
    await expect(readout).toHaveText(shape);
  };
  await showsLength();
  await save.click();

  await app.getByLabel('Load a progression').selectOption('preset:ii–V–I');
  await expect(entries).toHaveCount(3);
  await showsTempo('120', '3');

  await saved.first().click();
  await showsTempo('100', '4');
  await saved.last().click();
  await showsTempo('120', '3');
  await showsLength();
  await expect.poll(() => session(app)).toMatchObject({ content: { bpm: 120, beatsPerBar: 3, chords: { 1: { beats: 8 } } } });
  await app.reload();
  await showsTempo('120', '3');
  await showsLength();

  // The favorites themselves survived the refresh too.
  await saved.first().click();
  await showsTempo('100', '4');
  await saved.last().click();
  await showsTempo('120', '3');
  await showsLength();
});

test('a refresh brings back a progression that was shortened while it played', async ({ app }) => {
  const chords = app.getByRole('button', { name: /in the Chord tab$/ });

  await loadAudio(app);
  // 0.75 s per chord; the preset's chords have the default 4 beats, so 1 s.
  await openProgression(app, [1, 6, 4, 5].map((degree) => ({ degree, quality: 'major', beats: 3 })));
  await expect(chords).toHaveCount(4);
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: '▶ Play progression' }).click();
  await expect(app.getByRole('button', { name: '■ Stop' })).toBeVisible();
  // The lap is planned as it begins, a moment after the press.
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  await app.getByLabel('Load a progression').selectOption('preset:ii–V–I');
  await expect(chords).toHaveCount(3);
  // The lap under way was planned for four chords and runs out as it was; the edit is heard in the next.
  // Its fourth chord is gone, so the highlight stays on a chord that is there. Looked at once, not
  // retried: the next lap would put a wrong step right.
  // Watched inside the page, frame by frame: `expect.poll` can be a second late.
  await app.waitForFunction(() => {
    const w = window as unknown as { __started: { at: number }[]; __tap: AnalyserNode };
    const starts = w.__started.map(({ at }) => at).sort((a, b) => a - b);
    const fourth = starts.filter((at, i) => i === 0 || at - starts[i - 1] > 0.1)[3];
    return w.__tap.context.currentTime > fourth + 0.2;
  });
  expect(await app.locator('.rail .entry.on').count()).toBe(1);
  await expect.poll(async () => (await strums(app)).length, { timeout: 10_000 }).toBeGreaterThan(4);
  await app.getByRole('button', { name: 'Loop' }).click();
  await expect(app.getByRole('button', { name: '▶ Play progression' })).toBeVisible({ timeout: 10_000 });
  const times = gaps(await strums(app));
  expect(times).toHaveLength(6);
  [0.75, 0.75, 0.75, 0.75, 1, 1].forEach((gap, i) => expect(Math.abs(times[i] - gap)).toBeLessThan(0.01));
  await expect(app.locator('.rail .entry.on')).toHaveCount(1);
  await expect.poll(() => session(app)).toMatchObject({ content: { kind: 'progression', chords: { length: 3 } } });
  await app.reload();
  await expect(tab(app, 'progression')).toHaveAttribute('aria-selected', 'true');
  await expect(chords).toHaveCount(3);
});

test('a refresh brings back a chord with its bass, shape and an unsaved tuning', async ({ app }) => {
  const readout = app.locator('aside .readout');
  const bass = app.getByLabel('Bass note', { exact: true });

  await tab(app, 'chord').click();
  await app.getByLabel('Chord 1 root').selectOption('D');
  await app.getByLabel('Slash chord').check();
  await bass.selectOption({ index: 7 });
  await app.locator('summary', { hasText: 'Customise strings' }).click();
  await app.getByLabel('String 6 note').selectOption('C');
  await app.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(app.getByText(/^Shape 2 of/)).toBeVisible();
  const shape = await readout.innerText();
  const heading = await app.locator('main').getByRole('heading', { level: 2 }).innerText();
  await expect.poll(() => session(app)).toMatchObject({
    tuning: { strings: { 0: { note: 'C' } } },
    content: { kind: 'chord', slots: [{ root: 'D', bass: 7 }] },
    display: { anchor: 1 },
  });
  await app.reload();
  await expect(tab(app, 'chord')).toHaveAttribute('aria-selected', 'true');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText(heading);
  await expect(app.getByLabel('Slash chord')).toBeChecked();
  await expect(bass).toHaveValue('7');
  await expect(app.getByLabel('String 6 note')).toHaveValue('C');
  await expect(app.getByText(/^Shape 2 of/)).toBeVisible();
  await expect(readout).toHaveText(shape);
});

test('a refresh brings back a scale with its triad and the whole neck', async ({ app }) => {
  const triad = app.getByRole('button', { name: /^V\s*G$/ });
  const whole = app.getByRole('button', { name: 'Whole neck' });

  await triad.click();
  await whole.click();
  await expect.poll(() => session(app)).toMatchObject({
    content: { kind: 'scale', degree: 5 },
    display: { mode: 'whole' },
  });
  await app.reload();
  await expect(triad).toHaveAttribute('aria-pressed', 'true');
  await expect(whole).toHaveAttribute('aria-pressed', 'true');
});

test('the degree chips switch between triads and 7ths, and a refresh keeps the choice', async ({ app }) => {
  const sizes = app.getByRole('group', { name: 'Diatonic chord size' });
  const size = (name: string) => sizes.getByRole('button', { name, exact: true });
  const triad = app.getByRole('button', { name: /^V\s*G$/ });
  const seventh = app.getByRole('button', { name: /^V7\s*G7$/ });
  const legend = app.locator('.legend').getByText('7th', { exact: true });
  const showsSeventh = async () => {
    await expect(size('7ths')).toHaveAttribute('aria-pressed', 'true');
    await expect(seventh).toHaveAttribute('aria-pressed', 'true');
    await expect(legend).toBeVisible();
    await expect(app.getByRole('button', { name: 'Clear 7th' })).toBeVisible();
  };

  const save = app.getByRole('button', { name: '★ Save this view' });
  const favorites = app.getByTitle('Load this view'); // listed oldest first

  await triad.click();
  await expect(legend).toBeHidden();
  await save.click(); // a favorite with triads
  await size('7ths').click();
  await showsSeventh();
  await expect(app.getByRole('heading', { name: 'Diatonic 7ths' })).toBeVisible();
  await expect(app.locator('.chips b')).toHaveText(['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7']);
  await expect(app.locator('.chips span')).toHaveText(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5']);

  await expect.poll(() => session(app)).toMatchObject({ content: { kind: 'scale', degree: 5, sevenths: true } });
  await app.reload();
  await showsSeventh();
  await save.click(); // a favorite with 7ths

  await size('Triads').click();
  await expect(triad).toHaveAttribute('aria-pressed', 'true');
  await expect(legend).toBeHidden();
  // Stored as if it had never been switched.
  await expect.poll(async () => (await session(app)).content)
    .toEqual({ kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: 5 });

  // Each favorite brings back its own chord size.
  await favorites.last().click();
  await showsSeventh();
  await favorites.first().click();
  await expect(size('Triads')).toHaveAttribute('aria-pressed', 'true');
  await expect(triad).toHaveAttribute('aria-pressed', 'true');

  // Another scale keeps the switch and clears the degree.
  await size('7ths').click();
  await app.getByLabel('Scale', { exact: true }).selectOption('Dorian');
  await expect(size('7ths')).toHaveAttribute('aria-pressed', 'true');
  await expect(app.getByRole('button', { name: 'Clear 7th' })).toBeHidden();

  // Only seven-note scales have diatonic chords.
  await app.getByLabel('Scale', { exact: true }).selectOption('Major pentatonic');
  await expect(sizes).toBeHidden();
});

test('a scale degree opens in the Chord tab or joins its overlay, up to three chords', async ({ app }) => {
  const open = app.getByRole('button', { name: 'Open in Chord tab' });
  const add = app.getByRole('button', { name: 'Add to overlay' });
  const hint = app.getByText('The Chord tab already has three chords');
  const chip = (name: RegExp) => app.locator('.chips').getByRole('button', { name });
  const showsSlots = async (slots: [string, string][]) => {
    await expect(tab(app, 'chord')).toHaveAttribute('aria-selected', 'true');
    await expect(app.getByLabel(/^Chord \d root$/)).toHaveCount(slots.length);
    for (const [i, [root, type]] of slots.entries()) {
      await expect(app.getByLabel(`Chord ${i + 1} root`)).toHaveValue(root);
      await expect(app.getByLabel(`Chord ${i + 1} type`)).toHaveValue(type);
    }
  };

  await expect(chip(/^V\s*G$/)).toBeVisible();
  await expect(open).toBeHidden();
  await expect(add).toBeHidden();
  await chip(/^V\s*G$/).click();
  await expect(open).toBeVisible();
  // The Chord tab has not been open yet, so the chord comes alone, without the default C major.
  await add.click();
  await showsSlots([['G', 'major']]);

  await app.getByLabel('Chord 1 root').selectOption('E♭');
  await app.getByLabel('Chord 1 type').selectOption('min7');
  await app.getByRole('button', { name: '+ Add chord' }).click();
  await app.getByLabel('Chord 2 root').selectOption('A');
  await app.getByLabel('Chord 2 type').selectOption('sus4');
  await tab(app, 'scale').click();
  await app.getByRole('button', { name: '7ths', exact: true }).click();
  await expect(hint).toBeHidden();
  await add.click();
  await showsSlots([['E♭', 'min7'], ['A', 'sus4'], ['G', 'dom7']]);

  await tab(app, 'scale').click();
  await expect(add).toBeDisabled();
  await expect(hint).toBeVisible();
  await open.click();
  await showsSlots([['G', 'dom7']]);
});

test('a link to another tab starts at the first shape or root, a plain tab switch keeps the step', async ({ app }) => {
  const next = app.getByRole('button', { name: 'Next', exact: true });
  await app.getByRole('button', { name: 'Octaves', exact: true }).click();
  await tab(app, 'chord').click();
  await next.click();
  await next.click();
  await expect(app.getByText(/^Shape 3 of/)).toBeVisible();
  await tab(app, 'scale').click();
  await expect(app.getByText(/^Root 3 of/)).toBeVisible();
  await tab(app, 'chord').click();
  await expect(app.getByText(/^Shape 3 of/)).toBeVisible();

  await tab(app, 'scale').click();
  await app.locator('.chips').getByRole('button', { name: /^V\s*G$/ }).click();
  await app.getByRole('button', { name: 'Open in Chord tab' }).click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('G');
  await expect(app.getByText(/^Shape 1 of/)).toBeVisible();

  await next.click();
  await expect(app.getByText(/^Shape 2 of/)).toBeVisible();
  await app.getByRole('button', { name: 'G Mixolydian', exact: true }).click();
  await expect(tab(app, 'scale')).toHaveAttribute('aria-selected', 'true');
  await expect(app.getByText(/^Root 1 of/)).toBeVisible();
});

test('a degree spelled outside the root menu opens under its enharmonic root, and a loaded overlay counts', async ({ app }) => {
  const add = app.getByRole('button', { name: 'Add to overlay' });
  const hint = app.getByText('The Chord tab already has three chords');

  // A C major the player has seen is the tab's content: it is kept, with its bass.
  const slash = app.getByLabel('Slash chord — bass note');
  await tab(app, 'chord').click();
  await slash.check();
  const bass = await app.getByLabel('Bass note', { exact: true }).inputValue();
  await tab(app, 'scale').click();
  await app.getByLabel('Root note').selectOption('F♯');
  await app.locator('.chips').getByRole('button', { name: /E♯°$/ }).click();
  await add.click();
  await expect(app.getByLabel('Chord 1 root')).toHaveValue('C');
  await expect(app.getByLabel('Chord 2 root')).toHaveValue('F');
  await expect(app.getByLabel('Chord 2 type')).toHaveValue('dim');
  await app.getByRole('button', { name: 'Remove chord 2' }).click();
  await expect(slash).toBeChecked();
  await expect(app.getByLabel('Bass note', { exact: true })).toHaveValue(bass);

  await tab(app, 'scale').click();
  await app.getByRole('button', { name: 'Open in Chord tab' }).click();
  await expect(app.getByLabel(/^Chord \d root$/)).toHaveCount(1);
  await expect(app.getByLabel('Chord 1 root')).toHaveValue('F');
  await expect(app.getByLabel('Chord 1 type')).toHaveValue('dim');

  // Save three chords, then go back to one, so that only the favorite can fill the overlay.
  const addChord = app.getByRole('button', { name: '+ Add chord' });
  await addChord.click();
  await addChord.click();
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await app.getByRole('button', { name: 'Remove chord 3' }).click();
  await app.getByRole('button', { name: 'Remove chord 2' }).click();
  await tab(app, 'scale').click();
  await expect(add).toBeEnabled();
  await app.getByTitle('Load this view').click();
  await expect(app.getByLabel('Chord 3 root')).toBeVisible();
  await tab(app, 'scale').click();
  await expect(add).toBeDisabled();
  await expect(hint).toBeVisible();
});

test('the scales that fit a chord are listed, and one opens on the Scale tab', async ({ app }) => {
  const heading = app.getByRole('heading', { name: 'Scales that fit' });
  const entries = app.getByRole('list', { name: 'Scales that fit' }).getByRole('button');
  const showAll = app.getByRole('button', { name: /^Show all/ });
  const title = app.locator('main').getByRole('heading', { level: 2 });

  // A degree and 7ths left on the Scale tab must not reach the scale opened from the chord.
  await app.getByRole('button', { name: '7ths', exact: true }).click();
  await app.getByRole('button', { name: /^V7\s*G7$/ }).click();
  await tab(app, 'chord').click();
  await expect(entries).toHaveCount(5);
  await showAll.click();
  await expect(entries).toHaveCount(7);
  await expect(showAll).toBeHidden();
  await app.getByLabel('Slash chord — bass note').check();
  await expect(entries).toHaveCount(7);
  // B♭ is no tone of C major, so a list that counted the bass would be shorter.
  await app.getByLabel('Bass note', { exact: true }).selectOption('10');
  await expect(entries).toHaveCount(7);

  await app.getByLabel('Chord 1 type').selectOption('minor');
  await expect(entries).toHaveCount(5);
  await expect(showAll).toBeVisible();
  // Another root alone is another chord too.
  await showAll.click();
  await expect(showAll).toBeHidden();
  await app.getByLabel('Chord 1 root').selectOption('E♭');
  await expect(entries).toHaveCount(5);
  await entries.filter({ hasText: 'Dorian' }).click();
  await expect(tab(app, 'scale')).toHaveAttribute('aria-selected', 'true');
  await expect(title).toHaveText('E♭ Dorian');
  await expect(app.getByLabel('Root note')).toHaveValue('E♭');
  await expect(app.getByRole('button', { name: 'Triads', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(app.locator('.chips [aria-pressed="true"]')).toHaveCount(0);

  await tab(app, 'chord').click();
  await expect(app.getByLabel('Chord 1 root')).toHaveValue('E♭');
  await expect(app.getByLabel('Chord 1 type')).toHaveValue('minor');
  await expect(app.getByLabel('Slash chord — bass note')).toBeChecked();
  await app.getByRole('button', { name: '+ Add chord' }).click();
  await expect(heading).toBeHidden();
  await app.getByRole('button', { name: '+ Add chord' }).click();
  await expect(heading).toBeHidden();

  await tab(app, 'arpeggio').click();
  await expect(entries).toHaveText(['C Major (Ionian)', 'C Lydian']);
  await entries.last().click();
  await expect(title).toHaveText('C Lydian');
  await tab(app, 'arpeggio').click();
  await expect(title).toHaveText('Cmaj7 arpeggio');

  // A chord from a progression can have a root the menus do not list.
  await openInTab(app, hashOf({ tuning: STANDARD, content: { kind: 'chord', slots: [{ root: 'C♭', type: 'dom7' }] } }));
  await expect(title).toHaveText('C♭7');
  await entries.first().click();
  await expect(app.getByLabel('Root note')).toHaveValue('B');
  await expect(title).toHaveText('B Mixolydian');
});

test('an edit made while a fast progression loops is saved before Stop', async ({ app }) => {
  await loadAudio(app);
  // At 240 BPM one-beat chords move the step every 250 ms, sooner than the session is saved.
  await openProgression(app, [1, 4, 5, 1].map((degree) => ({ degree, quality: 'major', beats: 1 })));
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: '▶ Play progression' }).click();
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(2);
  await app.getByLabel('Key root').selectOption('D');
  await expect.poll(() => session(app)).toMatchObject({ content: { kind: 'progression', key: { root: 'D' } } });
  await expect(app.getByRole('button', { name: '■ Stop' })).toBeVisible();
  await app.reload();
  await expect(app.getByLabel('Key root')).toHaveValue('D');
});

test('a corrupt session falls back to the default view', async ({ app }) => {
  await app.getByLabel('Root note').selectOption('E');
  await app.keyboard.press('ArrowRight');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('E Major (Ionian)');
  // Runs before the app on the next load, after any write still pending on this page.
  await app.addInitScript(() => localStorage.setItem('guitar-map/session', '{"tuning":'));
  await app.reload();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C Major (Ionian)');
  await expect(app.getByText('frets 5–9', { exact: true })).toBeVisible();
});

test('loading a favorite clears the selection, on every tab', async ({ app }) => {
  const dots = neck(app).getByRole('button');
  const saved = app.getByTitle('Load this view');
  const load = () => saved.last().click(); // the newest favorite is listed last
  const loadFromSavedGroup = async () => {
    await app.getByLabel('Load a progression').selectOption({ label: await saved.last().innerText() });
  };
  const cases = [
    { name: 'scale', from: 'string 4 fret 5', to: 'string 2 fret 8', loads: [load] },
    { name: 'chord', from: 'string 5 fret 3', to: 'string 2 fret 1', loads: [load] },
    { name: 'arpeggio', from: 'string 4 fret 5', to: 'string 2 fret 8', loads: [load] },
    { name: 'progression', from: 'string 4 fret 2', to: 'string 2 fret 5', loads: [load, loadFromSavedGroup] },
  ];
  for (const { name, from, to, loads } of cases) {
    await test.step(name, async () => {
      await tab(app, name).click();
      const all = await dots.count();
      await app.getByRole('button', { name: '★ Save this view' }).click();
      for (const loadFavorite of loads) {
        await drag(app, from, to);
        await expect(app.getByText(/^Showing strings/)).toBeVisible();
        await expect(dots).not.toHaveCount(all);
        await loadFavorite();
        await expect(app.getByText(/^Showing strings/)).toBeHidden();
        await expect(dots).toHaveCount(all);
      }
    });
  }
});

test('loading a favorite stops playback', async ({ app }) => {
  await loadAudio(app);
  const save = app.getByRole('button', { name: '★ Save this view' });
  const load = app.getByTitle('Load this view').last();
  const stop = app.getByRole('button', { name: '■ Stop' });

  // Up and back down, and Loop below, keep the run from ending by itself during the check.
  await app.getByRole('button', { name: 'Up and back down' }).click();
  await save.click();
  await app.getByRole('button', { name: '▶ Play scale' }).click();
  await expect(stop).toBeVisible();
  await load.click();
  await expect(app.getByRole('button', { name: '▶ Play scale' })).toBeVisible();

  await tab(app, 'progression').click();
  await save.click();
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: '▶ Play progression' }).click();
  await expect(stop).toBeVisible();
  await load.click();
  await expect(app.getByRole('button', { name: '▶ Play progression' })).toBeVisible();

  // The Saved group is the other way to load a progression over a playing one.
  await app.getByRole('button', { name: '▶ Play progression' }).click();
  await expect(stop).toBeVisible();
  await app.getByLabel('Load a progression').selectOption({ label: await load.innerText() });
  await expect(app.getByRole('button', { name: '▶ Play progression' })).toBeVisible();
});

test('a favorite load also clears a region dragged on another tab', async ({ app }) => {
  const dots = neck(app).getByRole('button');
  const save = app.getByRole('button', { name: '★ Save this view' });
  const load = app.getByTitle('Load this view').last(); // the newest favorite is listed last
  const region = app.getByText(/^Showing strings/);

  // A progression loaded from the Progression tab, with the region left behind on the Scale tab.
  const all = await dots.count();
  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(region).toBeVisible();
  await tab(app, 'progression').click();
  await save.click();
  await load.click();
  await tab(app, 'scale').click();
  await expect(region).toBeHidden();
  await expect(dots).toHaveCount(all);

  // A scale favorite loaded from the Chord tab, with a region dragged there.
  await save.click();
  await tab(app, 'chord').click();
  await drag(app, 'string 5 fret 3', 'string 2 fret 1');
  await expect(region).toBeVisible();
  await load.click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C Major (Ionian)');
  await expect(region).toBeHidden();
  await expect(dots).toHaveCount(all);
});

test('stepping a progression follows the chords, and opens one in the Chord tab', async ({ app }) => {
  await tab(app, 'progression').click();
  await app.keyboard.press('ArrowDown');
  await expect(app.getByRole('button', { name: 'Play D7' })).toBeVisible();
  await app.getByRole('button', { name: 'Open D7 in the Chord tab' }).click();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('D7');
});

test('the stepper offers the shapes the neck draws, and a shape names what it omits', async ({ app }) => {
  const open = (type: string) =>
    openInTab(app, hashOf({
      tuning: STANDARD,
      content: { kind: 'chord', slots: [{ root: 'C', type, bass: 10 }] },
      display: { mode: 'position', octaves: 1, anchor: 0 },
    }));
  /** Steps through every shape, giving the dots and the hint of each. */
  const walk = async () => {
    const count = Number((await app.getByText(/^Shape 1 of/).innerText()).match(/of (\d+)/)![1]);
    const seen: { dots: string; hint: string }[] = [];
    for (let i = 1; i <= count; i++) {
      if (i > 1) await app.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(app.getByText(`Shape ${i} of ${count},`)).toBeVisible();
      const labels = await neck(app).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      seen.push({ dots: labels.join('|'), hint: await app.locator('p.hint').innerText() });
    }
    return seen;
  };

  // C/B♭ needs its 5th. A stepper with more shapes than the neck would draw its last one twice.
  await open('major');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toContainText('C/B♭');
  const slash = await walk();
  expect(new Set(slash.map((s) => s.dots)).size).toBe(slash.length);
  expect(slash.filter((s) => s.hint.includes('omits'))).toEqual([]);

  // C7/B♭ may leave it out.
  await open('dom7');
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toContainText('C7/B♭');
  const seventh = await walk();
  expect(new Set(seventh.map((s) => s.dots)).size).toBe(seventh.length);
  expect(seventh.some((s) => s.hint.includes('This shape omits G.'))).toBe(true);
  expect(seventh.filter((s) => s.hint.includes('Nothing complete'))).toEqual([]);
});

test('with capo 5 a drag to the far end of the neck stops at fret 24, in both orientations (TICKET-041)', async ({ app }) => {
  await openInTab(app, hashOf({
    tuning: { ...STANDARD, capo: 5 },
    content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
    window: { startFret: 5, width: 5 },
    labelMode: 'names',
    display: { mode: 'whole', octaves: 1, anchor: 0 },
  }));
  await expect(neck(app).getByText('Capo 5', { exact: true })).toBeVisible();

  for (const lefty of [false, true]) {
    await app.getByLabel('Left-handed neck').setChecked(lefty);
    const fret20 = (await neck(app).getByText('20', { exact: true }).boundingBox())!;
    const box = (await neck(app).boundingBox())!;
    // In the drawing's own units strings are 34 apart, from 22 down; its height is 252 for six.
    const y = (string: number) => box.y + ((22 + 34 * (string - 1) + 17) * box.height) / 252;
    await app.mouse.move(fret20.x + fret20.width / 2, y(3));
    await app.mouse.down();
    await app.mouse.move(lefty ? box.x + 1 : box.x + box.width - 1, y(4), { steps: 8 });
    await app.mouse.up();
    await expect(app.getByText('Showing strings 3–4, frets 20–24.'), `lefty: ${lefty}`).toBeVisible();
    await app.keyboard.press('Escape');
  }
});
