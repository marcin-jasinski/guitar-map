---
id: TICKET-034
title: Share the current view as a link
label: wayfinder:task
status: closed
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

- [x] Round-trip tests for scale with a selected degree, slash chord, 3-chord overlay, arpeggio,
      a 32-chord progression with pins, and a named custom tuning containing `♭`
- [x] The 32-chord link is under 8 000 characters
- [x] Truncated, non-base64, non-JSON and schema-invalid hashes all return `null` without throwing

### Proven in the browser (`e2e/`)

- [x] A valid link beats the stored session, and the hash is gone from the address bar afterwards
- [x] Favorites and custom tunings are unchanged after opening a link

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

- [x] Every acceptance criterion above is met and proven by a test or a command
- [x] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [x] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [x] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`

## Resolution

**What changed**

- `src/lib/share.ts` has `encodeView`, `decodeView` and `takeLink`, which reads the address bar's hash and
  removes it, keeping the path and the query.
- "Copy link" sits beside "Save this view" on every tab. Without a clipboard, the link appears in a
  selected read-only input.
- `App.svelte` reads a link before its first render, where it wins over the session, and again on
  `hashchange`. Favorites and links go through one function, `loadView`, which also calls the new `reset()`
  of `Progression.svelte`, so a link over a playing progression stops it and clears its region.
- An unreadable link shows "This link could not be read." with a Dismiss button.

**Decisions taken**

- Every non-empty hash counts as a link, so `#foo` and `#v2=…` show the message too. An empty one does not.
- A link opened in a running tab acts like a favorite load. An unreadable one leaves the current view alone.
- The 16 000-character limit counts the whole hash, `#v1=` included.

**Analytics.** An opened link is not reported. `@vercel/analytics` 2.0.1 itself reads no URL: it only loads
Vercel's script. The public debug build of that script (0.1.3, read on 2026-12-28) sends the whole
`location.href` with a page view, hash included. At startup the hash is removed before `inject()` runs, and
in a running tab the script reports no page view when only the hash changes. The production script is served
by Vercel and is not in the package, so it was not checked.

**Existing tests changed on purpose:** none.

**Known limits**

- A refresh within about 300 ms of opening a link can bring back the older session.
- Tuning names have no length limit, so an absurdly long one can make a link over 16 000 characters, which
  will not open.
- The input shown without a clipboard keeps the old link when the view changes, until the next action in
  the panel.

**Manual checks still open:** none; this brief lists none.
