---
id: P5-03
title: Add the Identify tab, where frets are set on the neck or by selects
status: done
plan_tasks: [5.2]
decisions: [D01]
spec: []
worker: implementer
depends_on: [P5-01, P5-02]
size: L
issue:
commit: 6280866
fix_rounds: 0
---
## Goal
A fifth tab, Identify, holds one fret per string. The player sets it by clicking the neck or with one select per string, can clear and strum it, and can save, link and reload it. The chord names come in P5-04; until then the dots are neutral and named by note.

## Context
Brief: `wayfinder/tickets/036-chord-identifier.md` ("Input" and the content kind).
- `src/lib/store.svelte.ts`: the `Content` union, `describeContent`, `favoriteName`, `parseContent`, `parseSnapshot`. `parsePin` already checks a list of 4–8 entries, each `null` or 0–24.
- `src/lib/progression.ts`: `voicingReadout(frets)` writes `x-3-2-0-1-0`. `store.svelte.ts` already imports from that file.
- `src/lib/view.ts`: `noteMap`, `effectiveLabelMode`, `contentRoot`, `usableAnchors`, `board`. `Dot` is what a pitch class looks like; `board` says where dots go. `cellKey(string, fret)`.
- `src/lib/theory.ts`: `pitchFromMidi(m).note` spells the 12 notes as the brief lists them; `fretMidi` throws for a missing string.
- `src/App.svelte`: `Tab = Content['kind']`, `DEFAULT_CONTENT: Record<Tab, Content>`, `TABS`, `stash`, `switchTab`, `openContent`, `loadView`, `snapshot`, `nudge`, `selection`. The sidebar's last `{:else}` is the Chord tab, so a new kind falls into it unless it gets its own branch.
- `src/lib/Fretboard.svelte`: `cellAt()` turns a pointer position into a string and fret, and clamps, so a click on the margin counts as the nearest cell. Fret zones call `onCenter`, dots call `onPlayNote` on click, Enter and Space, and dragging sets `selection`. `muted` draws × at the nut.
  A capture handler on the `<svg>` already stops the click that ends a drag.

**Rules that bind this ticket**
- The brief named above is the project owner's settled decision; it beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it, or deliberately changes the behaviour it pins; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**Brief**
- Content kind `{ kind: 'identify'; frets: (number | null)[] }`, one entry per string, low to high; `null` is a muted string.
- Clicking a position sets that string's fret; clicking it again mutes the string. The same through one select per string in the sidebar (`×`, `0`–`24`), labelled with guitarist string numbers, string 1 being the highest.
- `Fretboard.svelte` gets an optional `onPickCell(string, fret)`. When set, a click anywhere on the neck reports the cell through `cellAt()` and does not centre the window, and dragging is off. Practice (TICKET-039) will reuse the prop.
- "Clear" and "Play" (strum) buttons. Default frets are `x-3-2-0-1-0` in any tuning with 6 strings, DADGAD included, otherwise all muted. If the string count changes, reset to that default.

**Q09, dots on a pickable neck** (answered by the brief)
- One click gives exactly one report: never also `onCenter` or `onPlayNote`. A dot reports its cell too, on click and on Enter or Space.
- Without `onPickCell` nothing changes. With it, the line "Drag across the neck to show only that part of it." is untrue and must not show.

**Q06, frets that do not fit the tuning** (answered by the brief)
- In the running app, a change of the string count resets the frets to the default, also while they are parked and the change is made on another tab, and also when a loaded favorite or link brings another string count. A change of tuning with the same count keeps the frets.
- Fit the frets in the same update as the tuning, before anything is drawn or saved: an `$effect` runs too late, and the app must never store a view it would refuse to load. One setter for the tuning, used through a function binding (`bind:tuning={() => tuning, setTuning}`) and by `loadView`, does it.
- From a link, the session or a backup, a different length is invalid: `parseSnapshot` returns `null`. `parseContent` does not see the tuning, so compare the lengths in `parseSnapshot`.

**D01, the part for this ticket** (`docs/factory/phase-5/decisions/D01-name-of-identify-content.md`)
- Decision: the page heading of an Identify view is its frets alone, `x-3-2-0-1-0`. `describeContent` returns `voicingReadout(c.frets)` in a branch of its own, before the `describeProgression` fallback; its signature does not change. The chord name in the exported title and in the favorite's name comes in P5-04.
- `contentRoot`: an explicit identify branch that returns `'C'`, with a comment that it is only a safe value and is never shown.
- `display` is shared by the tabs, so `octaves` chosen on the Scale tab reaches `usableAnchors` and `board`. For identify, skip anchors, ghosts and the octave path in both.

**Scope, local choices**
- Tab order: scale, chord, arpeggio, progression, identify.
- `board` for identify draws exactly the set frets, whatever `display` says. Dots always show note names, so the tab has no Labels and no Show section; tuning and favorites stay.
- `snapshot()` omits `window`, `labelMode` and `display` for identify, as for the progression, and `favoriteName` adds no fret range.
- Setting a fret makes no sound. Play strums the set notes and is off while every string is muted. Clear mutes every string. Muted strings show × at the nut.
- `selection` is shared: a region dragged on another tab is ignored on Identify and still there on its own tab, also after Escape on Identify. Do not bind it to the Fretboard here.
- `←` and `→` do nothing on Identify; today `nudge()` would move the Scale tab's window unseen.
- Neutral dots: name and label from `pitchFromMidi`, colour `ROLE_COLOR.other`, role `note`.

## Acceptance criteria
- [x] AC1 (TICKET-036): the Identify tab opens with `x-3-2-0-1-0` in 6-string tunings, DADGAD included, and with every string muted in others. The heading shows the frets.
- [x] AC2 (TICKET-036, in the browser): a click on an empty position sets that string's fret, and a click on its dot mutes the string. Neither plays a note, moves the position window of the Scale tab or selects a region. Dragging does nothing, and the drag hint is not shown. The selects follow, and setting a select changes the neck.
- [x] AC3 (Q09): on the neck of Identify, Enter or Space on a dot mutes its string. Focus then goes to that string's select, so that a keyboard user does not start from the top of the page.
- [x] AC4 (TICKET-036): there is one select per string, `×` and `0`–`24`, each named by its guitarist number, for example "String 6 fret". Play strums the set notes and is off if all are muted; Clear mutes all.
- [x] AC5 (Q06): a change of string count, on this tab or another, gives the default frets for the new tuning. A new tuning with the same count keeps the frets.
- [x] AC6 (TICKET-036, in the browser): a saved Identify favorite loads back into the Identify tab with its frets, and a refresh on Identify brings the view back.
- [x] AC7 (TICKET-032 §3): `parseSnapshot` accepts an identify view and returns `null`, without throwing, for a length other than the string count or an entry that is not `null` or a whole number 0–24. Views saved before still load.
- [x] AC8 (D01): with "Octaves" chosen on Scale first, Identify draws its own frets and no ghosts.
- [x] AC9: a region dragged on Scale does not clip the Identify neck and is still there on return; `←` and `→` on Identify leave the Scale tab's window alone.
- [x] AC10: without `onPickCell`, clicking, dragging and playing dots work as before: the existing tests of them pass unchanged.
- [x] AC11: `docs/USER_GUIDE.md` (now five tabs, the new one described), `README.md` ("Four tabs") and `CONTEXT.md` (`Content`, what an Identify favorite omits, `Fretboard.svelte`) match.
- [x] AC12: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1 (defaults), AC7, AC8: Vitest. Put the default frets in a pure helper, such as `defaultFrets(stringCount)` in `identify.ts`. `src/lib/store.test.ts`: parsing, `describeContent`, `favoriteName` without a fret range. `src/lib/view.test.ts`: `board` for identify in each display mode, `usableAnchors` for identify, neutral dots.
- AC2 (hidden drag hint): `src/lib/Fretboard.test.ts`, server render with `onPickCell`.
- AC2, AC3, AC5, AC6, AC8, AC9: Playwright, `e2e/identify.spec.ts` (new), two tests at most:
  - Input: choose Octaves and drag a region on Scale; on Identify set and mute by click, check the select, the heading and that `played()` stays empty, mute with Enter; press `→`; back on Scale the region is still there and, once "Position" is chosen, the window still reads frets 5–9.
  - Keeping: save a favorite, change the frets, load it, refresh; then change to the 7-string preset from another tab and find the default for 7 strings.
- An empty position has no element of its own. Add a helper to `e2e/fixtures.ts` that clicks the neck at a cell with `click({ position })`: the drawing is 1214 units wide, fret `f` is at x = 46 + 46·f, and string index `s` of `n` at y = 22 + 34·(n − 1 − s) + 17, scaled by the rendered width. P5-07 needs it too.
- AC10, AC11: gate and diff.

## Files likely touched
- `src/lib/store.svelte.ts`, `src/lib/view.ts`, `src/lib/identify.ts`, `src/App.svelte`, `src/lib/Fretboard.svelte`, and the test files beside them
- `e2e/identify.spec.ts` (new), `e2e/fixtures.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `README.md`

## Out of scope
- Chord names, messages, links to the Chord tab and coloured dots (P5-04). The Practice tab.
- Playing a note as it is set; more than one fret per string; a drag or a barre gesture; Labels on this tab.
- Changing how the Progression tab uses the arrow keys, the region or its pins.
- Ticking task 5.2 in `docs/plan.md`; P5-04 does that.

## Notes
- Decided: focus moves to the string's select only when the dot has keyboard focus (`:focus-visible`), because after a mouse click the arrow keys would then change that select.
- Decided: a drag on a pickable neck is still tracked but draws and selects nothing, because the browser sends a click when a drag ends, and it would set a fret.
- Decided: a dot reports its own cell instead of going through `cellAt()`, because a screen reader's click may have no position.
- Decided: Identify has its own branch in `App.svelte`, like Progression, because it shares only the tuning and favorites panels with the other sidebar tabs.
- Decided: `parsePin` is now `parseFrets`, because both a pin and an Identify view use it; its rule is unchanged.
- Tests changed: `Fretboard.test.ts` `draw` takes an optional `onPickCell`; three `store.test.ts` loops over content kinds also cover identify. No existing assertion changed.
- AC mapping (tester, round 1; "e2e 1" and "e2e 2" are the two tests of `e2e/identify.spec.ts`):
  - AC1: `identify.test.ts` default frets; e2e 1 (opens `x-3-2-0-1-0`), e2e 2 (all muted on 7 and 4 strings, default on DADGAD).
  - AC2: e2e 1 (click, dot click, no sound, no region after a drag, selects both ways, window 5–9); `Fretboard.test.ts` drag hint.
  - AC3: e2e 1 (Enter and Space mute and focus the string's select; a mouse click does not).
  - AC4: e2e 1 (6 selects, their options `×` and 0–24 ADDED, names, Play, Clear, × at the nut ADDED).
  - AC5: e2e 2 (same and other string count; parked, Progression tab and link of another count ADDED).
  - AC6: e2e 2 (save, load, stored session, refresh).
  - AC7: `store.test.ts` accept, reject and older-view tables.
  - AC8: `view.test.ts` identify view; e2e 1 (Octaves first, no ghosts).
  - AC9: e2e 1 (region ignored and kept; `←` and `→` in Position mode ADDED, the earlier press was in Octaves mode).
  - AC10: existing Fretboard and browser tests pass unchanged.
  - AC11: diff of `USER_GUIDE.md`, `README.md`, `CONTEXT.md` read.
  - AC12: gate passed (662 unit, 59 browser); the two new browser tests passed 10 times each.

### Deferred findings
- spec-security/SS1 nit 0.9 src/lib/store.svelte.ts:252: A hand-made link, session or backup with the fret `-0` is accepted, and that string's select is then blank instead of showing `0`.
