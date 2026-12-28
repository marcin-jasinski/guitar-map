import type { Page } from '@playwright/test';
import { expect, tab, test } from './fixtures';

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
    expect(link.split('#')[0]).toBe(await app.evaluate(() => `${location.origin}/`));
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
