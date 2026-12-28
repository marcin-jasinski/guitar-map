import { test as base, expect, type Locator, type Page } from '@playwright/test';

type Started = { node: AudioBufferSourceNode; at: number };
type Recorder = { __started: Started[]; __tap?: AnalyserNode; __level: () => number };

/**
 * The app page, plus what it plays. Sound itself cannot be heard in a test, so every
 * recorded sample the Web Audio graph starts is kept, with its start time. Synthesised sounds
 * (oscillators) are not recorded. A start says nothing about when the sound ends, so whatever
 * reaches the speakers also feeds `__tap`, and `__level` reads its current peak.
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
      const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => AudioNode;
      AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
        // The audio library also probes the browser with offline contexts.
        if (args[0] instanceof AudioDestinationNode && this.context instanceof AudioContext) {
          if (w.__tap?.context !== this.context) w.__tap = this.context.createAnalyser();
          connect.call(this, w.__tap);
        }
        return connect.apply(this, args);
      } as typeof AudioNode.prototype.connect;
      w.__level = () => {
        if (!w.__tap) return 0;
        const wave = new Float32Array(w.__tap.fftSize);
        w.__tap.getFloatTimeDomainData(wave);
        return Math.max(...wave.map(Math.abs));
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

/** The peak level reaching the speakers now, 0 to 1. */
export const level = (page: Page) => page.evaluate(() => (window as unknown as Recorder).__level());

/**
 * Presses a control just after a note of the current run started, then listens for a second:
 * for how long sound went on, and how many samples were started. It runs inside the page, on
 * the audio clock, because a scale note rings for only about half a second.
 */
export const press = (control: Locator) =>
  control.evaluate(async (el: HTMLElement) => {
    const QUIET = 0.002;
    const w = window as unknown as Recorder;
    const clock = () => w.__tap!.context.currentTime;
    const until = async (done: () => boolean) => {
      while (!done()) await new Promise((r) => setTimeout(r, 5));
    };
    await until(() => {
      const now = clock();
      return w.__level() > QUIET && w.__started.some(({ at }) => at <= now && now - at < 0.1);
    });
    const before = w.__started.length;
    el.click();
    const pressed = clock();
    let heard = pressed;
    await until(() => {
      if (w.__level() > QUIET) heard = clock();
      return clock() - pressed > 1;
    });
    return { rang: heard - pressed, started: w.__started.length - before };
  });

/**
 * Lets the current run end by itself, pressing nothing: for how long sound went on after the
 * start of its last note. `button` is the Play/Stop button, which shows Play again at the end.
 */
export const runOut = (button: Locator) =>
  button.evaluate(async (el: HTMLElement) => {
    const QUIET = 0.002;
    const w = window as unknown as Recorder;
    const clock = () => w.__tap!.context.currentTime;
    while (!el.textContent!.includes('Play')) await new Promise((r) => setTimeout(r, 5));
    const { at } = w.__started[w.__started.length - 1];
    let heard = at;
    while (clock() - at < 1) {
      if (w.__level() > QUIET) heard = clock();
      await new Promise((r) => setTimeout(r, 5));
    }
    return heard - at;
  });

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
