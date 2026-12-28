import { dot, expect, level, loadAudio, played, press, runOut, tab, test } from './fixtures';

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
