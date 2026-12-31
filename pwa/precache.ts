/**
 * The pure part of the plugin that emits the service worker (TICKET-044): which files `sw.js`
 * stores, and under which cache name.
 */
import { createHash } from 'node:crypto';

/** The files of the build by name, relative to `sw.js` and with `/` between folders. */
export type Files = ReadonlyMap<string, string | Uint8Array>;

const sha256 = (content: string | Uint8Array) => createHash('sha256').update(content).digest('hex');

/** The relative URLs to store, spelled as a browser requests them: `encodeURI` leaves `?` and `#`. */
export function precacheList(files: Files): string[] {
  return [...files.keys()].sort().map((name) => encodeURI(name).replace(/[?#]/g, encodeURIComponent));
}

/** Changes with any file name, any content and the template, but not with the order of the files. */
export function cacheName(files: Files, template: string): string {
  const parts = [...files.keys()].sort().map((name) => [name, sha256(files.get(name)!)]);
  // As JSON, so that a name can never run into the content next to it.
  return `guitar-map-${sha256(JSON.stringify([template, parts])).slice(0, 16)}`;
}

/** The source of `sw.js`. */
export function serviceWorker(files: Files, template: string): string {
  // Functions, because `$` is special in a replacement string.
  return template
    .replace('__CACHE__', () => JSON.stringify(cacheName(files, template)))
    .replace('__FILES__', () => JSON.stringify(precacheList(files)));
}
