---
id: TICKET-034
title: Share the current view as a link
label: wayfinder:task
status: open
assignee: null
blocked_by: [TICKET-032]
map: null
---

A "Copy link" button. Opening the link shows exactly the same view. No backend: the view travels in
the URL.

## What to build

- New `src/lib/share.ts` with `encodeView(snapshot): string` and `decodeView(hash): Snapshot | null`.
  The format is `#v1=` followed by base64url (no padding) of the UTF-8 JSON of the snapshot.
  Note names contain `♯ ♭ 𝄫`, so encode through `TextEncoder`, never `btoa` on the raw string.
- `decodeView` passes the result through `parseSnapshot` (TICKET-032). Reject hashes over 16 000
  characters before decoding.
- "Copy link" sits beside "Save this view" in `Favorites.svelte`, so every tab gets it. It copies
  `origin + pathname + hash` and confirms with a `role="status"` line. If the clipboard is
  unavailable, show the link in a selected read-only input instead.
- On startup a valid hash wins over the stored session. Also listen for `hashchange`, for links
  opened in a running tab. After reading a hash, valid or not, remove it with
  `history.replaceState`, so a later refresh restores the session rather than the old link.
- An invalid link gives the normal startup view and a dismissible "This link could not be read."
- Opening a link never writes to favorites or custom tunings.

## Out of scope

Short links, social preview images, sharing the whole favorites list (TICKET-045).

## Acceptance criteria

- [ ] Round-trip tests for scale with a selected degree, slash chord, 3-chord overlay, arpeggio,
      a 32-chord progression with pins, and a named custom tuning containing `♭`
- [ ] The 32-chord link is under 8 000 characters
- [ ] Truncated, non-base64, non-JSON and schema-invalid hashes all return `null` without throwing

### Proven in the browser (`e2e/`)

- [ ] A valid link beats the stored session, and the hash is gone from the address bar afterwards
- [ ] Favorites and custom tunings are unchanged after opening a link

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
