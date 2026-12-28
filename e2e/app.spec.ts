import { dot, drag, expect, loadAudio, neck, played, tab, test } from './fixtures';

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
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('C');
  await app.getByLabel('Chord 1 root').selectOption('G');
  await tab(app, 'scale').click();
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('E Major (Ionian)');
  await tab(app, 'chord').click();
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('G');
});

test('a favorite survives a refresh and restores its view', async ({ app }) => {
  await tab(app, 'chord').click();
  await app.getByLabel('Chord 1 root').selectOption('A');
  await app.getByLabel('Chord 1 type').selectOption('min7');
  await app.getByLabel('Tuning preset').selectOption('DADGAD');
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await app.reload();
  await app.getByTitle('Load this view').click();
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('Am7');
  await expect(app.getByLabel('Tuning preset')).toHaveValue('DADGAD');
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
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('C Major (Ionian)');
  await expect(region).toBeHidden();
  await expect(dots).toHaveCount(all);
});

test('stepping a progression follows the chords, and opens one in the Chord tab', async ({ app }) => {
  await tab(app, 'progression').click();
  await app.keyboard.press('ArrowDown');
  await expect(app.getByRole('button', { name: 'Play D7' })).toBeVisible();
  await app.getByRole('button', { name: 'Open D7 in the Chord tab' }).click();
  await expect(app.getByRole('heading', { level: 2 })).toHaveText('D7');
});
