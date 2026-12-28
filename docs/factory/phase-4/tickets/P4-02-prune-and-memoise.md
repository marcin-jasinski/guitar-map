---
id: P4-02
title: Prune and memoise the voicing search
status: done
plan_tasks: [4.1]
decisions: []
spec: []
worker: implementer
depends_on: [P4-01]
size: S
issue:
commit: d4aaeb7
fix_rounds: 0
---
## Goal
The voicing search gives exactly the shapes it gives now, but skips branches that cannot succeed and remembers recent results. Editing a progression then does not search
every chord again.

## Context
Brief: `wayfinder/tickets/037-more-chords.md` ("Speed").
- `src/lib/view.ts`: `voicing()` walks every combination of one fret or a mute per string and checks each full shape in `consider()`. `chordVoicings()` calls it for each 5-fret window.
  After P4-01 it takes the required pitch classes, and repeats without that filter if nothing is found.
- `solveChain()` in `src/lib/progression.ts` calls it, through `chordCandidates()`, for every chord on every edit. A prototype took about 155–185 ms for G13 on 8 strings.
- Each result is a `Board` (`cells`, `barre`, `omits`, `ghosts`). `omits` holds note **names**, taken from the `dots`.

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
No protocol decision; these come from the brief and an answered question.
- **Brief:** skip branches whose fretted span already exceeds `MAX_SPAN`. Memoise `chordVoicings()` by tuning pitches, pitch classes, required tones, root and bass, with a cap of 200 entries. Callers must not mutate results.
- **Q05:** the span rule alone skips nothing, because a window of 5 frets has a span of at most 4 and `MAX_SPAN` is 5. Keep it, since it is cheap and protects a wider window. Add other *exact* pruning: skip a branch
  that already has too many inner mutes for the kind of shape searched, or, in the one-mute search, more than `MAX_PLAYED_WITH_MUTE` played strings. Do not prune on fingers unless the
  bound is safe: a barre can lower the count later.

Implementation notes:
- A muted string counts as an inner mute only once a higher string is played.
- Keep the search order. On equal scores the first shape found wins (`score > best.score`).
- F♯9 and G♭9 have the same pitch classes but omit `C♯` and `D♭`. Put the note names in the key, in the order of `dots`, or work out `omits` outside the cache.
- Separate the key's parts so that two different inputs cannot give one key. When the cap is reached, drop the oldest entry; a `Map` keeps insertion order.
- For testing, export the uncached search with a switch for pruning, such as `findVoicings(…, prune = true)`, so that the plain search shares the scoring code.
- Check that no caller changes `cells`, `ghosts` or the array. Mark the result type read-only if that is a small change.

## Acceptance criteria
- [x] AC1 (TICKET-037): pruned results equal those of the plain search, in the same order and with the same `barre` and `omits`, on a sample that covers plain, seventh, shell and slash chords, one chord that
      needs the unfiltered fallback, and 6-, 7- and 8-string tunings.
- [x] AC2 (TICKET-037): memoised results equal the uncached ones, on the first call and on a repeated one.
- [x] AC3: two enharmonic chords whose shapes omit a tone each name it in their own spelling, whichever is asked for first. In standard tuning some shapes of F♯7 over its own 7th (`bass: 10`) omit `C♯`,
      and the same shapes of G♭7 over its 7th omit `D♭`. Without a bass, no F♯7 shape there omits anything.
- [x] AC4: the memo never holds more than 200 entries, and a result asked for again after it was dropped is still right.
- [x] AC5: a changed tuning, bass or set of required tones is never answered with another one's result.
- [x] AC6: `CONTEXT.md` (Voicing) says that results are shared and must not be changed. Task 4.1 is ticked in `docs/plan.md`.
- [x] AC7: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC5: `src/lib/view.test.ts`. Keep the sample small: each test must stay well below Vitest's 5 s limit on a slow machine. The plain search on 8 strings is the slow part.
- AC4: ask for more than 200 different chords, then for the first again. Compare results, or export the size if there is no other way to see the cap.
- AC6: read the diff. No browser test: nothing visible changes.

## Files likely touched
- `src/lib/view.ts`, `src/lib/view.test.ts`
- `CONTEXT.md`, `docs/plan.md` (only the box of task 4.1)

## Out of scope
- New chord types; any change to the shapes, their order or the scores.
- Caching `solveChain()`, `noteMap()` or octave paths. A web worker.
- In `docs/plan.md`: the phase heading and the "Done when" boxes.

## Notes
For the Resolution of TICKET-037 (written in P4-05): the brief's span rule alone has no effect; say which pruning does the work.

- Decided: `Board`'s fields and the array from `chordVoicings()` are read-only types, because it took only type changes (`cellMidis`, `chordVoicing`, `playedPitches`, two `Fretboard` props). No caller changes a result.
- Decided: the memo drops the oldest *stored* entry; a hit does not renew it, as the implementation notes say.
- Decided: the omitted note names are in the key, rather than worked out outside the cache.
- Existing test changed: the `boards` helper in `view.test.ts` ("partial barres and one interior mute") returns `readonly Board[]`. Type only; no assertion changed.
- Measured for the Resolution, G13 on 8 strings (F♯1 + 7-string standard), median of 15 runs: plain search 149 ms, pruned 79 ms, remembered under 0.1 ms. The inner-mute and played-string rules do the work.

AC to test mapping (tester, round 1):
- AC1: `view.test.ts` "pruning and remembering the voicing search": "the pruned search finds what the plain one does" (8 rows; the fallback row now asserts it fell back). One-off run: 4390 cases, no difference.
- AC2: `view.test.ts` "pruning and remembering the voicing search": "a remembered result equals a fresh one, on the first call and on a repeated one".
- AC3: `view.test.ts` "pruning and remembering the voicing search": "enharmonic chords name an omitted tone in their own spelling" (ADDED: nothing omitted without a bass).
- AC4: `view.test.ts` "pruning and remembering the voicing search": "the 200 latest results are kept, and a dropped one is found again".
- AC5: `view.test.ts` "pruning and remembering the voicing search": "another tuning, bass or set of required tones gets its own result" (ADDED: octave-only tuning change; bass C against no bass).
- AC6: read the diff: `CONTEXT.md` (Voicing) and the box of task 4.1 in `docs/plan.md`.
- AC7: gate passes: check 0 errors, 388 unit tests, 51 browser tests.
