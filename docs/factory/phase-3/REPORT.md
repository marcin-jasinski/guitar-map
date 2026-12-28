# Factory run report — Phase 3, Tempo and metronome

- **Run:** phase-3 · started 2026-12-28T15:38:23+01:00 · report written 2026-12-28 about 18:10+01:00 (before the final integration gate and merge)
- **Outcome:** integration gate green (check ok, 369 unit, 50 browser tests); merged into local `develop`, not pushed
- **Branch:** `factory/phase-3` · base fb4312b · last code commit 5b9d0ee

All 7 tickets are done, none parked, and none needed a fix round. The brief TICKET-033 is closed. The
whole-run review found one major defect, fixed with a regression test. The last full gate, after that fix,
was green with 369 unit and 50 browser tests (344 and 36 before the run). The run stopped once on a usage
limit after P3-04 and was resumed.

## Audit first

The first three were decided by the judge from a single ballot, so no panel tested them.

1. **D02: with *Chords* off, the highlighted chord still moves.** The neck changes under the click even with
   both *Click* and *Chords* off, and there is no option to keep it still. Changing this is one condition.
2. **D03: *Click* and *Chords* act within the lap, not from the next one.** This reads the brief's "changes
   apply from the next lap" as not covering the toggles. A switch made within about 0.1 s of a beat acts one
   step later.
3. **D05: with ↑↓ looping, the lowest note sounds once where two laps meet.** The brief does not cover the
   turnaround. A side effect: ⟳ switched on while the very last note sounds does not start another lap.
4. **Listen to it (open manual check).** Nobody has judged by ear that a loop has no audible gap and that
   click, chords and highlight feel together. The browser tests compare recorded start times, in Chromium only.
5. **The defect found late (H1, fixed in 5b9d0ee).** A progression of 1-beat chords looping above 200 BPM
   never saved the session, so edits made meanwhile were lost on a refresh. The session is now saved at most
   every 300 ms instead of 300 ms after the last change (`src/App.svelte`), which affects every tab.

Also expected behaviour, as the brief asks: a progression now moves at 2.4 s per chord by default
(100 BPM, 4 beats), where it was 1.2 s.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P3-01 | Add tempo, meter and chord lengths to the progression data | done | 6d37a13 | 0 | One deferred minor |
| P3-02 | Plan one lap of a progression with the pure planLap | done | b76b876 | 0 | No findings |
| P3-03 | Give playback its own output, so Stop cuts what it started | done | 65688df | 0 | Applies D01; also changes scale runs, which no longer ring after Stop |
| P3-04 | Play progressions in time through the Transport | done | 1fabc9d | 0 | Two existing browser tests changed on purpose |
| P3-05 | Set tempo, meter and chord lengths on the Progression tab | done | 9408d4c | 0 | No findings |
| P3-06 | Add the click, the count-in and the Chords toggle | done | b3fa678 | 0 | One nit, resolved in P3-07 |
| P3-07 | Add tempo and loop to scale and arpeggio playback, and close TICKET-033 | done | 06fdb4e | 0 | One deferred minor |

The existing tests changed on purpose are named, with reasons, in the Resolution of
`wayfinder/tickets/033-tempo-metronome.md`.

## Decisions

Judge-decided questions come first.

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D02 | Q02 highlight without strums | judge | local | With *Chords* off, the highlighted chord still moves | No way to have a still neck while the metronome runs |
| D03 | Q03 toggles during playback | judge | local | *Click* and *Chords* act from the next beat or strum; *Count-in* is read at Play | A late switch acts one beat or strum later |
| D05 | Q05 turnaround note in an ↑↓ loop | judge | local | The lowest note sounds once where two laps meet; the final lap ends on it | ⟳ switched on during the very last note does not loop |
| D01 | Q01 Stop and ringing notes | unanimous | local | Playback has its own output, which Stop fades (about 40 ms) and discards; clicked notes ring on | The second sampler was confirmed by reading Tone's source when decided; P3-03 then added browser tests of the cut |
| D04 | Q04 changes during a scale loop | unanimous | local | Each lap reads notes, tuning, ↑↓ and BPM again; ⟳ is read at the end of the lap | Until the lap ends the neck shows the new view while the old one sounds |

Method counts: unanimous 2 · majority 0 · debate 0 · judge 3. Blockers: 0.

Questions answered without a panel: Q06 (bars are counted from the start of each lap), Q07 (new chords last
4 beats in every meter; presets keep the tempo), Q08 (a view with an out-of-range value is refused whole),
Q09 (without ⟳ the metronome stops after one lap), Q10 (changing a chord's length keeps its pinned voicing).

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D01 | unanimous | none | sonnet x3 / opus | P3-03 (done, 0), P3-04 (done, 0), P3-06 (done, 0) | none |
| D02 | judge | none | sonnet x1 / opus | P3-04 (done, 0), P3-06 (done, 0) | none |
| D03 | judge | none | sonnet x1 / opus | P3-06 (done, 0) | none |
| D04 | unanimous | none | sonnet x3 / opus | P3-07 (done, 0) | none |
| D05 | judge | none | sonnet x1 / opus | P3-07 (done, 0) | none |

## Panel statistics

Unanimous 2 · majority 0 · judge 3 · round-2 debates 0 · vote changes 0 (toward the final decision 0, away 0) ·
ballots discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

In the Q02 tally one piece of the pragmatist's evidence was false as cited (the text was in the question, not
in `scope.md`). The point held, so the judge counted the ballot.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`) and the repository has no personas or scenarios.

## Quality checks

None configured (`checks.md`), so none were run.

## ADRs written

None. Decisions are in `docs/factory/phase-3/decisions/`.

## Deferred findings

| Ticket | Finding | Location |
|---|---|---|
| P3-01 | correctness/C1 (minor, 0.95): the test "favorites that differ only in tempo, meter or a chord length are different views" passes even if the views are identical, so it does not prove what its name says | `src/lib/backup.test.ts:205` |
| P3-07 | standards/S1 (minor, 0.65): the type for one lap of a scale or arpeggio is named `Run`, but in the project vocabulary a run is the whole playback | `src/lib/audio.svelte.ts:169` |
| whole run | H2 (nit, 0.6): the module header still says "The three exports", and there are now four playback calls | `src/lib/audio.svelte.ts:6` |

P3-06 standards/S1 (nit, 0.55: the `Progression.svelte` row in `CONTEXT.md` did not name the new switches)
is listed as deferred in that ticket and was fixed in P3-07. P3-02 to P3-05 have no deferred findings.

## Manual checks still open

- **(manual)** "Done when" of Phase 3, left unticked in `docs/plan.md`: by ear, looping has no gap and the
  click sits with the chords. TICKET-033, P3-04 and P3-06 ask the same, adding that the highlight should feel
  together with the sound.

The Phase 3 heading is ticked with this one item open, as Phase 2 was closed. The Phase 2 manual check
(exported SVG and PNG look like the neck on screen) is also still unticked.

## Statistics

- Tickets: 7 done, 0 parked. Fix rounds in tickets: 0. Whole-run fixes: 1 (H1).
- Disputed findings and judge verdicts on findings: none. Decisions: 2 unanimous, 3 judge.
- Forced continuations: 0 (stalled: 0).
- Agent calls, from the hook state. The reviewer count is probably low: the run directory holds 22 reviewer
  verdict files (7 tickets × 3 lenses, plus the whole-run review; test-guard not counted) against 16
  reviewer calls.

| Role and model | Calls counted |
|---|---|
| replanner (opus) | 1 |
| planner (opus) | 1 |
| solver (sonnet) | 9 |
| judge (opus) | 5 |
| ticket-writer (opus) | 1 |
| implementer (default) | 7 |
| tester (sonnet) | 7 |
| reviewer (opus) | 11 |
| reviewer (sonnet) | 5 |
| fixer (default) | 1 |
| scribe (sonnet) | 1 |
| **Total** | **49** |

Documentation step: only `docs/plan.md` needed changes (the phase heading and four "Done when" boxes).
`docs/USER_GUIDE.md`, `CONTEXT.md` and `README.md` were updated by the tickets and match what was built.
The change added no environment variables or configuration.
