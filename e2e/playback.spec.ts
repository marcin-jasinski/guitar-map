import type { Page } from '@playwright/test';
import {
  clicks,
  dot,
  drag,
  expect,
  gaps,
  level,
  litAt,
  loadAudio,
  openProgression,
  pitches,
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

const inTime = (notes: { at: number }[], gap: number) => {
  for (const each of gaps(notes.map(({ at }) => at))) expect(Math.abs(each - gap)).toBeLessThan(0.01);
};
const ratesOf = (notes: { rate: number }[]) => notes.map(({ rate }) => rate);

test('a scale loops in time, and a change of position or tempo is heard from the next lap', async ({ app }) => {
  await loadAudio(app);
  const button = app.locator('button.grow');
  const loop = app.getByRole('button', { name: 'Loop' });
  const bpm = app.getByLabel('BPM');
  const shows = async (tempo: string, looping: boolean) => {
    await expect(bpm).toHaveValue(tempo);
    await expect(loop).toHaveAttribute('aria-pressed', String(looping));
  };
  await shows('100', false);
  for (const [typed, tempo] of [['20', '40'], ['119.6', '120'], ['300', '240'], ['300', '240'], ['', '240']]) {
    await bpm.fill(typed);
    await bpm.press('Enter');
    await expect(bpm).toHaveValue(tempo);
  }

  // Frets 5-9 hold twelve notes, A2 to C5. One fret up they are twelve again, C3 to D5.
  const LAP = 12;
  await app.getByLabel('Scale', { exact: true }).selectOption('Major pentatonic');
  await button.click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(0);
  await loop.click(); // during the lap, so another follows
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(LAP);
  await app.getByRole('button', { name: 'higher frets' }).click();
  await bpm.fill('160');
  await bpm.press('Enter');
  const before = (await played(app)).length;
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(before + LAP);
  await loop.click();
  await expect(button).toHaveText('▶ Play scale');

  // The old notes and spacing run to the end of a whole lap, however late the change came.
  const notes = await played(app);
  expect(notes.length % LAP, 'whole laps only').toBe(0);
  const slower = gaps(notes.map(({ at }) => at)).findIndex((gap) => gap > 0.15);
  expect(slower).toBeGreaterThanOrEqual(2 * LAP);
  expect(slower % LAP).toBe(0);
  inTime(notes.slice(0, slower + 1), 0.125);
  inTime(notes.slice(slower), 0.1875);
  const [low, high] = [ratesOf(notes.slice(0, LAP)), ratesOf(notes.slice(slower, slower + LAP))];
  for (let i = 0; i < slower; i += LAP) expect(ratesOf(notes.slice(i, i + LAP))).toEqual(low);
  expect(high.slice(0, -1)).toEqual(low.slice(1));
  expect(high).not.toEqual(low);

  // One tempo and one loop for both tabs, and neither is saved.
  await loop.click();
  await tab(app, 'arpeggio').click();
  await shows('160', true);
  await app.reload();
  await shows('100', false);
});

test('up and back down loops without repeating the lowest note, down to one note or none', async ({ app }) => {
  await loadAudio(app);
  await tab(app, 'arpeggio').click();
  const button = app.locator('button.grow');
  const loop = app.getByRole('button', { name: 'Loop' });
  const root = app.getByLabel('Root note');
  const type = app.getByLabel('Chord type');
  await root.selectOption('B');
  await type.selectOption('dom7');
  await drag(app, 'string 4 fret 7', 'string 5 fret 9'); // F♯ A B
  await app.getByRole('button', { name: 'Up and back down' }).click();

  // One run at 100 BPM: up, back down, and it ends on its first note.
  await button.click();
  await expect(button).toHaveText('■ Stop');
  await expect(button).toHaveText('▶ Play arpeggio');
  const once = await played(app);
  expect(once).toHaveLength(5);
  inTime(once, 0.3);
  const [low, middle, high] = ratesOf(once);
  expect(new Set([low, middle, high]).size).toBe(3);
  expect(ratesOf(once)).toEqual([low, middle, high, middle, low]);

  /** The notes of a loop that is switched off once it has gone on for a while. */
  const looped = async () => {
    const n = (await played(app)).length;
    await loop.click();
    await button.click();
    await expect.poll(async () => (await played(app)).length).toBeGreaterThan(n + 9);
    await loop.click();
    await expect(button).toHaveText('▶ Play arpeggio');
    return (await played(app)).slice(n);
  };
  await app.getByLabel('BPM').fill('240');
  const laps = await looped();
  inTime(laps, 0.125);
  expect(laps.length % 4, 'whole laps and the closing note').toBe(1);
  // The pitch of the last note is known only once it sounds.
  expect(ratesOf(laps).slice(0, -1)).toEqual(laps.slice(0, -1).map((_, i) => [low, middle, high, middle][i % 4]));
  await expect.poll(async () => ratesOf(await played(app)).pop()).toBe(low);

  await root.selectOption('A♭'); // F♯ alone, its seventh
  const lone = await looped();
  inTime(lone, 0.125);
  expect(new Set(ratesOf(lone.slice(0, -1)))).toEqual(new Set([low]));

  // The selection loses its last note while looping, which ends the loop; then there is nothing to play.
  await loop.click();
  await button.click();
  await expect(button).toHaveText('■ Stop');
  await type.selectOption('major');
  await expect(button).toHaveText('▶ Play arpeggio');
  const n = (await played(app)).length;
  await button.click();
  await expect(button).toHaveText('▶ Play arpeggio');
  expect(await played(app)).toHaveLength(n);
});

test('Stop, a tab change and a favorite end a scale loop', async ({ app }) => {
  await loadAudio(app);
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByLabel('BPM').fill('240');
  for (const control of [app.getByRole('button', { name: '■ Stop' }), tab(app, 'chord'), app.getByTitle('Load this view')]) {
    await tab(app, 'scale').click();
    // Three notes, so the second that `press` listens for would hold more than one lap.
    await drag(app, 'string 6 fret 5', 'string 6 fret 8');
    await app.getByRole('button', { name: '▶ Play scale' }).click();
    await expect.poll(async () => (await played(app)).length).toBeGreaterThan(0);
    const { rang, started } = await press(control);
    expect(rang).toBeLessThan(CUT);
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

test('the count-in clicks one bar before the first lap only, and Click marks every beat', async ({ app }) => {
  await loadAudio(app);
  // Bars of 0.75 s, each a chord with one strum on beat 1. The second chord is the current one.
  await openProgression(app, [{ ...I, beats: 3 }, { ...V, beats: 3 }], { beatsPerBar: 3, step: 1 });
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: 'Count-in' }).click();
  await app.locator('button.grow').click();
  const lit = await litAt(app.locator('.rail .entry').nth(0));
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(3);

  const lead = await clicks(app);
  expect(lead, 'one bar, and none in the second lap').toHaveLength(3);
  const [high, low] = lead.map(({ hz }) => hz);
  expect(high).toBeGreaterThan(low);
  expect(lead[2].hz).toBe(low);
  const [firstStrum] = await strums(app);
  for (const gap of gaps([...lead.map(({ at }) => at), firstStrum])) expect(Math.abs(gap - 0.25)).toBeLessThan(0.01);
  expect(lit, 'the highlight waits for the first strum').toBeGreaterThan(firstStrum - 0.05);

  // Over a lap of six beats, so a lap boundary is among them wherever Click was switched on. The
  // last click may not sound yet, and then its pitch is not known.
  await app.getByRole('button', { name: 'Click', exact: true }).click();
  await expect.poll(async () => (await clicks(app)).length).toBeGreaterThan(3 + 8);
  const beats = (await clicks(app)).slice(3, -1);
  for (const gap of gaps(beats.map(({ at }) => at))) expect(Math.abs(gap - 0.25)).toBeLessThan(0.01);
  const bars = await strums(app);
  for (const { hz, at } of beats) {
    const first = bars.some((strum) => Math.abs(strum - at) < 0.01);
    expect(hz).toBe(first ? high : low);
  }
});

test('Click and Chords act within the lap, and Click alone is a plain metronome', async ({ app }) => {
  await loadAudio(app);
  // A strum every 0.5 s, six in a lap, and twelve beats. Without Loop, so there is no next lap.
  await openProgression(app, [{ ...I, beats: 4 }, { ...V, beats: 8 }], { beatsPerBar: 2 });
  const button = app.locator('button.grow');
  const click = app.getByRole('button', { name: 'Click', exact: true });
  const chords = app.getByRole('button', { name: 'Chords', exact: true });
  await button.click();
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  await chords.click();
  await click.click();
  const before = (await played(app)).length;
  await expect.poll(async () => (await clicks(app)).length).toBeGreaterThan(2);
  expect(await played(app), 'clicks, and no further strum').toHaveLength(before);

  await click.click();
  await chords.click();
  const clicked = (await clicks(app)).length;
  await expect(button).toHaveText('▶ Play progression');
  expect(await clicks(app)).toHaveLength(clicked);
  expect((await played(app)).length).toBeGreaterThan(before);
  expect((await strums(app)).length, 'some strums were left out').toBeLessThan(6);

  // The plain metronome, from Play: the highlight goes from the second chord to the first and back.
  await click.click();
  await chords.click();
  const samples = (await played(app)).length;
  const entries = app.locator('.rail .entry');
  await expect(entries.nth(1)).toHaveClass(/\bon\b/);
  await button.click();
  await litAt(entries.nth(0));
  const lit = await litAt(entries.nth(1));
  await expect(button).toHaveText('▶ Play progression');
  const beats = (await clicks(app)).slice(clicked).map(({ at }) => at);
  expect(beats, 'one lap').toHaveLength(12);
  for (const gap of gaps(beats)) expect(Math.abs(gap - 0.25)).toBeLessThan(0.01);
  expect(lit).toBeGreaterThan(beats[4] - 0.05);
  expect(await played(app)).toHaveLength(samples);

  // Count-in on, Click and Chords off: two clicks, silence while the highlight goes through the
  // one lap, and the end of it.
  await click.click();
  await app.getByRole('button', { name: 'Count-in' }).click();
  const soFar = (await clicks(app)).length;
  await button.click();
  const counted = await litAt(entries.nth(0));
  await litAt(entries.nth(1));
  await expect(button).toHaveText('▶ Play progression');
  const lead = (await clicks(app)).slice(soFar).map(({ at }) => at);
  expect(lead, 'the count-in alone').toHaveLength(2);
  expect(counted, 'the highlight waits out the count-in').toBeGreaterThan(lead[1] + 0.2);
  expect(await played(app)).toHaveLength(samples);
});

test('Stop silences pending clicks, in the count-in and in a lap', async ({ app }) => {
  await loadAudio(app);
  await openProgression(app, [{ ...I, beats: 1 }, { ...V, beats: 8 }], { beatsPerBar: 2 });
  const button = app.locator('button.grow');
  await app.getByRole('button', { name: 'Count-in' }).click();

  // `press` listens for a second, in which the count-in would have ended and the chords begun.
  await button.click();
  expect((await press(button)).started).toBe(0);
  expect(await played(app), 'stopped in the count-in').toHaveLength(0);

  await app.getByRole('button', { name: 'Click', exact: true }).click();
  await button.click();
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  expect((await press(button)).started).toBe(0);

  // Stop and Play within one task: the new run is heard, and the old one does not come back.
  await button.click();
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);
  const n = await button.evaluate((el: HTMLElement) => {
    el.click();
    el.click();
    return (window as unknown as { __clicks: unknown[] }).__clicks.length;
  });
  await expect.poll(async () => (await clicks(app)).length).toBeGreaterThan(n + 3);
  const starts = (await clicks(app)).slice(n).map(({ at }) => at);
  for (const gap of gaps(starts)) expect(Math.abs(gap - 0.25)).toBeLessThan(0.01);
  await expect.poll(() => level(app)).toBeGreaterThan(0.01);

  // The session comes back after a reload, the three switches do not (TICKET-033).
  await app.getByRole('button', { name: 'Chords', exact: true }).click();
  await app.reload();
  const toggles = app.getByRole('group', { name: 'Metronome' }).getByRole('button');
  await expect(toggles).toHaveText(['Click', 'Count-in', 'Chords']);
  for (const [i, on] of ['false', 'false', 'true'].entries())
    await expect(toggles.nth(i)).toHaveAttribute('aria-pressed', on);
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

const pickTuning = (app: Page, name: string) => app.getByLabel('Tuning preset').selectOption(name);
/** A bass sample lasts 6 s, or 10.3 s for the highest one. */
const isBass = ({ seconds }: { seconds: number }) => [6.01, 10.27].some((s) => Math.abs(s - seconds) < 0.02);

/** Holds back the bass samples until the returned function is called. */
async function holdBass(app: Page) {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await app.route('**/bass-electric/*.mp3', async (r) => {
    await held;
    await r.continue();
  });
  return release;
}

test('the bass samples load with the first bass tuning, once, and play at the right pitch', async ({ app }) => {
  const samples: string[] = [];
  app.on('request', (r) => {
    if (r.url().endsWith('.mp3')) samples.push(r.url().split('/').slice(-2).join('/'));
  });
  const BASS = ['Cs1', 'Cs2', 'Cs3', 'G1', 'G2', 'G3'].map((n) => `bass-electric/${n}.mp3`);
  const release = await holdBass(app);
  await loadAudio(app);
  await pickTuning(app, 'Drop D');
  await pickTuning(app, '7-string standard');
  expect(samples).toHaveLength(8);
  expect(samples.filter((s) => s.startsWith('bass'))).toEqual([]);

  await pickTuning(app, 'Bass — standard');
  const loading = app.getByText('Loading bass sounds…');
  await expect(loading).toBeVisible();
  await app.getByRole('button', { name: 'Whole neck' }).click();
  await dot(app, 'open string 4').click();
  release();
  await expect(loading).toBeHidden();
  expect(await played(app), 'dropped, not queued').toHaveLength(0);

  /** What an action plays: bass samples only, at these pitches. */
  const plays = async (act: () => Promise<void>, midis: number[]) => {
    const n = (await played(app)).length;
    await act();
    await expect.poll(async () => (await pitches(app, n)).map(Math.round)).toEqual(midis);
    for (const pitch of await pitches(app, n)) expect(Math.abs(pitch - Math.round(pitch))).toBeLessThan(0.3);
    expect((await played(app)).slice(n).every(isBass)).toBe(true);
  };
  await plays(() => dot(app, 'open string 4').click(), [28]); // E1
  await plays(() => dot(app, 'open string 3').click(), [33]); // A1
  await plays(() => dot(app, 'open string 1').click(), [43]); // G2
  await drag(app, 'open string 4', 'string 4 fret 3'); // E F G
  await plays(() => app.getByRole('button', { name: '▶ Play scale' }).click(), [28, 29, 31]);
  await expect(app.getByRole('button', { name: '▶ Play scale' })).toBeVisible();
  await tab(app, 'chord').click();
  await app.getByRole('button', { name: 'Whole neck' }).click(); // clears the dragged region
  await drag(app, 'string 4 fret 3', 'string 2 fret 2'); // G C E
  await plays(() => app.getByRole('button', { name: 'Play C', exact: true }).click(), [31, 36, 40]);

  await pickTuning(app, 'Standard');
  await pickTuning(app, 'Bass — 5-string');
  await expect(loading).toBeHidden();
  expect(samples.slice(8).sort(), 'each once').toEqual(BASS);

  // Restored on a bass tuning, the session loads the bass alone, and only after a gesture.
  await expect.poll(() => app.evaluate(() => localStorage.getItem('guitar-map/session'))).toContain('Bass — 5-string');
  samples.length = 0;
  await app.reload();
  await expect(app.getByLabel('Tuning preset')).toHaveValue('Bass — 5-string');
  expect(samples).toEqual([]);
  await app.getByRole('heading', { name: 'Guitar Map' }).click();
  await expect.poll(() => [...samples].sort()).toEqual(BASS);
  await expect(loading).toBeHidden();
  await plays(() => dot(app, 'string 3 fret 3').click(), [36]); // C2
  expect(samples).toHaveLength(6);

  // The guitar's samples follow when a guitar tuning is chosen.
  await pickTuning(app, 'Standard');
  await expect.poll(() => samples.filter((s) => s.startsWith('guitar')).length).toBe(8);
  await expect(app.getByText('Loading guitar sounds…')).toBeHidden();
  const n = (await played(app)).length;
  await dot(app, 'string 5 fret 3').click();
  await expect.poll(async () => (await played(app)).length).toBe(n + 1);
  expect(isBass((await played(app))[n])).toBe(false);
});

test('a progression goes on in silence while the bass samples load, and the guitar comes back without them', async ({ app }) => {
  const release = await holdBass(app);
  await loadAudio(app);
  // A strum every 0.75 s, two in a lap.
  await openProgression(app, [{ ...I, beats: 3 }, { ...V, beats: 3 }]);
  const button = app.locator('button.grow');
  const entries = app.locator('.rail .entry');
  await app.getByRole('button', { name: 'Loop' }).click();
  await button.click();

  /** Changes to the bass, then goes to the start of the first lap that has it. */
  const toSilence = async () => {
    await pickTuning(app, 'Bass — standard');
    await litAt(entries.nth(0));
    await litAt(entries.nth(1));
    await litAt(entries.nth(0));
    return (await played(app)).length;
  };
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(0);
  const silent = await toSilence();
  expect((await strums(app)).length % 2, 'the lap under way was finished').toBe(0);
  await litAt(entries.nth(1));
  await litAt(entries.nth(0));
  expect(await played(app), 'a whole lap without a sample').toHaveLength(silent);
  await expect(button).toHaveText('■ Stop');

  await pickTuning(app, 'Standard');
  await expect(app.getByText('Loading guitar sounds…')).toBeHidden();
  // Heard by the start of the next lap, not later.
  await litAt(entries.nth(1));
  await litAt(entries.nth(0));
  expect((await played(app)).length).toBeGreaterThan(silent);

  const again = await toSilence();
  await litAt(entries.nth(1));
  expect(await played(app)).toHaveLength(again);
  expect((await played(app)).some(isBass)).toBe(false);
  release();
  await expect.poll(async () => (await played(app)).filter(isBass).length).toBeGreaterThan(4);
  expect((await played(app)).slice(again).every(isBass)).toBe(true);

  const starts = await strums(app);
  const beats = starts.map((at) => (at - starts[0]) / 0.75);
  for (const beat of beats) expect(Math.abs(beat - Math.round(beat)), 'on the grid').toBeLessThan(0.02);
  const guitar = (await played(app)).filter((s) => !isBass(s)).map(({ at }) => at);
  const back = beats.find((_, i) => i > 0 && starts[i] - starts[i - 1] > 1);
  expect(Math.round(back!) % 2, 'the guitar comes back at the start of a lap').toBe(0);
  expect(guitar.some((at) => at > starts[0] + back! * 0.75 - 0.01)).toBe(true);
});

test('a scale changes instrument between two laps, its closing note included, and Stop silences it', async ({ app }) => {
  await loadAudio(app);
  await pickTuning(app, 'Bass — standard');
  await expect(app.getByText('Loading bass sounds…')).toBeHidden();
  await pickTuning(app, 'Standard');

  const LAP = 12; // frets 5-9, as in the scale loop above
  await app.getByLabel('Scale', { exact: true }).selectOption('Major pentatonic');
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByLabel('BPM').fill('240');
  await app.getByRole('button', { name: '▶ Play scale' }).click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(0);
  await pickTuning(app, 'Bass — standard');
  await expect.poll(async () => (await played(app)).filter(isBass).length).toBeGreaterThan(4);

  const notes = await played(app);
  const change = notes.findIndex(isBass);
  expect(change).toBeGreaterThan(0);
  expect(change % LAP, 'whole laps on the guitar').toBe(0);
  expect(notes.slice(change).every(isBass)).toBe(true);
  inTime(notes, 0.125);

  const { rang, started } = await press(app.getByRole('button', { name: '■ Stop' }));
  expect(rang).toBeLessThan(CUT);
  expect(started).toBe(0);

  // One run up and back down on the bass, switched under way: the closing note stays on the bass.
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: 'Up and back down' }).click();
  const n = (await played(app)).length;
  await app.getByRole('button', { name: '▶ Play scale' }).click();
  await expect.poll(async () => (await played(app)).length).toBeGreaterThan(n);
  await pickTuning(app, 'Standard');
  await expect(app.getByRole('button', { name: '■ Stop' })).toBeVisible();
  await expect(app.getByRole('button', { name: '▶ Play scale' })).toBeVisible();
  const run = (await played(app)).slice(n);
  expect(run.length % 2, 'up, down and the closing note').toBe(1);
  expect(run.every(isBass)).toBe(true);
});
