import type { Page } from '@playwright/test';
import { STANDARD, drag, expect, gaps, hashOf, loadAudio, openInTab, strums, tab, test } from './fixtures';

type Copied = { __copied: string[] };

const favorites = (page: Page) => page.evaluate(() => localStorage.getItem('guitar-map/v1'));
const copyLink = (page: Page) => page.getByRole('button', { name: 'Copy link' });

/** The view in a link, read without the app's own decoder. */
const viewIn = (link: string) => JSON.parse(Buffer.from(link.split('#v1=')[1], 'base64url').toString('utf8'));

test('Copy link copies the current view on every tab and leaves favorites alone', async ({ app }) => {
  // A stub, because parallel tests would share the real clipboard.
  await app.evaluate(() => {
    const w = window as unknown as Copied;
    w.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => void w.__copied.push(text) },
    });
  });
  // A query string is not part of the link.
  await app.evaluate(() => history.replaceState(null, '', '/?from=test'));
  // An unsaved custom tuning: "Save this view" would store it, "Copy link" must not.
  await app.getByText(/^Customise strings/).click();
  await app.getByLabel('String 1 note').selectOption('E♭');
  const before = await favorites(app);

  const views = [
    { name: 'scale', content: { kind: 'scale', root: 'C' } },
    { name: 'chord', content: { kind: 'chord', slots: [{ root: 'C' }] } },
    { name: 'arpeggio', content: { kind: 'arpeggio', root: 'C' } },
    { name: 'progression', content: { kind: 'progression', key: { root: 'C' } } },
  ];
  for (const [i, { name, content }] of views.entries()) {
    await tab(app, name).click();
    await expect(app.locator('.row', { has: copyLink(app) }).getByRole('button')).toHaveText([
      '★ Save this view',
      'Copy link',
    ]);
    await copyLink(app).click();
    await expect.poll(() => app.evaluate(() => (window as unknown as Copied).__copied.length)).toBe(i + 1);
    await expect(app.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();

    const link = await app.evaluate(() => (window as unknown as Copied).__copied.at(-1)!);
    // The address of the tab, once it was changed (TICKET-046).
    const address = i === 0 ? '' : name === 'identify' ? 'identify-chords' : name;
    expect(link.split('#')[0]).toBe(await app.evaluate((a) => `${location.origin}/${a}`, address));
    const view = viewIn(link);
    expect(view).toMatchObject({ content });
    expect(view.tuning.strings).toContainEqual({ note: 'E♭', octave: 4 });
  }
  expect(await favorites(app)).toBe(before);
});

test('without a clipboard, the link is shown selected instead', async ({ app }) => {
  const input = app.getByLabel('Link to this view');
  const root = app.getByLabel('Root note');

  for (const [kind, note] of [['rejects', 'G'], ['missing', 'A']]) {
    await app.evaluate((k) => {
      const value = k === 'rejects' ? { writeText: () => Promise.reject(new Error('denied')) } : undefined;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
    }, kind);
    await root.selectOption(note);
    await copyLink(app).click();
    await expect.poll(async () => viewIn(await input.inputValue()).content.root).toBe(note);
    await expect(input).toHaveAttribute('readonly');
    await expect(input).toBeFocused();
    expect(
      await input.evaluate((el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!)),
    ).toBe(await input.inputValue());
    await expect(app.getByText('Link copied')).toBeHidden();
  }

  // The next action in the panel takes the old link away.
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await expect(input).toBeHidden();
});

/** A clipboard that accepts everything and keeps what it was given. */
const stubClipboard = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Copied;
    w.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => void w.__copied.push(text) },
    });
  });
const copied = (page: Page) => page.evaluate(() => (window as unknown as Copied).__copied);

test('the link holds what Save would store, on the same path, and leaves saved data alone', async ({ app }) => {
  await stubClipboard(app);
  const save = app.getByRole('button', { name: '★ Save this view' });
  // Some saved data to begin with, so that "unchanged" means something.
  await app.getByText(/^Customise strings/).click();
  await app.getByLabel('String 1 note').selectOption('E♭');
  await save.click();
  // Neither the query nor an old hash belongs in the link; the path does.
  await app.evaluate(() => history.replaceState(null, '', '/some/path?from=test#old'));

  const stored = async () => JSON.parse((await favorites(app))!);
  for (const [i, name] of ['scale', 'chord', 'arpeggio', 'progression'].entries()) {
    await tab(app, name).click();
    // Away from the defaults, so a link to the initial view would not pass.
    if (name === 'scale' || name === 'arpeggio') await app.getByLabel('Root note').selectOption('F♯');

    const before = await favorites(app);
    await copyLink(app).click();
    await expect.poll(async () => (await copied(app)).length).toBe(i + 1);
    await expect(app.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();
    expect(await favorites(app)).toBe(before);

    const link = (await copied(app))[i];
    expect(link.startsWith(await app.evaluate(() => `${location.origin}/some/path#v1=`))).toBe(true);

    const count = (await stored()).favorites.length;
    await save.click();
    await expect.poll(async () => (await stored()).favorites.length).toBe(count + 1);
    const { id: _id, name: _name, ...view } = (await stored()).favorites.at(-1);
    expect(viewIn(link)).toEqual(view);
    // Saving replaces the confirmation.
    await expect(app.getByText('Link copied')).toBeHidden();
  }
});

test('a later action in the panel replaces the copy message', async ({ app }) => {
  const input = app.getByLabel('Link to this view');
  const confirmation = app.getByText('Link copied');
  await app.getByRole('button', { name: '★ Save this view' }).click();
  const actions = [
    () => app.getByTitle('Load this view').click(),
    async () => {
      app.once('dialog', (d) => void d.accept('Renamed'));
      await app.getByRole('button', { name: /^Rename / }).click();
    },
    () => app.getByRole('button', { name: /^Delete / }).click(),
  ];

  for (const act of actions) {
    await stubClipboard(app);
    await copyLink(app).click();
    await expect(confirmation).toBeVisible();
    // A failed copy takes the confirmation away, and a good one takes the input away.
    await app.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
    await copyLink(app).click();
    await expect(input).toBeVisible();
    await expect(confirmation).toBeHidden();
    await stubClipboard(app);
    await copyLink(app).click();
    await expect(confirmation).toBeVisible();
    await expect(input).toBeHidden();
    await act();
    await expect(confirmation).toBeHidden();
  }
});

// ---- opening links -------------------------------------------------------------

/** An arpeggio in a custom tuning that the tuning picker has never seen. */
const ARPEGGIO = {
  tuning: { name: 'From a friend', strings: [{ note: 'B♭', octave: 1 }, ...STANDARD.strings.slice(1)] },
  content: { kind: 'arpeggio', root: 'F♯', chord: 'min7' },
  window: { startFret: 7, width: 4 },
  labelMode: 'intervals',
  display: { mode: 'position', octaves: 1, anchor: 0 },
};

const title = (page: Page) => page.locator('main').getByRole('heading', { level: 2 });
const unreadable = (page: Page) => page.getByRole('status').filter({ hasText: 'This link could not be read.' });
/** The view a refresh would bring back. It is written a moment after a change, so poll it. */
const session = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('guitar-map/session') ?? 'null'));
/** A real startup: from the app itself, a new hash alone would not load the page. */
async function start(page: Page, url: string) {
  await page.goto('about:blank');
  await page.goto(url);
}

test('a link beats the session, leaves saved data alone, and does not come back on a refresh', async ({ app }) => {
  // A favorite, a custom tuning and a session of the user's own.
  await app.getByText(/^Customise strings/).click();
  await app.getByLabel('String 1 note').selectOption('E♭');
  await app.getByLabel('Root note').selectOption('G');
  await app.getByRole('button', { name: '★ Save this view' }).click();
  await expect.poll(async () => (await session(app))?.content.root).toBe('G');
  const before = await favorites(app);

  await start(app, `/some/path?from=test${hashOf(ARPEGGIO)}`);
  await expect(title(app)).toHaveText('F♯m7 arpeggio');
  await expect(app).toHaveURL(/\/some\/path\?from=test$/);
  await expect(unreadable(app)).toBeHidden();
  await expect.poll(() => session(app)).toEqual(ARPEGGIO);
  expect(await favorites(app)).toBe(before);

  await app.getByLabel('Root note').selectOption('A');
  await expect.poll(async () => (await session(app)).content.root).toBe('A');
  await app.reload();
  await expect(title(app)).toHaveText('Am7 arpeggio');
  await expect(app.getByText('frets 7–10', { exact: true })).toBeVisible();
  expect((await session(app)).tuning).toEqual(ARPEGGIO.tuning);
  expect(await favorites(app)).toBe(before);
});

test('a copied link opens the same view in another browser', async ({ app, browser }) => {
  await stubClipboard(app);
  await app.getByLabel('Root note').selectOption('E♭');
  await app.getByRole('button', { name: '6 frets' }).click();
  await copyLink(app).click();
  await expect.poll(async () => (await copied(app)).length).toBe(1);
  const [link] = await copied(app);

  const context = await browser.newContext();
  const other = await context.newPage();
  await other.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await other.goto(link);
  await expect(title(other)).toHaveText('E♭ Major (Ionian)');
  await expect.poll(() => session(other)).toEqual(viewIn(link));
  await context.close();
});

test('an unreadable link says so and changes nothing, at startup and in a running tab', async ({ app }) => {
  // Without a session the startup view is the default one. Wait for the first save, so none is pending.
  await expect.poll(() => session(app)).not.toBeNull();
  await app.evaluate(() => localStorage.clear());
  await start(app, '/#foo');
  await expect(unreadable(app)).toBeVisible();
  await expect(title(app)).toHaveText('C Major (Ionian)');
  await expect(app).toHaveURL(/\/$/);

  await app.getByLabel('Root note').selectOption('G');
  await expect.poll(async () => (await session(app))?.content.root).toBe('G');

  await start(app, `/?from=test${hashOf(ARPEGGIO).slice(0, -9)}`);
  await expect(unreadable(app)).toBeVisible();
  await expect(title(app)).toHaveText('G Major (Ionian)');
  await expect(app).toHaveURL(/\/\?from=test$/);
  await app.getByRole('button', { name: 'Dismiss' }).click();
  await expect(unreadable(app)).toBeHidden();

  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(app.getByText(/^Showing strings/)).toBeVisible();
  const before = await favorites(app);
  await openInTab(app, '#foo');
  await expect(unreadable(app)).toBeVisible();
  await expect(title(app)).toHaveText('G Major (Ionian)');
  await expect(app.getByText(/^Showing strings/)).toBeVisible();
  await expect(app).toHaveURL(/\/\?from=test$/);

  // A link that can be read takes the message away.
  await openInTab(app, hashOf(ARPEGGIO));
  await expect(title(app)).toHaveText('F♯m7 arpeggio');
  await expect(unreadable(app)).toBeHidden();
  await expect(app).toHaveURL(/\/arpeggio\?from=test$/);
  // Like a favorite load: the region goes, the view is saved as the session, favorites stay.
  await expect(app.getByText(/^Showing strings/)).toBeHidden();
  await expect.poll(() => session(app)).toEqual(ARPEGGIO);
  expect(await favorites(app)).toBe(before);
});

test('a link opened over a playing progression stops it and clears the region', async ({ app }) => {
  await loadAudio(app);
  await tab(app, 'progression').click();
  await drag(app, 'string 4 fret 2', 'string 2 fret 5');
  await expect(app.getByText(/^Showing strings/)).toBeVisible();
  await app.getByRole('button', { name: 'Loop' }).click();
  await app.getByRole('button', { name: '▶ Play progression' }).click();
  await expect(app.getByRole('button', { name: '■ Stop' })).toBeVisible();
  // No tempo or lengths of its own: 4 beats at 100 BPM, 2.4 s a chord.
  await expect.poll(async () => (await strums(app)).length).toBeGreaterThan(1);
  expect(Math.abs(gaps(await strums(app))[0] - 2.4)).toBeLessThan(0.01);

  await openInTab(
    app,
    hashOf({
      tuning: STANDARD,
      content: {
        kind: 'progression',
        key: { root: 'G', tonality: 'major' },
        chords: [{ degree: 2, quality: 'min7' }, { degree: 5, quality: 'dom7' }],
        step: 1,
      },
    }),
  );
  await expect(app.getByRole('button', { name: '▶ Play progression' })).toBeVisible();
  await expect(app.getByText(/^Showing strings/)).toBeHidden();
  await expect(app.getByRole('button', { name: /in the Chord tab$/ })).toHaveCount(2);
  await expect(app.getByRole('button', { name: 'Open Am7 in the Chord tab' })).toBeVisible();
  // The linked step, not one the old playback moved to.
  await expect(app.getByRole('button', { name: 'Play D7' })).toBeVisible();
});
