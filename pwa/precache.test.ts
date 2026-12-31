import { expect, test } from 'vitest';
import { cacheName, precacheList, serviceWorker, type Files } from './precache';

const TEMPLATE = 'const CACHE = __CACHE__;\nconst FILES = __FILES__;\n';
const FILES: [string, string | Uint8Array][] = [
  ['index.html', '<html>'],
  ['assets/index-abc.js', 'app'],
  ['assets/esm-def.js', 'tone'],
  ['samples/guitar/A3.mp3', new Uint8Array([1, 2, 3])],
];
const files: Files = new Map(FILES);
const name = cacheName(files, TEMPLATE);

test('the list has every file, relative and sorted', () => {
  expect(precacheList(files)).toEqual([
    'assets/esm-def.js',
    'assets/index-abc.js',
    'index.html',
    'samples/guitar/A3.mp3',
  ]);
});

test('names are encoded as a browser requests them, folder by folder', () => {
  expect(precacheList(new Map([['my samples/F#3 50%?.mp3', ''], ['icons/é@2x.png', '']]))).toEqual([
    'icons/%C3%A9@2x.png',
    'my%20samples/F%233%2050%25%3F.mp3',
  ]);
});

test('the cache name changes with any content, any file name and the template', () => {
  expect(name).toMatch(/^guitar-map-[0-9a-f]+$/);
  for (const [changed] of FILES) {
    expect(cacheName(new Map(files).set(changed, 'new'), TEMPLATE), changed).not.toBe(name);
    const renamed = FILES.map(([n, content]) => [n === changed ? `${n}x` : n, content] as const);
    expect(cacheName(new Map(renamed), TEMPLATE), `${changed} renamed`).not.toBe(name);
  }
  expect(cacheName(files, `${TEMPLATE}// new`)).not.toBe(name);
});

test('a name never runs into its content', () => {
  expect(cacheName(new Map([['ab', 'c']]), TEMPLATE)).not.toBe(cacheName(new Map([['a', 'bc']]), TEMPLATE));
});

test('the order of the files changes nothing', () => {
  expect(serviceWorker(new Map([...FILES].reverse()), TEMPLATE)).toBe(serviceWorker(files, TEMPLATE));
});

test('the template gets the name and the list as they are, `$` included', () => {
  const withDollar = new Map(files).set("assets/$&$'.js", '');
  expect(serviceWorker(withDollar, TEMPLATE)).toBe(
    `const CACHE = "${cacheName(withDollar, TEMPLATE)}";\nconst FILES = ${JSON.stringify(precacheList(withDollar))};\n`,
  );
});
