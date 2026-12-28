# Phase 1 — Bug fixes: scope

Brief: `wayfinder/tickets/032-bug-fixes.md` (cited below as "brief §N"). Everything it decides is settled.

## Goal
The five known defects are gone: string numbers agree, a loaded favorite is never clipped, a refresh
keeps the view, standard shapes such as `3-x-3-4-x-x` are found, and stale pins are ignored.

## In scope
- 1.1 String numbers in the tuning picker (brief §1).
- 1.2 Clear the selection and stop playback on every favorite load (brief §2).
- 1.3 `parseSnapshot` and the `guitar-map/session` key (brief §3).
- 1.4 Partial barre and one interior mute in the voicing search (brief §4).
- 1.5 Ignore and report stale pins (brief §5).
- Close the brief: Resolution, `status: closed`, `docs/USER_GUIDE.md`, `CONTEXT.md`.

## Out of scope
- Share links, export, backup (Phase 2). They reuse `parseSnapshot`; do not build them now.
- New chord types, omission rules, pruning and memoising the search (Phase 4). There is no C9 chord
  type yet: `x-3-2-3-3-3` is proven at the `fingering()` level only.
- Pin transposition in `changeRoot` / `shiftPins` (brief §5: stays as it is).
- Restoring inactive tabs after a refresh (brief §3: only the active tab).
- Two muted strings between played ones (brief §4: stay disallowed).

## Existing state
Nothing of this unit is built. Baseline gate is green (115 unit, 8 e2e; `journal.md`).

- **1.1** `src/lib/TuningPicker.svelte`: `index + 1` in the visible number and three `aria-label`s, plus a
  stale comment above `rows`. `Fretboard.svelte` already uses `count - s`.
  `TuningPicker.test.ts` pins the old numbers in two tests ("numbering still counts up…",
  "a seven-string tuning lists all seven").
- **1.2** `App.svelte` `loadFavorite()` sets tuning, content, window, labels and display, but not
  `selection`, and does not call `stopSequence()`. `Progression.svelte` has its own `selection` and
  timer playback (`stopProgression()`); it calls `onLoad` from two places, the "Load a progression"
  select (Saved group) and `<Favorites>`. The component stays mounted when a progression is loaded
  over a progression, so its state survives; loading another kind unmounts it, and `onDestroy` stops
  playback.
- **1.3** `App.svelte` has `snapshot()`; `store.svelte.ts` has `load()` with the guard pattern to copy.
  There is no validation anywhere: `load()` casts.
- **1.4** `view.ts`: `fingering()` (private; the acceptance criterion needs it testable) has **two**
  "no barre" exits for shapes with fretted notes. `voicing()` rejects any interior mute.
  `chordVoicings()` slides the window. `chordCandidates()` in `progression.ts` consumes the result,
  so progression voicings change too.
- **1.5** `progression.ts` `solveChain()` uses `ch.pin ? [ch.pin] : …` and `pinned: ch.pin !== undefined`.
  `Progression.svelte` already shows soft notes below the neck (`pinWarn`, `awkward`).

## Facts the implementer needs
- **An existing test contradicts brief §5.** `progression.test.ts` "a pin is a fixed column…" pins
  `[null, null, 10, 9, 8, 8]` on G7 in C. That sounds C E G C, a C major chord, so the new rule
  ignores it. Replace only the pin with a real G7 shape, e.g. `[null, null, 9, 10, 8, 10]` (B F G D),
  and name the change in the notes. See Q04.
- **An existing e2e test becomes vacuous.** "a favorite survives a refresh and restores its view"
  reloads and then loads the favorite; once the session is restored, the view is already right before
  the click. Change the view before loading so the test still proves the load; name the change.
- The tonality test for stale pins must use degree 3, 6 or 7: the roots of 1, 2, 4 and 5 are the same
  in major and natural minor, so a pin there stays valid.
- `remove()` leaves `step: 0` on an empty progression, so `chords: []` with `step: 0` is a valid
  snapshot and must parse.
- `alter`, `of`, `pin`, `bass` and `tuning.name` may be present with value `undefined` in memory (JSON
  drops them). Treat `undefined` as absent.
- `window`, `labelMode` and `display` are optional in `Favorite`; progression snapshots omit all three
  and old favorites may lack `display`. Absent is valid, present-but-wrong is `null`.
- `parseSnapshot` will read untrusted input. Look names up with `Object.hasOwn` (not `in` or
  `SCALES[x]`, which accept `constructor`), require integers, and return a new plain object holding
  only known fields.
- After a tuning change a stale pin's length differs from the string count. `parseSnapshot` must accept
  it, or a refresh loses the session. See Q05.
- `display.anchor` is clamped by the views; accept any non-negative integer. `octaves` is 1–3.
- Partial barre: existing test helper "every shape fits one hand" counts fingers as if every barre sat
  at the lowest fret. Do not reuse that formula for a partial barre.
- Browser tests must wait for the debounced write by polling `localStorage`, never by time.
- Prototype of §4, run outside the repository: all 69 tests in `view.test.ts` and
  `progression.test.ts` pass, and the F major, C major and G7 shell criteria hold, under every
  combination of answers to Q02 and Q03. The tests cannot settle those two questions.
  Solving 32 dom7 chords took 121 → 172 ms on 6 strings and 428 → 704 ms on 8 (one run each, Node).

## Local choices (take the smallest, note it)
- No flush on `pagehide`: a change made less than ~300 ms before a refresh may be lost.
- Two browser tabs share one session key; the last write wins.
- How the names of ignored pins reach the component (`ch.pin && !voicing.pinned` is enough), and the
  exact wording of the note.

## Consequence to report to the owner
Chord favorites store a shape **index** (`display.anchor`), not frets. Adding shapes in window order
moves later indices, so an old favorite of a 7th or shell chord can open on a different shape: for G7,
shape 3 is `x-x-5-7-6-7` today and `3-5-3-4-3-3` afterwards. Triads do not get interior-mute shapes.
See Q06. Put this in `REPORT.md` and the Resolution.

## Constraints
| Rule | Source |
|---|---|
| Brief beats older specs under `wayfinder/guitar-map/`; do not reopen its decisions | `.claude/factory.md` |
| `Store.version` stays 1; `SCALES` / `CHORDS` keys never renamed; new stored fields optional | `.claude/factory.md`, brief |
| No new runtime dependency, no backend | `.claude/factory.md`, brief |
| Shapes are computed, never authored per tuning | `.claude/factory.md`, `CONTEXT.md` |
| Every dot keeps a text and ARIA label; nothing by colour alone | `.claude/factory.md` |
| Use the vocabulary of `CONTEXT.md`; `§N` / `TICKET-NNN` comment references | `CONTEXT.md` |
| Pure logic in Vitest beside the module, browser behaviour in `e2e/` with `fixtures.ts`; wait on conditions; no retries; keep the browser suite small | `.claude/factory.md` |
| Change an existing test only where the brief changes its behaviour, and name each one | brief, Working rules |
| Code, UI, docs in English | `.claude/factory.md` |
| Close with `## Resolution` and `status: closed` (`map: null`, so no map pointer) | brief, `wayfinder/TRACKER.md` |

## Definition of done
- [ ] All acceptance criteria of TICKET-032 are met (copy them into the tickets), and the brief is
      closed with a Resolution
- [ ] `docs/USER_GUIDE.md` and `CONTEXT.md` match the new behaviour
- [ ] A favorite loaded over an active selection shows the whole saved view on every tab
- [ ] All quality gates pass: `npm run check && npm test && npm run test:e2e`

`CONTEXT.md` lines that go stale: the Voicing entry ("played strings are adjacent"), the
`store.svelte.ts` row and the `localStorage` bullet (session, `Snapshot`, `parseSnapshot`).
`docs/USER_GUIDE.md`: refresh keeps the view, string numbering, ignored pins.

## Scenarios and checks
None configured (`simulation.enabled: false`, `quality_checks: []`, no spec). Browser proof lives in
`e2e/`: the favorite-over-selection test on all four tabs, and session restore plus corrupt session.
The brief lists no manual checks.
