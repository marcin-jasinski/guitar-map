import {
  dot,
  expect,
  gaps,
  level,
  litAt,
  loadAudio,
  openProgression,
  played,
  press,
  runOut,
  strumPitches,
  strums,
  tab,
  test,
} from './fixtures';

/** A cut is a 40 ms fade; left alone, a note pressed just after its start rings for over 0.35 s. */
const CUT = 0.25;

test('Stop, a tab change and a favorite cut a run; Play works straight after and a finished run rings out', async ({ app }) => {
  const samples: string[] = [];
  const scripts: string[] = [];
  app.on('request', (r) => {
    if (r.url().endsWith('.mp3')) samples.push(r.url());
    if (r.resourceType() === 'script') scripts.push(r.url());
  });
  await loadAudio(app);
  expect(scripts, 'the audio library loads on the first gesture').not.toHaveLength(0);

  const play = app.getByRole('button', { name: '▶ Play scale' });
  const stop = app.getByRole('button', { name: '■ Stop' });
  const upDown = app.getByRole('button', { name: 'Up and back down' });
  await upDown.click();
  await app.getByRole('button', { name: '★ Save this view' }).click();

  for (const control of [stop, tab(app, 'chord'), app.getByTitle('Load this view')]) {
    await tab(app, 'scale').click();
    await play.click();
    const { rang, started } = await press(control);
    expect(rang).toBeLessThan(CUT);
    expect(started).toBe(0);
  }

  // Straight after Stop, before the old output is disposed, a new run is heard. It goes one way
  // only, to keep short the wait for its end.
  await tab(app, 'scale').click();
  await upDown.click();
  await play.click();
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);
  await stop.click();
  const n = (await played(app)).length;
  await play.click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(n + 1);
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);

  // Left to end by itself, the run is not faded: its last note rings for its 0.48 s, well past
  // the end of the run 0.3 s after that note started.
  expect(await runOut(app.locator('button.grow'))).toBeGreaterThan(0.4);
  // The stopped run does not come back: its notes would start on top of the new ones.
  const starts = (await played(app)).slice(n).map((s) => s.at);
  expect(Math.min(...starts.slice(1).map((at, i) => at - starts[i]))).toBeGreaterThan(0.2);

  expect(samples).toHaveLength(8);
  expect(new Set(samples).size).toBe(8);
});

test('a clicked note rings on after Stop and after a tab change', async ({ app }) => {
  await loadAudio(app);
  await app.getByRole('button', { name: 'Up and back down' }).click();
  for (const control of [app.getByRole('button', { name: '■ Stop' }), tab(app, 'chord')]) {
    await app.getByRole('button', { name: '▶ Play scale' }).click();
    await dot(app, 'string 1 fret 5').click();
    const { rang, started } = await press(control);
    expect(rang).toBeGreaterThan(2 * CUT);
    expect(started).toBe(0);
  }
});

const I = { degree: 1, quality: 'major' };
const V = { degree: 5, quality: 'major' };

test('a progression loops in time without a gap, and the highlight follows it', async ({ app }) => {
  await loadAudio(app);
  // 0.25 s per beat and a strum every 2 beats: C, C again, G, all 0.5 s apart.
  await openProgression(app, [{ ...I, beats: 4 }, { ...V, beats: 2 }], { beatsPerBar: 2 });
  const button = app.locator('button.grow');
  const loop = app.getByRole('button', { name: 'Loop' });
  await loop.click();
  await button.click();
  await expect(button).toHaveText('■ Stop');

  // A voicing stepped during the lap: C's second strum is still the old shape, the next lap has the new.
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  await app.getByRole('button', { name: 'Higher voicing' }).click();

  const lit = await litAt(app.locator('.rail .entry').nth(1));
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(6);
  const starts = await strums(app);
  for (const gap of gaps(starts)) expect(Math.abs(gap - 0.5)).toBeLessThan(0.01);
  // Up to a frame early; a slow machine may be late, but not by a whole strum.
  expect(lit).toBeGreaterThan(starts[2] - 0.05);
  expect(lit).toBeLessThan(starts[3]);

  const [first, again, , nextLap, nextAgain] = await strumPitches(app);
  expect(again).toEqual(first);
  expect(nextLap).not.toEqual(first);
  expect(nextAgain).toEqual(nextLap);

  await loop.click();
  await expect(button).toHaveText('▶ Play progression');
  const n = (await strums(app)).length;
  expect(n % 3).toBe(0);

  // Without Loop it is one lap, and its last strum rings out: 0.5 s, past the end of playback.
  await button.click();
  expect(await runOut(button)).toBeGreaterThan(0.4);
  expect(await strums(app)).toHaveLength(n + 3);

  // Every chord removed while looping: Stop stays usable, and the empty lap ends playback.
  await loop.click();
  await button.click();
  await app.getByRole('button', { name: 'Edit progression' }).click();
  const remove = app.getByRole('button', { name: 'Remove chord' });
  await remove.first().click();
  await remove.first().click();
  await expect(button).toHaveText('■ Stop');
  await expect(button).toBeEnabled();
  await expect(button).toHaveText('▶ Play progression');
  await expect(button).toBeDisabled();
});

test('a tempo change is heard from the next lap', async ({ app }) => {
  await loadAudio(app);
  // At 240 BPM both chords last 0.5 s, so a lap is two strums.
  await openProgression(app, [{ ...I, beats: 2 }, { ...V, beats: 2 }]);
  const button = app.locator('button.grow');
  const bpm = app.getByLabel('BPM', { exact: true });
  await app.getByRole('button', { name: 'Loop' }).click();
  await button.click();
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  await bpm.fill('120');
  await bpm.press('Enter');
  const before = (await strums(app)).length;
  await expect.poll(async () => (await strums(app)).length, { timeout: 10_000 }).toBeGreaterThan(before + 3);

  // The old spacing runs to the end of a whole lap, however late the change came; then all is slower.
  const spacing = gaps(await strums(app));
  const slower = spacing.findIndex((gap) => gap > 0.75);
  expect(slower).toBeGreaterThanOrEqual(2);
  expect(slower % 2).toBe(0);
  spacing.forEach((gap, i) => expect(Math.abs(gap - (i < slower ? 0.5 : 1))).toBeLessThan(0.01));
});

test('Stop silences a progression, pending and ringing, and leaves the step', async ({ app }) => {
  await loadAudio(app);
  await openProgression(app, [{ ...I, beats: 1 }, { ...V, beats: 8 }], { bpm: 60 });
  const play = app.getByRole('button', { name: '▶ Play progression' });
  const stop = app.getByRole('button', { name: '■ Stop' });
  const entries = app.locator('.rail .entry');

  // `press` listens for a second, in which the second chord would have started.
  await play.click();
  const { rang, started } = await press(stop);
  expect(rang).toBeLessThan(CUT);
  expect(started).toBe(0);
  await expect(entries.nth(0)).toHaveClass(/\bon\b/);

  // Stop between a strum being handed to Web Audio and its sounding: the highlight, still due,
  // does not move to it.
  await entries.nth(1).click();
  const ahead = await stop.or(play).evaluate(async (el: HTMLElement) => {
    const w = window as unknown as { __started: { at: number }[]; __tap: AnalyserNode };
    const clock = () => w.__tap.context.currentTime;
    const n = w.__started.length;
    el.click();
    while (w.__started.length === n) await new Promise((r) => setTimeout(r, 1));
    const { at } = w.__started[n];
    const ahead = at - clock();
    el.click();
    while (clock() < at + 0.3) await new Promise((r) => setTimeout(r, 5));
    return ahead;
  });
  expect(ahead, 'Stop came before the strum').toBeGreaterThan(0);
  await expect(entries.nth(1)).toHaveClass(/\bon\b/);

  // The second chord rings for 4 s.
  await play.click();
  await litAt(entries.nth(1));
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);
  await stop.click();
  await expect.poll(() => level(app), { timeout: 1000 }).toBeLessThan(0.002);

  // Straight after Stop, before the old output is disposed, a new run is heard.
  await play.click();
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);
  await stop.click();
  const n = (await played(app)).length;
  await play.click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(n);
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);
});

test('a progression needs loaded samples to start, and "Solo on" stops it', async ({ app }) => {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await app.route('**/*.mp3', async (r) => {
    await held;
    await r.continue();
  });
  await openProgression(app, [{ ...I, beats: 1 }, { ...V, beats: 1 }], { bpm: 60, step: 1 });
  const button = app.locator('button.grow');
  const entries = app.locator('.rail .entry');

  const requested = app.waitForRequest('**/*.mp3');
  await button.click();
  await requested;
  await button.click();
  await expect(button).toHaveText('▶ Play progression');
  release();
  await expect(app.getByText('Loading guitar sounds…')).toBeHidden();
  await expect(button).toHaveText('▶ Play progression');
  await expect(entries.nth(1)).toHaveClass(/\bon\b/);
  expect(await played(app)).toHaveLength(0);

  // The next strum would fall in the second that `press` listens for.
  await button.click();
  const { rang, started } = await press(app.getByRole('button', { name: /^Solo on/ }));
  expect(rang).toBeLessThan(CUT);
  expect(started).toBe(0);
  await expect(button).toHaveText('▶ Play scale');
  await tab(app, 'progression').click();
  await expect(entries.nth(0)).toHaveClass(/\bon\b/);
});
