---
id: P3-05
title: Set tempo, meter and chord lengths on the Progression tab
status: done
plan_tasks: [3.3]
decisions: []
spec: []
worker: implementer
depends_on: [P3-01, P3-04]
size: M
issue:
commit: 9408d4c
fix_rounds: 0
---
## Goal
The player sets the BPM, the beats per bar and the length of each chord on the Progression tab. The values are saved with the view, and a change
made during playback is heard from the next lap.

## Context
- P3-01 added the optional `bpm`, `beatsPerBar` and `Chord.beats`, their validation, and exported limits and defaults from `src/lib/progression.ts`.
- P3-04 plays progressions through `planLap`, which reads these values at the start of each lap.
- `src/lib/Progression.svelte`: Play and ⟳ are in a `.row` under the rail. In edit mode each chord has selects in `.edit` (Degree, Accidental, Quality, Secondary
  target). `.entry` in the rail shows the numeral, the symbol and an optional label.
- `edit(i, patch)` always sets `pin: undefined`. `move` carries the whole chord. `loadPreset` replaces the tonality, chords and step only. `addChord` adds a plain I chord.
- `App.svelte` saves the session from the content, 300 ms after each change.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/033-tempo-metronome.md` is the project owner's settled decision; it beats the older specs under
  `wayfinder/guitar-map/` (such as "No duration" in `progressions-spec.md` §1). Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-033` where the reason is in the brief.
- No new runtime dependency, no backend, no new audio file. `Store.version` stays `1`; new stored fields are optional; `SCALES` and `CHORDS`
  keys are never renamed.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM), with all timing rules in `src/lib/transport.test.ts`; component markup through `svelte/server` `render`;
  browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No decision record. **The brief decides:**
- Near Play: BPM as a number input plus a slider (40–240, default 100), and beats per bar (2, 3, 4 or 6, default 4).
- In edit mode each chord gets a "beats" select (1–16, default 4). The rail shows the length only when it is not 4.
- Changes to tempo, meter and lengths apply from the next lap.

**Q10 (answered by `progressions-spec.md` §5):** changing a chord's length keeps its pinned voicing, and moving a chord carries its length. So the beats select must not
go through `edit()` as it is now.

**Q07 (answered by the brief):** a new chord has no `beats`, so it lasts 4 beats in every meter. Loading a preset keeps the current `bpm` and `beatsPerBar`. A favorite or link without
the fields uses the defaults, not the values of the view before it.

**Q08:** one invalid field makes `parseSnapshot` refuse the whole view, so a half-typed BPM (`1`, empty, `99.5`) in `content` would lose the session on refresh.

Implementation notes:
- Commit the number input on `change`, not on `input`: round, clamp to 40–240, and put the last valid value back when the field is empty.
- When the committed value equals the old one, Svelte does not rewrite the field. Set the input's `value` yourself, or `300` stays visible at 240 BPM.
- Put the rounding and clamping in a pure function in `src/lib/transport.ts` (suggested: `commitBpm(text, last)`), with Vitest tests. P3-07 uses it for the scale tabs.
- The slider gives only valid values, so it may commit while it is dragged.
- Local choice, already taken: choosing 4 beats removes `beats` from the chord, as "no accidental" does for `alter`.
- The length in the rail is text, such as "8 beats" or "1 beat". It is inside the entry's button, so screen readers get it too.
- Every control needs an accessible name of its own: the number input and the slider must differ, as must "Beats per bar" and the chord's "Beats" select.

## Acceptance criteria
- [x] AC1 (TICKET-033): the Progression tab has a BPM number input and slider that always show the same value, and a beats-per-bar select with 2, 3, 4 and 6.
      Without stored values they show 100 and 4.
- [x] AC2: typing 300 stores and shows 240, 1 gives 40, 99.5 gives 100, and an empty field returns to the last valid value. No invalid value reaches the content, even while typing.
- [x] AC3 (TICKET-033): in edit mode each chord has a "beats" select from 1 to 16. The rail shows the length as text only when it is not 4.
- [x] AC4 (Q10): changing the length keeps the chord's pinned voicing, and moving the chord carries its length.
- [x] AC5 (TICKET-033): a tempo change during a lap leaves that lap as it is and applies from the next one.
- [x] AC6 (TICKET-033): a saved favorite brings back its tempo, meter and lengths, also after a refresh. A favorite without them shows and plays the defaults.
- [x] AC7 (Q07): loading a preset keeps the tempo and meter.
- [x] AC8: `docs/USER_GUIDE.md` describes the three controls, the ranges, and that changes are heard from the next lap. `CONTEXT.md` mentions them where it describes `Progression.svelte`.
- [x] AC9 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Vitest, `src/lib/transport.test.ts`: AC2 for the pure function.
- Vitest with `svelte/server` `render`, `src/lib/ProgressionTab.test.ts`: AC1 (defaults and stored values) and AC3 (length shown only when not 4).
- Playwright, two tests at most:
  - `e2e/playback.spec.ts`, AC5: two short chords at 240 BPM with ⟳ on; change the BPM to 120 during a lap and compare the spacing of the recorded strums before and after the lap boundary.
  - `e2e/app.spec.ts`, AC2 (300 and empty in the real field), AC4, AC6, AC7: set the values, pin a voicing, change its chord's beats, save, load a preset, load the favorite, reload.
- AC8: read the diff. AC9: run the gate.

## Files likely touched
- `src/lib/Progression.svelte`, `src/lib/transport.ts`, `src/lib/transport.test.ts`, `src/lib/ProgressionTab.test.ts`
- `e2e/playback.spec.ts`, `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- Tap tempo, note values other than beats, a default length that follows the meter.
- Tempo in favorite names, or tempo in presets.
- *Click*, *Count-in* and *Chords* (P3-06); BPM for scales and arpeggios (P3-07).
- Ticking task 3.3 in `docs/plan.md`: P3-06 completes it.

## Notes
- Decided: control names are "BPM", "BPM slider", "Beats per bar" and "Beats", because each control needs its own name and "BPM" matches the visible label.
- Decided: Enter also commits a typed BPM, because the browser's `change` event fires on Enter as well as on leaving the field.
- Decided: `commitBpm` returns the last value for any text without a number, not only for an empty one.
- `ProgressionTab.test.ts`: the rendering inside `pinNote` moved to a shared `html` helper; no existing assertion changed.
- AC1: `ProgressionTab.test.ts` "tempo and meter show the stored values ...", and the `app.spec.ts` test below.
- AC2: `transport.test.ts` "a typed tempo is rounded ...", "a tempo field without a number ..."; `app.spec.ts` for the real field.
- AC3: `ProgressionTab.test.ts` "the rail shows the length ..."; `app.spec.ts` for the select.
- AC4, AC6, AC7: `app.spec.ts` "tempo, meter and chord lengths are set on the Progression tab and saved with it".
- AC5: `playback.spec.ts` "a tempo change is heard from the next lap".
- Decided: slightly tighter padding in the `.edit` row of `Progression.svelte`, because the added select pushed the remove button onto a line of its own.
Tester, round 1 (AC -> test):
- AC1: `ProgressionTab.test.ts` "tempo and meter show the stored values ..."; `app.spec.ts` "tempo, meter and chord lengths ..."
- AC2: `transport.test.ts` "a typed tempo ...", "a tempo field without a number ..."; same `app.spec.ts` test (real field, half-typed value)
- AC3: `ProgressionTab.test.ts` "the rail shows the length ..."; same `app.spec.ts` test (ADDED: one "Beats" select per chord, options 1-16, default 4)
- AC4: same `app.spec.ts` test
- AC5: `playback.spec.ts` "a tempo change is heard from the next lap"
- AC6: same `app.spec.ts` test
- AC7: same `app.spec.ts` test
- AC8: diff of `docs/USER_GUIDE.md` and `CONTEXT.md` read
- AC9: gate run: check ok, 368 unit and 43 browser tests passed
