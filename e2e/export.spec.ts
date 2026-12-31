import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { drag, expect, neck, tab, test } from './fixtures';

/** Clicks an export button and returns the file it downloads. */
async function save(page: Page, kind: 'SVG' | 'PNG') {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: kind, exact: true }).click(),
  ]);
  return { name: download.suggestedFilename(), data: await readFile(await download.path()) };
}

/** What a viewer finds in an exported SVG, parsed as strict XML and drawn without the app's stylesheet. */
const inspect = (page: Page, text: string) =>
  page.evaluate(async (source) => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    const root = doc.documentElement as unknown as SVGSVGElement;
    const [x, y, width, height] = root.getAttribute('viewBox')!.split(' ').map(Number);
    const rect = root.querySelector('rect')!;
    const attributes = (el: Element, names: string[]) => names.map((n) => el.getAttribute(n));

    const frame = document.createElement('iframe');
    document.body.append(frame);
    const shown = frame.contentDocument!.importNode(root, true);
    frame.contentDocument!.body.append(shown);
    const box = shown.querySelector('text')!.getBBox();
    frame.remove();

    const probe = document.createElement('i');
    probe.style.color = 'var(--panel)';
    document.body.append(probe);
    const panel = getComputedStyle(probe).color;
    probe.style.color = rect.getAttribute('fill')!;
    const background = getComputedStyle(probe).color;
    probe.remove();

    return {
      broken: doc.querySelector('parsererror') !== null,
      viewBox: { x, y, width, height },
      size: attributes(root, ['width', 'height']).map(Number),
      backgroundBox: attributes(rect, ['x', 'y', 'width', 'height']).map(Number),
      backgroundIsPanel: background === panel,
      title: root.querySelector('text')!.textContent,
      titleFits: box.width > 0 && box.x >= x && box.x + box.width <= x + width && box.y >= y && box.y + box.height <= 14,
      texts: [...root.querySelectorAll('text')].map((t) => t.textContent),
      notes: [...root.querySelectorAll('[aria-label*=" string "], [aria-label*=" fret "]')].map((n) => n.getAttribute('aria-label')),
      leftovers: root.querySelectorAll('[class], [tabindex], [role="button"], [fill="transparent"], [style*="6px, 4px"]').length,
    };
  }, text);

/**
 * How the exported file, drawn without the app's stylesheet, differs from the neck on screen:
 * element by element, leaving out the added background and title, and what is not exported.
 */
const drift = (page: Page, text: string) =>
  page.evaluate((source) => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
    const shown = frame.contentDocument!.importNode(root, true);
    frame.contentDocument!.body.append(shown);
    shown.querySelector(':scope > rect')!.remove();
    shown.querySelector(':scope > text')!.remove();

    const live = document.querySelector('svg[aria-label="Fretboard"]')!;
    const before = [...live.querySelectorAll('*')].filter((el) => !el.matches('.marquee, .fretzone'));
    const after = [...shown.querySelectorAll('*')];
    const found: string[] = [];
    if (before.length !== after.length) found.push(`${before.length} elements on screen, ${after.length} in the file`);
    else
      before.forEach((el, i) => {
        const a = getComputedStyle(el);
        const b = frame.contentWindow!.getComputedStyle(after[i]);
        for (const name of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'stop-color',
          'font-family', 'font-size', 'font-weight', 'text-anchor', 'paint-order']) {
          const [want, got] = [a.getPropertyValue(name), b.getPropertyValue(name)];
          if (want !== got) found.push(`${el.tagName} ${i} ${name}: ${want} became ${got}`);
        }
      });
    frame.remove();
    return found;
  }, text);

test('the SVG stands on its own, in light and dark theme', async ({ app }) => {
  const backgrounds = new Set<string>();
  for (const colorScheme of ['light', 'dark'] as const) {
    await app.emulateMedia({ colorScheme });
    const { name, data } = await save(app, 'SVG');
    const text = data.toString('utf8');
    expect(name).toBe('c-major-ionian-standard-frets-5-9.svg');
    expect(text).not.toContain('var(');
    expect(text).not.toContain('class=');
    expect(await drift(app, text)).toEqual([]);

    const image = await inspect(app, text);
    const { x, y, width, height } = image.viewBox;
    expect(image).toMatchObject({
      broken: false,
      size: [width, height],
      backgroundBox: [x, y, width, height],
      backgroundIsPanel: true,
      title: 'C Major (Ionian) — Standard',
      titleFits: true,
      leftovers: 0,
    });
    expect(image.texts).toEqual(expect.arrayContaining(Array.from({ length: 25 }, (_, fret) => String(fret))));
    backgrounds.add(/<rect[^>]* fill="([^"]+)"/.exec(text)![1]);
  }
  expect(backgrounds.size).toBe(2);
});

test('the PNG is twice the size of the SVG and shows the title', async ({ app }) => {
  const svg = await inspect(app, (await save(app, 'SVG')).data.toString('utf8'));
  const { name, data } = await save(app, 'PNG');
  expect(name).toBe('c-major-ionian-standard-frets-5-9.png');
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([svg.viewBox.width * 2, svg.viewBox.height * 2]);

  const band = -svg.viewBox.y * 2;
  const inked = await app.evaluate(async ({ base64, rows }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = rows;
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0);
    const pixels = new Uint32Array(pen.getImageData(0, 0, image.width, rows).data.buffer);
    return pixels.filter((p) => p !== pixels[0]).length;
  }, { base64: data.toString('base64'), rows: band });
  expect(inked).toBeGreaterThan(100);
});

test('every tab exports the whole neck, and a selection only its notes', async ({ app }) => {
  // Too narrow for the neck, which scrolls: the right-hand end is out of view.
  await app.setViewportSize({ width: 700, height: 900 });
  const fileNames: Record<string, string> = {
    scale: 'c-major-ionian-standard-frets-5-9.svg',
    chord: 'c-standard-frets-5-9.svg',
    arpeggio: 'cmaj7-arpeggio-standard-frets-5-9.svg',
    progression: 'c-major-i-v7-v-v7-i-standard.svg',
  };
  for (const name of ['scale', 'chord', 'arpeggio', 'progression']) {
    await test.step(name, async () => {
      await tab(app, name).click();
      await expect(app.getByRole('button', { name: 'PNG', exact: true })).toBeVisible();
      await expect(app.locator('.selbar').getByRole('button', { name: /^(SVG|PNG)$/ })).toHaveCount(2);
      expect(await neck(app).evaluate((el) => el.parentElement!.scrollWidth > el.parentElement!.clientWidth)).toBe(true);
      const file = await save(app, 'SVG');
      expect(file.name).toBe(fileNames[name]);
      const text = file.data.toString('utf8');
      // Covers the progression's guide lines and arrow marker too.
      expect(await drift(app, text)).toEqual([]);
      const image = await inspect(app, text);
      expect(image.viewBox.width).toBe(1214);
      expect(image.texts).toContain('24');
      expect(image.notes).toHaveLength(await neck(app).getByRole('button').count());
    });
  }

  await tab(app, 'scale').click();
  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(app.getByText('Showing strings 2–4, frets 5–8.')).toBeVisible();
  await expect(app.getByRole('button', { name: 'PNG', exact: true })).toBeVisible();
  const text = (await save(app, 'SVG')).data.toString('utf8');
  // The selection frame is on screen and not in the file.
  expect(await drift(app, text)).toEqual([]);
  const image = await inspect(app, text);
  expect(image.notes.length).toBeGreaterThan(0);
  for (const note of image.notes) expect(note).toMatch(/string [2-4] fret [5-8]$/);
  expect(image.notes).toHaveLength(await neck(app).getByRole('button').count());
  expect(image.leftovers).toBe(0);
  expect(image.viewBox.width).toBe(1214);
});

test('a progression is titled with its current chord', async ({ app }) => {
  const heading = app.locator('main').getByRole('heading', { level: 2 });
  const title = async () => (await inspect(app, (await save(app, 'SVG')).data.toString('utf8'))).title;

  await tab(app, 'progression').click();
  await app.keyboard.press('ArrowDown');
  await expect(app.getByRole('button', { name: 'Play D7' })).toBeVisible();
  expect(await title()).toBe('D7 (V7/V) — parent: C Ionian — Standard');
  await expect(heading).toHaveText(/^\s*parent: C Ionian\s+♪ Solo on C Ionian\s*$/);
  await app.keyboard.press('ArrowDown');
  await expect(app.getByRole('button', { name: 'Play G7' })).toBeVisible();
  expect(await title()).toBe('G7 (V7) — parent: C Ionian — Standard');

  await app.getByRole('button', { name: 'Edit progression' }).click();
  const remove = app.getByRole('button', { name: 'Remove chord' });
  for (let left = await remove.count(); left > 0; left--) {
    await remove.first().click();
    await expect(remove).toHaveCount(left - 1);
  }
  await expect(heading).toHaveText('Add a chord to begin');
  expect(await title()).toBe('C major — Standard');
  // On paper the same title stands in for "Add a chord to begin".
  await app.emulateMedia({ media: 'print' });
  await expect(heading).toHaveText('C major — Standard');
});

test('a long tuning name from a link is cut to fit, and stays text', async ({ app }) => {
  const view = {
    tuning: {
      name: `<b>&\u0001 ${'Wide open tuning '.repeat(40)}`,
      strings: [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([note, octave]) => ({ note, octave })),
    },
    content: { kind: 'scale', root: 'C', scale: 'Major (Ionian)', degree: null },
  };
  const hash = `#v1=${Buffer.from(JSON.stringify(view)).toString('base64url')}`;
  await app.evaluate((h) => { location.hash = h; }, hash);
  await expect(app.getByRole('button', { name: 'SVG', exact: true })).toBeVisible();
  await expect.poll(() => app.evaluate(() => location.hash)).toBe('');
  const image = await inspect(app, (await save(app, 'SVG')).data.toString('utf8'));
  expect(image).toMatchObject({ broken: false, titleFits: true });
  expect(image.title).toMatch(/^C Major \(Ionian\) — <b>& Wide open tuning .*…$/);
});

test('a failed export says so', async ({ app }) => {
  await app.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (done) => done(null); });
  await app.getByRole('button', { name: 'PNG', exact: true }).click();
  const message = app.getByRole('status').filter({ hasText: 'The image could not be saved.' });
  await expect(message).toBeVisible();
  await save(app, 'SVG');
  await expect(message).toBeHidden();
});

/** Clicks Print, with the browser's dialog replaced by a counter. */
async function print(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { printed: number };
    w.printed = 0;
    window.print = () => { w.printed++; };
  });
  await page.locator('.selbar').getByRole('button', { name: 'Print', exact: true }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
}

/** Switches to the page as printed from a dark system theme, and checks what every tab has in common. */
async function toPaper(page: Page) {
  // About A4 landscape inside its margins, and narrower than the neck's minimum on screen.
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  // Not by role: the note dots are buttons too, and they print.
  await expect(page.locator('button:visible, select:visible, input:visible')).toHaveCount(0);
  for (const hidden of ['header', '.tabs', 'aside', '.selbar', '.hint', 'footer'])
    await expect(page.locator(hidden), hidden).toBeHidden();
  await expect(neck(page)).toBeVisible();
  await expect(neck(page).getByRole('button').first()).toBeVisible();
  await expect(page.locator('main').getByRole('heading', { level: 2 })).toHaveCSS('color', 'rgb(38, 34, 28)');
  const box = (await neck(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1000);
  expect(await neck(page).evaluate((el) => el.parentElement!.scrollWidth <= el.parentElement!.clientWidth)).toBe(true);
}

test('a sidebar tab prints only its heading, neck and legend, in light colours', async ({ app }) => {
  for (const name of ['chord', 'arpeggio', 'scale']) {
    await tab(app, name).click();
    await print(app);
  }
  await drag(app, 'string 4 fret 5', 'string 2 fret 8');
  await expect(app.locator('.marquee')).toBeVisible();
  // Both messages the app can show around the neck, so that there is something to hide.
  await app.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
    location.hash = '#v1=unreadable';
  });
  await app.getByRole('button', { name: 'PNG', exact: true }).click();
  const messages = ['This link could not be read.', 'The image could not be saved.'].map((text) => app.getByText(text));
  for (const message of messages) await expect(message).toBeVisible();
  await toPaper(app);
  for (const message of messages) await expect(message).toBeHidden();
  await expect(app.locator('main').getByRole('heading', { level: 2 })).toHaveText('C Major (Ionian)');
  await expect(app.locator('.legend')).toBeVisible();
  await expect(app.locator('.marquee')).toBeHidden();
  await expect(neck(app)).toHaveCSS('print-color-adjust', 'exact');
  await expect(app.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  // One page, wider than it is tall: the stylesheet, not the dialog's default, sets the orientation.
  const pdf = (await app.pdf({ preferCSSPageSize: true })).toString('latin1');
  const pages = [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)];
  expect(pages).toHaveLength(1);
  expect(Number(pages[0][1])).toBeGreaterThan(Number(pages[0][2]));
});

test('the Progression tab prints its current chord, swaps and warnings', async ({ app }) => {
  const view = {
    tuning: {
      name: 'Standard',
      strings: [['E', 2], ['A', 2], ['D', 3], ['G', 3], ['B', 3], ['E', 4]].map(([note, octave]) => ({ note, octave })),
    },
    content: {
      kind: 'progression',
      key: { root: 'C', tonality: 'major' },
      // The pin is a G7 shape, so on D7 it is ignored and named under the neck.
      chords: [
        { degree: 1, quality: 'major' },
        { degree: 5, quality: 'dom7', of: { degree: 5 }, pin: [null, null, 9, 10, 8, 10] },
        { degree: 5, quality: 'dom7' },
      ],
      step: 1,
    },
  };
  const hash = `#v1=${Buffer.from(JSON.stringify(view)).toString('base64url')}`;
  await app.evaluate((h) => { location.hash = h; }, hash);
  const heading = app.locator('main').getByRole('heading', { level: 2 });
  await expect(heading).toHaveText(/^\s*parent: C Ionian\s+♪ Solo on C Ionian\s*$/);
  await expect(app.locator('.printed')).toBeHidden();
  await print(app);
  await toPaper(app);
  await expect(heading).toHaveText('D7 (V7/V) — parent: C Ionian — Standard');
  await expect(app.locator('.layers')).toBeHidden();
  await expect(app.locator('.voicing')).toBeHidden();
  await expect(app.locator('.swaps')).toBeVisible();
  await expect(app.locator('.warn').filter({ hasText: 'Pinned voicing ignored on D7' })).toBeVisible();
});
