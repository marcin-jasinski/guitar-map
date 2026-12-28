---
id: P2-02
title: Copy a link to the current view
status: done
plan_tasks: [2.2]
decisions: []
spec: []
worker: implementer
depends_on: [P2-01]
size: S
issue:
commit: ca9841e
fix_rounds: 0
---
## Goal
A "Copy link" button beside "★ Save this view", on every tab, copies a link holding the current view and confirms it.
When the clipboard is unavailable, the link appears in a selected read-only input instead.

## Context
- `src/lib/Favorites.svelte` is the favorites panel. It gets `snapshot: () => Snapshot` and `onLoad`, and shows a save
  warning in `<p class="warn" role="status">` from its `notice` state. `App.svelte` (scale, chord, arpeggio) and
  `Progression.svelte` both render it, so a button there reaches every tab.
- P2-01 added `encodeView(snapshot): string` in `src/lib/share.ts`; it returns the hash including `#v1=`.
- `src/app.css` has shared shapes for the sidebar: `.row`, `.muted`, `.warn`.
- Opening a link is P2-03. Until then a copied link does nothing special.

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
- "Copy link" sits beside "Save this view" in `Favorites.svelte`.
- It copies `origin + pathname + hash` and confirms with a `role="status"` line.
- If the clipboard is unavailable, show the link in a selected read-only input instead.

Implementation notes:
- "Unavailable" covers both a missing `navigator.clipboard` (page not served securely) and a rejected `writeText`.
- Use `location.origin + location.pathname`, not `location.href`: a query string is not part of the link.
- Give the input an accessible name, for example "Link to this view". Focus and select it after Svelte has rendered it (`tick()`).
- A new action in the panel replaces the previous message, so a stale confirmation or input does not stay behind.
- Keep the accessible name "★ Save this view": existing e2e tests use it.

## Acceptance criteria
- [x] AC1 (TICKET-034): "Copy link" sits beside "★ Save this view" on every tab, and copies origin, path and a `#v1=` hash
      that holds the current view.
- [x] AC2 (TICKET-034): after a successful copy, a `role="status"` line confirms it.
- [x] AC3 (TICKET-034): with a missing clipboard, or one that rejects, the link is shown in a read-only input with its whole
      text selected, and there is no uncaught error.
- [x] AC4: copying does not change favorites or custom tunings.
- [x] AC5: `docs/USER_GUIDE.md` describes "Copy link" and what the link holds; the `Favorites.svelte` rows in `CONTEXT.md` and `README.md` mention it.

## Test plan
Playwright, `e2e/share.spec.ts` (new), with the `app` fixture and helpers from `e2e/fixtures.ts`.
- AC1, AC2, AC4: change the view, then click. Replace `navigator.clipboard` with a stub that records the text
  (`Object.defineProperty(navigator, 'clipboard', …)`), so parallel workers do not share a real clipboard. Decode in the
  test with `Buffer.from(payload, 'base64url')` and check tuning and content. Do not import `share.ts` in `e2e/`: it
  pulls in `store.svelte.ts`, whose runes Playwright does not compile. Compare `guitar-map/v1` in `localStorage` before
  and after. Check that the button is there on the Progression tab too.
- AC3: a stub that rejects, then `undefined`; check the input's value, `readonly` and selection range.
- AC5: read the diff.

## Files likely touched
- `src/lib/Favorites.svelte`
- `e2e/share.spec.ts` (new)
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`

## Out of scope
- Reading links (P2-03); do not tick task 2.2 yet.
- Short links, the system share sheet, QR codes, a link to a saved favorite or to the whole list.
- Export and Import of favorites (P2-07).

## Notes
- Decided: load, rename and delete also clear the panel's message, because the ticket says any new action replaces it.
- Decided: the read-only input comes with a visible `role="status"` line saying the link could not be copied, so the change is explained and announced.
- No existing test changed.
- Round 1 AC mapping (tester; all in `e2e/share.spec.ts`):
  - AC1: "Copy link copies the current view on every tab..." and "the link holds what Save would store, on the same path..." (added).
  - AC2: the same two tests; "a later action in the panel replaces the copy message" (added) covers stale messages.
  - AC3: "without a clipboard, the link is shown selected instead" (uncaught errors are checked by the `app` fixture).
  - AC4: "Copy link copies the current view..." and "the link holds what Save would store..." (added: with favorites and a custom tuning already saved).
  - AC5: read in the diff (`docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`); no automated test.

### Deferred findings
- correctness/C1 minor 0.75 src/lib/Favorites.svelte:50: The fallback input "Link to this view" keeps showing the old view's link after the view changes, so copying by hand can share the wrong view.
- correctness/C2 minor 0.5 src/lib/Favorites.svelte:28: A copy that settles late overwrites the message of a newer action, against the ticket's rule that a new action replaces the previous message.
- standards/S1 minor 0.75 e2e/share.spec.ts:91: The new browser tests repeat each other, against the rule to keep the browser suite small.
