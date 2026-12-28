import { test as base, expect, type Page } from '@playwright/test';

type Started = { node: AudioBufferSourceNode; at: number };
type Recorder = { __started: Started[] };

/**
 * The app page, plus what it plays. Sound itself cannot be heard in a test, so every
 * recorded sample the Web Audio graph starts is kept, with its start time. Synthesised sounds
 * (oscillators) are not recorded.
 */
export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    // The analytics script exists only on Vercel.
    await page.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.addInitScript(() => {
      const w = window as unknown as Recorder;
      w.__started = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        // The audio library probes the browser with empty and one-sample buffers.
        if ((this.buffer?.duration ?? 0) > 0.01) w.__started.push({ node: this, at: args[0] ?? 0 });
        return start.apply(this, args);
      };
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Guitar Map' })).toBeVisible();
    await use(page);
    expect(errors, 'uncaught page errors').toEqual([]);
  },
});
export { expect };

/** Samples started so far. `rate` is live: the pitch shift is applied just after the start. */
export const played = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Recorder).__started.map(({ node, at }) => ({ rate: node.playbackRate.value, at })),
  );

/** The samples load on the first gesture, and notes asked for before that are dropped. */
export async function loadAudio(page: Page) {
  const loaded = page.waitForResponse((r) => r.url().endsWith('/D5.mp3'));
  await page.getByRole('heading', { name: 'Guitar Map' }).click();
  await loaded;
  await expect(page.getByText('Loading guitar sounds…')).toBeHidden();
}

export const neck = (page: Page) => page.getByRole('group', { name: 'Fretboard' });
/** Note dots, found by the end of their label: "string 1 fret 5". */
export const dot = (page: Page, where: string) => neck(page).getByRole('button', { name: new RegExp(`${where}$`) });
export const tab = (page: Page, name: string) => page.getByRole('tab', { name });

/** Drag from one note dot to another, which isolates the box between them. */
export async function drag(page: Page, from: string, to: string) {
  const a = (await dot(page, from).boundingBox())!;
  const b = (await dot(page, to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}
