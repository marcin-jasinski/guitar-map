---
id: P2-03
title: Open shared links at startup and in a running tab, and close TICKET-034
status: ready
plan_tasks: [2.2]
decisions: []
spec: []
worker: implementer
depends_on: [P2-01, P2-02]
size: M
issue:
commit:
fix_rounds: 0
---
## Goal
Opening a shared link shows exactly the view it holds, at startup and in a tab that is already running, and never touches
favorites or custom tunings. The hash leaves the address bar. An unreadable link shows a message that can be dismissed.
As the last ticket of the brief, this one also closes TICKET-034.

## Context
- `src/lib/share.ts` (P2-01): `decodeView(hash): Snapshot | null`, never throws. "Copy link" (P2-02) makes the links.
- `src/App.svelte` runs `const session = loadSession()` before any `$state`, and initialises `tuning`, `tab`, `content`,
  `win`, `labelMode` and `display` from it. An `$effect` saves the active view to `guitar-map/session` about 300 ms after
  a change, and also after startup.
- `App.loadFavorite(f)` calls `stopSequence()`, clears `selection`, stashes the old tab's content, switches tab and applies
  the view with defaults for absent fields. It reads only `Snapshot` fields.
- **Trap:** `src/lib/Progression.svelte` keeps its own private `selection`, timers and `stopProgression()`. When a
  progression opens over a progression, the component stays mounted, so `App.loadFavorite` alone leaves the old playback and
  region active. Its own `loadFavorite` wrapper clears them, but only for loads that start inside it.
- `src/main.ts` calls `mount(App)` and then Vercel's `inject()`. `src/App.test.ts` renders App in Node, where `location`,
  `history` and `localStorage` do not exist.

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
No panel decision applies. The brief and the answered questions Q05 and Q07 decide:
- On startup a valid hash wins over the stored session. Also listen for `hashchange`.
- After reading a hash, valid or not, remove it with `history.replaceState`. Keep the path and any query string.
- Every non-empty hash is read as a link. Unreadable ones, `#foo` and `#v2=…` included, show a dismissible
  "This link could not be read." At startup the view is then the stored session, or the default without one. In a running
  tab the current view stays as it is. An empty hash is not a link.
- A link opened in a running tab acts like a favorite load: stop the scale run and the progression playback, clear the
  selection on every tab, switch to the tab that owns the content. The opened view is then the active view, so the normal
  session save stores it.
- Opening a link never writes to favorites or custom tunings.

Implementation notes:
- Read and remove the hash during `App`'s initialisation, not in `onMount` or an effect. Then it is gone before `inject()`
  runs, and the shared view never reaches the analytics script.
- One guarded helper in `share.ts` can serve both cases, for example `takeLink(): Snapshot | null | undefined`:
  `undefined` = no hash, `null` = unreadable. It returns `undefined` when `location` is missing.
- Generalise `loadFavorite` to take a `Snapshot` (a `Favorite` already is one) and use it for links as well.
- For the trap, one option is an exported `reset()` function in `Progression.svelte`, reached with `bind:this` and called
  by the shared load function. Remounting with `{#key}` would also reset the layers and Loop, which a favorite load keeps.
- `history.replaceState` does not fire `hashchange`, so removing the hash cannot loop.
- Give the message `role="status"` and a button named "Dismiss". Opening a valid link also removes an older message.

## Acceptance criteria
- [ ] AC1 (TICKET-034): a valid link beats the stored session, and the hash is gone from the address bar afterwards; path and query stay.
- [ ] AC2 (TICKET-034): favorites and custom tunings are unchanged after opening a link, also when the link holds an unknown custom tuning.
- [ ] AC3 (plan, "Done when"): a copied link opens the same view in another browser.
- [ ] AC4 (TICKET-034, Q05): an unreadable link gives the normal startup view (the session if there is one), "This link could
      not be read." and no hash. The message can be dismissed. In a running tab the view does not change.
- [ ] AC5 (TICKET-034, Q07): a link opened over a playing progression with a dragged region, on the Progression tab, stops
      the playback, clears the region and shows the linked view.
- [ ] AC6 (TICKET-034): once the session is saved, a refresh restores the opened view with later changes, not the old link.
- [ ] AC7: `src/App.test.ts` and the existing favorite-load e2e tests pass unchanged.
- [ ] AC8: `docs/USER_GUIDE.md` explains opening a link: it replaces the current view, saves nothing to favorites, and what the
      error message means. `CONTEXT.md` says a link wins over the session.
- [ ] AC9 (brief, "Done when"): `wayfinder/tickets/034-share-link.md` has its proven boxes ticked, ends with `## Resolution`
      (what changed, decisions taken, manual checks still open) and has `status: closed`. Task 2.2 is ticked in `docs/plan.md`.
- [ ] AC10 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Playwright, `e2e/share.spec.ts`. Build test links with `Buffer.from(JSON.stringify(view)).toString('base64url')`;
  do not import `share.ts` (its runes are not compiled there).
  - AC1, AC2, AC6: store a favorite and a session first. `page.goto` from `/` to `/#v1=…` fires only `hashchange`, so go to
    `about:blank` in between to test a real startup. Compare `guitar-map/v1` before and after. For AC6 poll
    `guitar-map/session` until it holds the change, then reload.
  - AC3: open the copied absolute link in a second context (`browser.newContext()`). Give that page the same
    `**/_vercel/**` route as the fixture.
  - AC4: one bad link at startup with a stored session, and one in the running tab.
  - AC5: set `location.hash` in the page while the progression plays with Loop on and a region is dragged. Expect
    "▶ Play progression" to be back, "Showing strings…" hidden, and the linked chords.
- Vitest, `src/lib/share.test.ts`: the hash-reading helper with stubbed `location` and `history` (valid, invalid, empty, missing globals).
- AC7: `npm test` and `npm run test:e2e`. AC8, AC9: read the diff; also check there that the hash is read before `inject()`. AC10: run the gate.

## Files likely touched
- `src/App.svelte`, `src/lib/Progression.svelte`
- `src/lib/share.ts`, `src/lib/share.test.ts`, `e2e/share.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md`, `wayfinder/tickets/034-share-link.md`

## Out of scope
- Keeping the hash in sync with the view, or asking before a link replaces the current view.
- Writing the linked tuning to the tuning picker's saved list.
- Flushing the session save on page close.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.
- A map pointer for the brief (`map: null`), and other briefs.

## Notes
For the Resolution, check against the code and the Notes of P2-01 and P2-02, and include:
- Decisions: every non-empty hash counts as a link; a link in a running tab acts like a favorite load.
- Known limits: a refresh within about 300 ms of opening a link can bring back the older session; a view with an absurdly
  long tuning name can make a link over 16 000 characters, which will not open.
- Manual checks: the brief lists none.
