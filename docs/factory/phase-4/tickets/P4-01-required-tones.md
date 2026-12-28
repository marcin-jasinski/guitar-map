---
id: P4-01
title: Offer only voicings that sound every required chord tone
status: done
plan_tasks: [4.1]
decisions: []
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: 3b7bea3
fix_rounds: 0
---
## Goal
Each chord type can name the tones a voicing may leave out. The voicing search offers only shapes that sound all the other tones, and falls back to today's
search only when the whole neck has no such shape. The "omits" hint stays true in both cases.

## Context
Brief: `wayfinder/tickets/037-more-chords.md` ("Data", "Voicing search"). The new chord types come later (P4-03); without this filter C9 would come out with no 3rd.
- `src/lib/theory.ts`: `CHORDS: Record<string, Formula & { suffix: string }>`, 16 entries.
- `src/lib/view.ts`: `voicing()` finds the best shape in one 5-fret window; `chordVoicings(tuning, dots, rootPc, bassPc?)` slides it up the neck, once for adjacent-string shapes and, for some chords,
  once for shapes with one muted inner string. Completeness is only a score (`COMPLETE`), so a shape without its 3rd can win.
- `chordVoicings()` has three callers: `board()` in `view.ts`, the stepper (`voicings`) in `src/App.svelte`, and `chordCandidates()` in `src/lib/progression.ts`. If they
  pass different required tones, the stepper and the neck disagree.
- `App.svelte` shows `Nothing complete fits here — omits …` when `neck.omits` is not empty. That is untrue for a shape that only leaves out an optional tone.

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
No protocol decision; these come from the brief and the answered questions.
- **Brief:** `chordVoicings()` first considers only shapes that sound every non-optional tone. This is a filter, not a score. If that yields nothing on the whole neck, it repeats without the
  filter, as today. A slash bass is always required. The completeness bonus still goes only to shapes with every tone. Callers pass the required pitch classes in.
- **Brief:** `maj7`, `min7` and `dom7` get `optional: [7]`; all other existing types get none.
- **Q03:** the filter applies to the existing types too. So C/B♭ (which needs its 5th) now has fewer shapes than C7/B♭.
- **Q04:** no migration of favorites. A stored `display.anchor` may open on another shape of the same chord, and `board()` clamps one that is too high. Pinned progression voicings are stored as frets and do not change.

Suggested shape, cheap to change:
- `optional?: number[]` on the `CHORDS` entry: intervals in semitones.
- One pure exported helper beside `chordNotes` in `theory.ts`, such as `requiredTones(root, type)`, returning the pitch classes of the non-optional tones. The root is never optional.
  The bass filter already guarantees the bass, also when it is an optional tone.
- Make `required` a **mandatory** parameter of `chordVoicings()`, so the type check finds a caller that forgets it.
- "Nothing" is judged over the whole neck and both kinds of shape together, not per window.

## Acceptance criteria
- [x] AC1 (TICKET-037): `maj7`, `min7` and `dom7` have `optional: [7]`; no other existing entry has `optional`.
- [x] AC2 (TICKET-037): for every existing chord type on all 17 `ROOTS` in standard tuning, there is at least one shape and none omits a non-optional tone.
- [x] AC3 (TICKET-037): when no shape on the whole neck sounds all required tones, the search returns what the unfiltered search finds, and each shape's `omits` names what is missing.
- [x] AC4 (TICKET-037): every slash voicing still has its bass as the lowest note.
- [x] AC5: `board()`, the stepper in `App.svelte` and `chordCandidates()` pass the same required tones for the same chord.
- [x] AC6 (Q03): C/B♭ offers only shapes that sound G; C7/B♭ may leave G out, and has more shapes.
- [x] AC7: the hint reads `This shape omits …` and no longer claims that nothing complete fits.
- [x] AC8: `docs/USER_GUIDE.md` ("Voicings") says that a shape may leave out a less important tone, such as the 5th of a 7th chord, and that the text below the neck names it. `CONTEXT.md`
      (Voicing, `Board`) describes the required-tone filter, its fallback and `omits`.
- [x] AC9: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1: `src/lib/theory.test.ts`. AC2, AC4, AC6: `src/lib/view.test.ts`.
- AC3: `view.test.ts`, with a made-up tuning: four strings all tuned to C3 and C°7. A 5-fret window reaches at most two of its tones on such strings.
- AC5: `view.test.ts` for `board()` against `chordVoicings()` over several `anchor` values; `src/lib/progression.test.ts` for `chordCandidates()` (each candidate of a `maj7 shell` sounds all
  its tones); the type check for `App.svelte`.
- AC7, AC8: read the diff.

**Existing tests to change, both in `src/lib/view.test.ts`** (the test guard flags lost assertions, so repeat this in Notes):
- "a foreign bass counts as a pitch class, a chord tone in the bass does not": its **last assertion only**,
  `expect(shapes('C', 'major', 10)).toEqual(shapes('C', 'dom7', 10))`, and the comment above it. It pins that C/B♭ and C7/B♭ have the same shapes; the brief now makes
  the 5th required in C and optional in C7. Replace it with the assertions of AC6. The rest of the test stays.
- The `boards` helper and "every slash voicing really has the bass on the bottom (TICKET-029)" call `chordVoicings()` directly: add the new argument there. No assertion changes.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/view.ts`, `src/lib/progression.ts`, `src/App.svelte`
- `src/lib/theory.test.ts`, `src/lib/view.test.ts`, `src/lib/progression.test.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- New chord types (P4-03); pruning and the memo (P4-02); any change to the scores, the one-mute rule or `fingering()`.
- Migrating saved shape indexes. Changing `pinFits` or `guideVoices`.
- Ticking task 4.1 in `docs/plan.md`: P4-02 does that.

## Notes
For the Resolution of TICKET-037 (written in P4-05): an old chord favorite may open on another shape of the same chord. In standard tuning plain triads, sixths and sevenths keep their count;
`maj7 shell` and slash chords over a foreign bass lose incomplete shapes.

Existing tests changed, all in `src/lib/view.test.ts`:
- "a foreign bass counts as a pitch class, a chord tone in the bass does not": last assertion and its comment replaced by those of AC6, because the 5th is now required in C/B♭ and optional in C7/B♭.
- The `boards` helper, "every slash voicing really has the bass on the bottom (TICKET-029)", "a single chord ignores the window and follows its shape index instead",
  "the same chord sounds where it is drawn, not where the window used to be" and "a slash chord sounds its bass, chord tone or not (TICKET-029)": only the new mandatory argument
  of `chordVoicings()` was added (the last three also call it directly); no assertion changed.

Decided: `required` stands before the optional `bassPc`, because a mandatory parameter cannot follow an optional one.
Decided: the AC5 test of `chordCandidates()` also covers Cm7♭5 on a 4-string bass, because a `maj7 shell` passes through the guide-voice filter alone.

AC -> test (tester, round 1):
- AC1: `theory.test.ts` "of the first 16 types, only maj7, min7 and dom7 may drop a tone: the 5th" (plus "required tones are the pitch classes of the others").
- AC2: `view.test.ts` "every type on every root has a shape, and none omits a required tone".
- AC3: `view.test.ts` "where no shape sounds every required tone, the search drops the filter and omits says so".
- AC4: `view.test.ts` "every slash voicing really has the bass on the bottom (TICKET-029)"; "the fallback search still puts a slash bass underneath" (added).
- AC5: `view.test.ts` "the board steps through the same shapes as the stepper"; `progression.test.ts` "every candidate voicing sounds all required tones"; `e2e/app.spec.ts` "the stepper offers the shapes the neck draws, and a shape names what it omits" (added).
- AC6: `view.test.ts` "a foreign bass counts as a pitch class, a chord tone in the bass does not".
- AC7: the same e2e test (added).
- AC8: read in the diff (`docs/USER_GUIDE.md`, `CONTEXT.md`).
- AC9: gate, 376 unit and 51 browser tests passed, check clean.
