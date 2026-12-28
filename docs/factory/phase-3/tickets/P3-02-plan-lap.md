---
id: P3-02
title: Plan one lap of a progression with the pure planLap
status: done
plan_tasks: [3.1]
decisions: []
spec: []
worker: implementer
depends_on: [P3-01]
size: S
issue:
commit: b76b876
fix_rounds: 0
---
## Goal
A pure function, `planLap`, says when every beat and strum of one lap falls, how long each strum rings and how long the lap is. All
timing rules are fixed by tests here, before any sound uses them.

## Context
- P3-01 added `Chord.beats?`, the content's `bpm?` and `beatsPerBar?`, and exported their limits and defaults from `src/lib/progression.ts`.
- `src/lib/transport.ts` does not exist. `src/lib/Progression.svelte` still plays with `setTimeout`, 1200 ms per chord; P3-04 replaces that.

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
No decision record of its own. **The brief decides:**
- `planLap({ chords, bpm, beatsPerBar, countIn })` in `src/lib/transport.ts` returns the timed events of one lap (`time`, `beat`, `accent`, and
  a `chord` index where a strum falls) plus the lap duration.
- A chord is strummed when it starts, and again every `beatsPerBar` beats while it lasts. Bars are counted from the start of the lap;
  the click is accented on beat 1 of each bar.
- A strum rings until the next strum or the end of its chord, capped at 4 s. The count-in is one bar.

**Q06 (answered by the brief):** accents start again with each lap, even after a short last bar. Strums are counted from the start of their chord, not of
the bar: a 6-beat chord in 4/4 is strummed on its beats 1 and 5. In 6 the accent is on beat 1 only. `60 / bpm` is one beat in every meter.

**D02 and D03 (binding for the signature):** `planLap` has no input for the *Click* and *Chords* toggles. It always gives every beat and every `chord` index.

**Local choices already taken (smallest option)**
- There is one event per beat, in time order. `time` is in seconds from the start of the lap, count-in included, and so is the duration.
- `beat` counts from 1 at the first chord. Count-in beats are 0 and below: in 4/4 they are −3, −2, −1, 0. So `beat < 1` means count-in, and
  no extra field is needed.
- An event with a `chord` also has the strum's ring in seconds (suggested name `ring`), so that this rule is tested here too.
- With no chords the lap has no events and duration 0, even with a count-in. The caller must not loop on that.

Implementation notes:
- A chord without `beats` lasts `DEFAULT_BEATS`. The function needs only `beats` of each chord.
- Compute each time from its beat number (`n * 60 / bpm`), not by adding up, so rounding does not grow.

## Acceptance criteria
- [x] AC1 (TICKET-033): at 100 BPM a 4-beat chord lasts 2.4 s: the second chord is strummed at 2.4 s, and two chords make a lap of 4.8 s.
- [x] AC2 (TICKET-033): an 8-beat chord in 4/4 is strummed twice, on its beats 1 and 5; a 6-beat chord likewise; a chord shorter than a bar once.
- [x] AC3 (TICKET-033): with 3 beats per bar the accents fall on beats 1, 4 and 7, also when a chord starts inside a bar.
- [x] AC4 (TICKET-033): a count-in adds exactly one bar before the first chord, with no `chord` index, an accent on its first beat only, and every
      later event moved by one bar.
- [x] AC5 (TICKET-033): a strum rings until the next strum or the end of its chord, and never over 4 s (40 BPM, 4 beats: 4 s, not 6 s).
- [x] AC6: a chord without `beats` lasts 4 beats in 3/4 as well; accents do not restart at a chord; no chords give an empty lap of length 0.
- [x] AC7: `CONTEXT.md` and the module table in `README.md` have a row for `src/lib/transport.ts`, and the `CONTEXT.md` glossary defines
      **Lap** (one pass through the progression) and **Count-in**. Task 3.1 is ticked in `docs/plan.md`.
- [x] AC8 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Vitest, `src/lib/transport.test.ts` (new): AC1–AC6. Compare times with `toBeCloseTo`.
- AC7: read the diff. AC8: run the gate.

## Files likely touched
- `src/lib/transport.ts` (new), `src/lib/transport.test.ts` (new)
- `CONTEXT.md`, `README.md`, `docs/plan.md`

## Out of scope
- Any use of Tone.js or of `planLap` in the app; the user guide.
- Swing, strumming patterns, chords that start off the beat.
- In `docs/plan.md`: the phase heading and the "Done when" boxes; the factory's closing step owns those.

## Notes
- Decided: the strum length field is named `ring`, as the ticket suggests, and is present exactly when `chord` is, because a beat without a strum has nothing to ring.
- AC → test (round 1, tester; tests are in `src/lib/transport.test.ts`):
  - AC1: "at 100 BPM a 4-beat chord lasts 2.4 s"
  - AC2: "a chord is strummed again every bar length while it lasts", "strums count from the start of their chord, not of the bar"
  - AC3: "accents fall on beat 1 of each bar, counted from the start of the lap"
  - AC4: "a count-in adds one bar before the first chord" (tightened to `toEqual`)
  - AC5: "a strum rings until the next strum or the end of its chord, at most 4 s", "only a beat with a strum has a chord and a ring" (added)
  - AC6: "a chord without beats lasts 4 beats in every meter", "no chords give an empty lap, even with a count-in"
  - AC7: diff of `CONTEXT.md`, `README.md`, `docs/plan.md` read; all present
  - AC8: gate passed (check, 363 unit tests, 36 e2e)
