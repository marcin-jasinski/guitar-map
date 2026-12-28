---
id: P2-01
title: Encode a view as a URL hash and decode it back
status: done
plan_tasks: [2.1]
decisions: []
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit: e61728a
fix_rounds: 0
---
## Goal
`src/lib/share.ts` turns a `Snapshot` (the active view) into a URL hash and back. Every kind of view survives the
round trip, and any unreadable hash gives `null` without throwing. No UI yet: P2-02 and P2-03 use it.

## Context
- `src/lib/store.svelte.ts` exports `Snapshot` and `parseSnapshot(raw: unknown): Snapshot | null`. It validates
  untrusted data, returns a fresh plain object with only the known fields, and never throws.
- `src/lib/store.test.ts` has example snapshots of every content kind to model test data on.
- `share.ts` does not exist. The app uses no URL hash today.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/034-share-link.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-034` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; `SCALES` and `CHORDS`
  keys are never renamed.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser
  behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- No existing test should need a change. If one does because of deliberate new behaviour, name it in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No panel decision applies. The brief decides:
- `encodeView(snapshot): string` returns `#v1=` followed by base64url (no padding) of the UTF-8 JSON of the snapshot.
- `decodeView(hash): Snapshot | null` reverses it and passes the result through `parseSnapshot`.
- Reject hashes over 16 000 characters before decoding.

Implementation notes:
- Note names contain `♯ ♭ 𝄫`: go through `TextEncoder`, and give `btoa` only the byte string. Build that string in a
  loop, because spreading a very long array into `String.fromCharCode` can overflow the stack.
- Decode with `new TextDecoder('utf-8', { fatal: true })`, so broken UTF-8 is rejected. Accept only the characters
  `A–Z a–z 0–9 - _` after the prefix. `atob` accepts missing padding.
- A hash without the exact `#v1=` prefix, `#v2=…` included, gives `null`.
- Keep the module free of top-level DOM access: it is also loaded in Node.

## Acceptance criteria
- [x] AC1 (TICKET-034): round-trip tests for a scale with a selected degree, a slash chord, a 3-chord overlay, an
      arpeggio, a 32-chord progression with pins, and a named custom tuning containing `♭`.
- [x] AC2 (TICKET-034): the 32-chord link is under 8 000 characters, in a worst case (8-string tuning, an 8-entry pin,
      an accidental and a secondary target on every chord).
- [x] AC3 (TICKET-034): truncated, non-base64, non-JSON and schema-invalid hashes all return `null` without throwing.
- [x] AC4 (TICKET-034): the encoded part has only base64url characters and no `=`; a hash over 16 000 characters returns `null`
      even if its content would be valid.
- [x] AC5: `CONTEXT.md` (module map, and a "Share link" glossary entry) and `README.md` (file table) name `src/lib/share.ts`. Task 2.1 is ticked in `docs/plan.md`.

## Test plan
All in Vitest, `src/lib/share.test.ts` (new), no DOM.
- AC1, AC2: `decodeView(encodeView(s))` equals `s`. The planner measured about 5 100 characters for the worst case.
- AC3: check several prefixes of a valid hash, `#v1=***`, encoded text that is not JSON, encoded JSON with an unknown
  scale, broken UTF-8 bytes, an empty string, `#`, `#foo` and `#v2=` plus a valid payload.
- AC4: a regular expression on the output; for the limit, a valid view with a very long tuning name.
- AC5: read the diff.

## Files likely touched
- `src/lib/share.ts` (new), `src/lib/share.test.ts` (new)
- `CONTEXT.md`, `README.md`, `docs/plan.md`

## Out of scope
- The "Copy link" button (P2-02), reading `location` or `hashchange` (P2-03), and `docs/USER_GUIDE.md`: nothing is visible yet.
- Compression, a shorter format, or changes to `parseSnapshot`.
- Closing TICKET-034 (P2-03).

## Notes
- Known limit: tuning names have no length limit, so an absurdly long one can make a link over 16 000 characters that will not open.
- Decided: the 16 000-character limit counts the whole hash, `#v1=` included, because the brief says "hashes over 16 000 characters".
- Test r1 AC1: `src/lib/share.test.ts` "a link round-trips: %s" (all six view kinds).
- Test r1 AC2: "the longest 32-chord link is under 8 000 characters" (with the round trip of the same view).
- Test r1 AC3: "a link cut short anywhere is null", "an unreadable hash is null: %s", "the broken UTF-8 case fails on its one bad byte only"; added "a schema-invalid hash is null: %s" and "a decoded view carries only the known fields".
- Test r1 AC4: "a link is the base64url of the UTF-8 JSON, unpadded: %s", "a hash over 16 000 characters is null, even for a valid view".
- Test r1 AC5: checked by reading the diff (`CONTEXT.md`, `README.md`, `docs/plan.md`).

### Deferred findings
- correctness/C1 nit 0.85 src/lib/share.test.ts:20: The fixture described as "the longest link the app can make" is not the longest, because its pins have no muted strings.
