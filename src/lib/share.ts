/**
 * A view as a link: `#v1=` and the base64url (no padding) of the snapshot's
 * UTF-8 JSON, so the whole view travels in the URL (TICKET-034).
 */
import { parseSnapshot, type Snapshot } from './store.svelte';

const PREFIX = '#v1=';
/** Longer hashes are refused before any decoding. */
const MAX_HASH = 16_000;

export function encodeView(snapshot: Snapshot): string {
  // `btoa` takes bytes only, and note names hold ♯ ♭ 𝄫. Built in a loop, since
  // spreading a long array into `String.fromCharCode` can overflow the stack.
  let bytes = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(snapshot))) bytes += String.fromCharCode(byte);
  return PREFIX + btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** The view in a URL hash, or `null` if it holds none worth trusting; never throws. */
export function decodeView(hash: string): Snapshot | null {
  if (hash.length > MAX_HASH || !hash.startsWith(PREFIX)) return null;
  const encoded = hash.slice(PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const bytes = Uint8Array.from(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')), (ch) => ch.charCodeAt(0));
    return parseSnapshot(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch {
    // Cut short or not ours: not base64, not UTF-8 or not JSON.
    return null;
  }
}
