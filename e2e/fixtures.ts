import { test as base, expect, type Locator, type Page } from '@playwright/test';

type Started = { node: AudioBufferSourceNode; at: number };
type Clicked = { node: OscillatorNode; at: number };
type Recorder = { __started: Started[]; __clicks: Clicked[]; __tap?: AnalyserNode; __level: () => number };

/**
 * The app page, plus what it plays. Sound itself cannot be heard in a test, so every
 * recorded sample the Web Audio graph starts is kept, with its start time. The metronome click is
 * synthesised, so oscillator starts are kept too, in a list of their own. A start says nothing about when the sound ends, so whatever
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
      w.__clicks = [];
      const startOscillator = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        // First, because the audio library probes the browser with a start time that throws.
        startOscillator.apply(this, args);
        // It also probes with offline contexts.
        if (this.context instanceof AudioContext) w.__clicks.push({ node: this, at: args[0] ?? 0 });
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

/** Samples started so far. `rate` is live: the pitch shift is applied just after the start.
 *  `seconds` is the length of the whole recording, which tells a bass sample from a guitar one. */
export const played = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Recorder).__started.map(({ node, at }) => ({
      rate: node.playbackRate.value,
      at,
      seconds: node.buffer!.duration,
    })),
  );

/** Metronome clicks started so far. `hz` is live, like `rate`: it is known once the click sounds. */
export const clicks = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Recorder).__clicks.map(({ node, at }) => ({ hz: node.frequency.value, at })),
  );

/**
 * The pitches of the samples started since the `from`-th, as fractional MIDI numbers in order of time:
 * the pitch of the recording itself, found by autocorrelation, moved by the playback rate. For low
 * notes only, C1 to about C4.
 */
export const pitches = (page: Page, from: number) =>
  page.evaluate((from) => {
    const hzOf = (buffer: AudioBuffer) => {
      const wave = buffer.getChannelData(0).subarray(buffer.sampleRate * 0.5, buffer.sampleRate * 0.75);
      const min = Math.floor(buffer.sampleRate / 270);
      const max = Math.ceil(buffer.sampleRate / 32);
      const match: number[] = [];
      for (let lag = min; lag <= max; lag++) {
        let [both, a, b] = [0, 0, 0];
        for (let i = 0; i + max < wave.length; i += 4) {
          both += wave[i] * wave[i + lag];
          a += wave[i] ** 2;
          b += wave[i + lag] ** 2;
        }
        match.push(both / Math.sqrt(a * b));
      }
      // Two periods match as well as one, so the first good peak and not the best one.
      const good = 0.95 * Math.max(...match);
      const peak = match.findIndex((m, i) => i > 0 && m >= good && m >= match[i - 1] && m > match[i + 1]);
      return buffer.sampleRate / (min + peak);
    };
    return (window as unknown as Recorder).__started
      .slice(from)
      .sort((a, b) => a.at - b.at)
      .map(({ node }) => 69 + 12 * Math.log2((hzOf(node.buffer!) * node.playbackRate.value) / 440));
  }, from);

/** The peak level reaching the speakers now, 0 to 1. */
export const level = (page: Page) => page.evaluate(() => (window as unknown as Recorder).__level());

/**
 * Presses a control just after a note or click of the current run started, then listens for a
 * second: for how long sound went on, and how many samples and clicks were started. It runs inside the page, on
 * the audio clock, because a scale note rings for only about half a second.
 */
export const press = (control: Locator) =>
  control.evaluate(async (el: HTMLElement) => {
    const QUIET = 0.002;
    const w = window as unknown as Recorder;
    const clock = () => w.__tap!.context.currentTime;
    const starts = () => [...w.__started, ...w.__clicks];
    const until = async (done: () => boolean) => {
      while (!done()) await new Promise((r) => setTimeout(r, 5));
    };
    await until(() => {
      const now = clock();
      return w.__level() > QUIET && starts().some(({ at }) => at <= now && now - at < 0.1);
    });
    const before = starts().length;
    el.click();
    const pressed = clock();
    let heard = pressed;
    await until(() => {
      if (w.__level() > QUIET) heard = clock();
      return clock() - pressed > 1;
    });
    return { rang: heard - pressed, started: starts().length - before };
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

/**
 * Clicks the neck at a cell, note or not. `string` is counted from the highest, as a guitarist does;
 * `lefty` says that the neck is mirrored.
 */
export async function clickCell(page: Page, string: number, fret: number, lefty = false) {
  // The drawing scales with the page; in its own units, frets are 46 apart from the nut end, strings 34.
  const width = await neck(page).evaluate((svg) => (svg as unknown as SVGSVGElement).viewBox.baseVal.width);
  const scale = (await neck(page).boundingBox())!.width / width;
  const fromNut = 46 + 46 * fret;
  await neck(page).click({ position: { x: (lefty ? width - fromNut : fromNut) * scale, y: (22 + 34 * (string - 1) + 17) * scale } });
}

/** Drag from one note dot to another, which isolates the box between them. */
export async function drag(page: Page, from: string, to: string) {
  // The mouse goes where it is told, on screen or not.
  await dot(page, from).scrollIntoViewIfNeeded();
  const a = (await dot(page, from).boundingBox())!;
  const b = (await dot(page, to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

/** The hash of a share link, made without the app's own encoder. */
export const hashOf = (view: unknown) => '#v1=' + Buffer.from(JSON.stringify(view)).toString('base64url');
export const STANDARD = {
  name: 'Standard',
  strings: [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([note, octave]) => ({ note, octave })),
};
/** What a link clicked in an already running tab does. */
export const openInTab = (page: Page, hash: string) => page.evaluate((h) => void (location.hash = h), hash);

type RailChord = { degree: number; quality: string; beats?: number };
/** Opens a progression in C major at 240 BPM unless told otherwise, so tests need not wait long. */
export const openProgression = (
  page: Page,
  chords: RailChord[],
  fields: { bpm?: number; beatsPerBar?: number; step?: number } = {},
) =>
  openInTab(
    page,
    hashOf({
      tuning: STANDARD,
      content: { kind: 'progression', key: { root: 'C', tonality: 'major' }, step: 0, bpm: 240, ...fields, chords },
    }),
  );

/** When each strum so far started. Its strings follow 0.045 s apart, so a wider gap is a new strum. */
export const strums = async (page: Page) => {
  const starts = (await played(page)).map(({ at }) => at).sort((a, b) => a - b);
  return starts.filter((at, i) => i === 0 || at - starts[i - 1] > 0.1);
};
/** The pitch shifts of each strum so far, string by string: what tells one voicing from another. */
export const strumPitches = async (page: Page) => {
  const out: number[][] = [];
  let last = -1;
  for (const { at, rate } of (await played(page)).sort((a, b) => a.at - b.at)) {
    if (at - last > 0.1) out.push([]);
    out[out.length - 1].push(rate);
    last = at;
  }
  return out;
};
export const gaps = (times: number[]) => times.slice(1).map((at, i) => at - times[i]);

/** Waits until a rail entry is the highlighted one, and gives that moment on the audio clock. */
export const litAt = (entry: Locator) =>
  entry.evaluate(async (el) => {
    while (!el.classList.contains('on')) await new Promise((r) => setTimeout(r, 5));
    return (window as unknown as Recorder).__tap!.context.currentTime;
  });
