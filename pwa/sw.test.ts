import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { serviceWorker } from './precache';

// The worker itself, run against made-up `self`, `caches` and `fetch` (TICKET-044, D01).

const SCOPE = 'https://example.test/sub/';
const source = serviceWorker(
  new Map([
    ['index.html', '<html>'],
    ['assets/app.js', 'app'],
  ]),
  readFileSync(join(import.meta.dirname, 'sw.js'), 'utf8'),
);
const current = source.match(/^const CACHE = "(.*)";$/m)![1];

type Req = { url: string; method: string; mode: string };
type Event = { request?: Req; waitUntil(p: Promise<unknown>): void; respondWith(p: Promise<unknown>): void };

function start({ offline = false, others = [] as string[] } = {}) {
  const url = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, SCOPE).href;
  const stores = new Map<string, Map<string, string>>(others.map((n) => [n, new Map()]));
  const log = { fetched: [] as string[], httpCache: [] as string[], claimedWith: [] as string[][] };
  const listeners: Record<string, (e: Event) => void> = {};

  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      async addAll(requests: { url: string; cache: string }[]) {
        for (const r of requests) {
          log.httpCache.push(r.cache);
          store.set(url(r), `stored ${r.url}`);
        }
      },
      // As with a host that sends `Vary`: without `ignoreVary` nothing matches.
      match: async (r: string | Req, options?: { ignoreVary?: boolean }) =>
        options?.ignoreVary ? store.get(url(r)) : undefined,
      put: async (r: Req, answer: string) => void store.set(url(r), answer),
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const fetch = async (r: Req) => {
    log.fetched.push(r.url);
    if (offline) throw new TypeError('offline');
    return 'network';
  };
  const self = {
    location: new URL('sw.js', SCOPE),
    clients: { claim: async () => void log.claimedWith.push([...stores.keys()]) },
    addEventListener: (type: string, listener: (e: Event) => void) => void (listeners[type] = listener),
  };
  class FakeRequest {
    url: string;
    cache: string;
    constructor(input: string, init: { cache: string }) {
      this.url = input;
      this.cache = init.cache;
    }
  }
  new Function('self', 'caches', 'fetch', 'Request', source)(self, caches, fetch, FakeRequest);

  /** Fires an event; `answer` stays undefined when the worker leaves a request alone. */
  async function fire(type: 'install' | 'activate' | 'fetch', request?: Req) {
    let waited: Promise<unknown> | undefined;
    let answer: Promise<unknown> | undefined;
    listeners[type]({ request, waitUntil: (p) => (waited = p), respondWith: (p) => (answer = p) });
    await waited;
    return answer;
  }
  return { fire, stores, log };
}

const get = (path: string, init: Partial<Req> = {}): Req => ({
  url: new URL(path, SCOPE).href,
  method: 'GET',
  mode: 'no-cors',
  ...init,
});

test('install stores every file, past the HTTP cache', async () => {
  const { fire, stores, log } = start();
  await fire('install');
  expect([...stores.get(current)!.keys()]).toEqual([`${SCOPE}assets/app.js`, `${SCOPE}index.html`]);
  expect(log.httpCache).toEqual(['reload', 'reload']);
});

test('activate deletes only the app\'s own old caches, then claims the open pages', async () => {
  const { fire, stores, log } = start({ others: ['guitar-map-old', 'other-app', 'guitar-mapper'] });
  await fire('install');
  await fire('activate');
  expect([...stores.keys()].sort()).toEqual([current, 'guitar-mapper', 'other-app'].sort());
  expect(log.claimedWith).toEqual([[...stores.keys()]]);
});

test('other methods, other origins and /_vercel/ are left alone', async () => {
  const { fire, log } = start();
  await fire('install');
  for (const request of [
    get('assets/app.js', { method: 'POST' }),
    get('assets/app.js', { method: 'HEAD' }),
    get('https://elsewhere.test/sub/assets/app.js'),
    get('/_vercel/insights/script.js'),
    get('/_vercel/insights/view', { mode: 'navigate' }),
  ]) {
    expect(await fire('fetch', request), `${request.method} ${request.url}`).toBeUndefined();
  }
  expect(log.fetched).toEqual([]);
});

test('a stored file comes from the cache, a missing one from the network and is not stored', async () => {
  const { fire, stores, log } = start();
  await fire('install');
  expect(await fire('fetch', get('assets/app.js'))).toBe('stored assets/app.js');
  expect(log.fetched).toEqual([]);
  expect(await fire('fetch', get('assets/new.js'))).toBe('network');
  expect(await fire('fetch', get('assets/new.js'))).toBe('network');
  expect(log.fetched).toHaveLength(2);
  expect(stores.get(current)!.size).toBe(2);
});

test('a page comes from the network first and is not stored', async () => {
  const { fire, stores } = start();
  await fire('install');
  expect(await fire('fetch', get('index.html', { mode: 'navigate' }))).toBe('network');
  expect(stores.get(current)!.get(`${SCOPE}index.html`)).toBe('stored index.html');
});

test('offline, a page is the stored index.html of this version, whatever its address', async () => {
  const { fire, stores } = start({ offline: true });
  stores.set('guitar-map-waiting', new Map([[`${SCOPE}index.html`, 'another version']]));
  await fire('install');
  expect(await fire('fetch', get('?s=abc', { mode: 'navigate' }))).toBe('stored index.html');
});
