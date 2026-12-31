import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from './fixtures';

// What the build puts in dist/, read from disk: these tests open no page (TICKET-044).

type Icon = { src: string; sizes: string; type: string; purpose?: string };

const dist = join(import.meta.dirname, '..', 'dist');
const manifest = () => JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'));
const indexHtml = () => readFileSync(join(dist, 'index.html'), 'utf8');

/** The pixel size in a PNG's header, as a manifest words it. */
function pngSize(path: string): string {
  const png = readFileSync(join(dist, path));
  expect(png.toString('latin1', 1, 4), path).toBe('PNG');
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

/** The value of an attribute of the one tag in `index.html` that contains `marker`. */
function attribute(marker: string, name: string): string | undefined {
  const tags = (indexHtml().match(/<[^>]+>/g) ?? []).filter((tag) => tag.includes(marker));
  expect(tags, marker).toHaveLength(1);
  return tags[0].match(new RegExp(` ${name}="([^"]*)"`))?.[1];
}

test('the manifest names the app and icons that exist in their stated size', () => {
  const { icons, ...rest } = manifest() as { icons: Icon[] };
  expect(rest).toEqual({
    name: 'Guitar Map',
    display: 'standalone',
    start_url: './',
    scope: './',
    theme_color: '#edeae3',
    background_color: '#edeae3',
  });
  expect(icons.map(({ sizes, type, purpose }) => [sizes, type, purpose])).toEqual([
    ['192x192', 'image/png', undefined],
    ['512x512', 'image/png', undefined],
    ['512x512', 'image/png', 'maskable'],
  ]);
  for (const { src, sizes } of icons) {
    expect(src).not.toMatch(/^\//);
    expect(pngSize(src), src).toBe(sizes);
  }
});

test('the page links the manifest, its icons and a theme colour for each colour scheme', () => {
  for (const link of ['rel="manifest"', 'image/svg+xml', 'favicon.ico', 'rel="apple-touch-icon"']) {
    const href = attribute(link, 'href');
    expect(href, link).toBeTruthy();
    expect(existsSync(join(dist, href!)), href).toBe(true);
  }
  expect(pngSize(attribute('rel="apple-touch-icon"', 'href')!)).toBe('180x180');
  expect(attribute('(prefers-color-scheme: light)', 'content')).toBe('#edeae3');
  expect(attribute('(prefers-color-scheme: dark)', 'content')).toBe('#16130f');
});

test('the preview image has the size the page states (TICKET-046)', () => {
  const [width, height] = ['og:image:width', 'og:image:height'].map((name) => attribute(`"${name}"`, 'content'));
  expect(pngSize('og-image.png')).toBe(`${width}x${height}`);
});

test('the service worker stores every file of the build', () => {
  const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
  expect(sw).toMatch(/^const CACHE = "guitar-map-[0-9a-f]+";$/m);
  const files: string[] = JSON.parse(sw.match(/^const FILES = (\[.*\]);$/m)![1]);
  const built = readdirSync(dist, { recursive: true, encoding: 'utf8' })
    .filter((path) => statSync(join(dist, path)).isFile())
    .map((path) => path.replaceAll('\\', '/'));
  expect(files.map(decodeURIComponent).sort()).toEqual(built.filter((path) => path !== 'sw.js').sort());

  const main = attribute('type="module"', 'src')!;
  const lazy = files.filter((file) => /^assets\/.*\.js$/.test(file) && !main.endsWith(file));
  expect(lazy, 'the tone chunk').not.toHaveLength(0);
  expect(files.filter((file) => file.endsWith('.mp3'))).toHaveLength(14);

  // An open page may still need its old tone chunk, so a new version has to wait.
  expect(sw).not.toContain('skipWaiting');
});
