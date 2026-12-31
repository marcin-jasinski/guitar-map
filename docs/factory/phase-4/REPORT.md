# Factory run report — Phase 4, More chords and scales

- **Run:** phase-4 · started 2026-12-28T18:11:34+01:00 · report written 2026-12-28T19:47:08+01:00 (before the final integration gate and merge)
- **Outcome:** integration gate green (check ok, 601 unit, 56 browser tests); merged into local `develop`, not pushed
- **Branch:** `factory/phase-4` · base 0bfcbf1 · last code commit 85636d9 · nothing is pushed

There are now 33 chord types, six more scales, and links between chords and scales in both directions.
TICKET-037, TICKET-042 and TICKET-038 are closed with a Resolution. No ticket needed a fix round. The
whole-run review found one major defect (H1), fixed with a regression test. The last full gate, after that
fix, was green with 601 unit and 56 browser tests (369 and 50 before the run).

## Audit first

1. **D02, decided by the judge from a single ballot, so no panel tested it.** If the Chord tab has not been
   opened yet, "Add to overlay" opens it with the new chord alone, without the default C major. The first press
   then does the same as "Open in Chord tab", so a player may expect to see two chords.
2. **Old chord favorites may open on another shape of the same chord** (TICKET-037 Resolution). A favorite
   stores the index of its shape, and the required-tone filter also applies to the old chord types. In standard
   tuning this concerns `maj7 shell`, one `add9` (on A) and most slash chords, inversions included. Without a
   slash bass, triads, sixths and sevenths keep their number of shapes. There is no migration, and
   `Store.version` stays 1.
3. **The slowest case still takes about 2.5 s.** Opening a link to, or reloading, a progression of 32 extended
   chords on 8 strings freezes the page that long (1.2 s on 7 strings). It was 5.7 s before the H1 fix. With the
   old chord types the whole-run review measured about 1.2 s for 32 chords on 8 strings before this phase.
4. **D01: octave views may now put extra notes on one string.** This happens only where no root had a complete
   path within reach. The judge computed the figures again, because the three Q01 solvers shared a scratch
   folder and overwrote each other's scripts, so their agreement may not be independent.
5. **H2, not fixed:** a chord or scale opened from another tab can start on a later shape or root, not the
   first, because `openContent` keeps the old step (`src/App.svelte`). The behaviour is older than this phase,
   but the new links make it common.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P4-01 | Offer only voicings that sound every required chord tone | done | 3b7bea3 | 0 | No findings; one existing assertion changed on purpose |
| P4-02 | Prune and memoise the voicing search | done | d4aaeb7 | 0 | No findings |
| P4-03 | Add the 17 extended and altered chord types with tension labels | done | 501351b | 0 | One deferred minor, one nit |
| P4-04 | Group the chord types in all three pickers | done | 2e7b99f | 0 | No findings |
| P4-05 | Accept common spellings of typed chord symbols, and close TICKET-037 | done | f95fd68 | 0 | One minor, its wording corrected in the Resolution |
| P4-06 | Add six scales and group the scale picker | done | 6e45e09 | 0 | One deferred nit |
| P4-07 | Complete octave paths that stop early, and close TICKET-042 | done | cecf548 | 0 | Applies D01 |
| P4-08 | Generalise diatonic triads to `diatonicChords` for sizes 3 and 4 | done | 3d65fb6 | 0 | No findings |
| P4-09 | Switch the scale's chord chips between triads and 7ths | done | a5b395c | 0 | No findings |
| P4-10 | Open a scale degree in the Chord tab or add it to the overlay | done | 70af92e | 0 | Applies D02 |
| P4-11 | List the scales that fit a chord, and close TICKET-038 | done | 3862178 | 0 | No findings |

The whole-run fix is commit 85636d9. The existing tests changed on purpose are named, with reasons, in the
Resolutions of TICKET-037 and TICKET-038; TICKET-042 changed none.

## Decisions

The judge-decided question comes first.

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D02 | Q02 overlay with nothing parked | judge | local | "Add to overlay" opens the Chord tab with the new chord alone | One ballot; the first press looks like "Open in Chord tab" |
| D01 | Q01 octave path that stops early | unanimous | local | Keep today's paths where any root completes; only otherwise a string takes extra notes, with no cap | Some low roots stay hidden, as before; a fixed scale case on a preset offers a single root |

Method counts: unanimous 1 · majority 0 · debate 0 · judge 1. Blockers: 0.

Questions answered from the briefs, without a panel: Q03 (the required-tone filter covers the old chord types
too), Q04 (no migration of saved shape indexes), Q05 (the search may prune in other exact ways, since the
brief's span rule skips nothing), Q06 (`9sus4` shows `9` and `4`), Q07 (roots outside the menus map to the
enharmonic root, for both links), Q08 (`iMaj7`, `IIImaj7♯5`, `vii°7`), Q09 (a fitting scale holds the optional
tones too, so the altered scale is not listed for `7♯9`). The answer to Q04 understates which favorites shift;
item 2 under "Audit first" and the TICKET-037 Resolution are correct.

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D02 | judge | none | sonnet x1 / opus | P4-10 (done, 0) | none |
| D01 | unanimous | none | sonnet x3 / opus | P4-07 (done, 0) | none |

D01 counted 4 incomplete arpeggio cases. After P4-03 added chord types there were 28, and the fix covers all of
them; the TICKET-042 Resolution gives 28.

## Panel statistics

Unanimous 1 · majority 0 · judge 1 · round-2 debates 0 · vote changes 0 (toward the final decision 0, away 0) ·
ballots discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

In the Q01 tally two figures (from the skeptic and the pragmatist) were false in detail. The conclusions held,
so the judge counted both ballots.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`) and the repository has no personas or scenarios.

## Quality checks

None configured (`checks.md`), so none were run.

## ADRs written

None. Decisions are in `docs/factory/phase-4/decisions/`.

## Deferred findings

| Ticket | Finding | Location |
|---|---|---|
| P4-03 | correctness/C1 (minor, 0.5): switching a slash bass on starts at the chord's second interval, so chords with a 9th and a 3rd start on the 9th, not the 3rd (`add9` already did; named as a known limit in TICKET-037) | `src/lib/theory.ts:190` |
| P4-03 | correctness/C2 (nit, 0.8): the `bassOptions` comment about "the four altered-fifth chords" is no longer true | `src/lib/theory.ts:180` |
| P4-06 | standards/S1 (nit, 0.8): comments and one test title still say the parent-scale tie-break follows the order of `SCALES`; it follows `PARENT_SCALES` | `src/lib/progression.test.ts:111` |
| whole run | H2 (minor, 0.8): `openContent` keeps the old step, so a chord or scale opened from another tab can start on a later shape or root | `src/App.svelte:211` |

P4-05 spec-security/S1 (minor, 0.95: the TICKET-037 Resolution understated which old favorites shift) is listed
as deferred in that ticket; the wording was corrected during the run. The other tickets have no deferred
findings.

Also noted, not findings: in a custom tuning with strings out of pitch order or far apart, an octave path may
still stop early (TICKET-042 Resolution).

## Manual checks still open

Phase 4 has none: its "Done when" holds no `(manual)` item, and the three briefs list no manual checks.

Still open from earlier phases, left unticked in `docs/plan.md`:

- **(manual)** Phase 2: exported SVG and PNG look like the neck on screen, in light and dark theme.
- **(manual)** Phase 3: by ear, looping has no gap and the click sits with the chords.

## Statistics

- Tickets: 11 done, 0 parked. Fix rounds in tickets: 0. Whole-run fixes: 1 (H1: the voicing search ran on the
  reactive tuning, which about doubled its time in the app).
- Disputed findings and judge verdicts on findings: none. Decisions: 1 unanimous, 1 judge.
- Forced continuations: 0 (stalled: 0).
- Agent calls, from the hook state. Some counts are probably low: the run directory holds 34 reviewer verdict
  files (11 tickets × 3 lenses, plus the whole-run review; test-guard not counted) against 27 reviewer calls,
  and four solver ballots against three solver calls.

| Role and model | Calls counted |
|---|---|
| replanner (opus) | 1 |
| planner (opus) | 1 |
| solver (sonnet) | 3 |
| judge (opus) | 2 |
| ticket-writer (opus) | 1 |
| implementer (default) | 11 |
| tester (sonnet) | 11 |
| reviewer (opus) | 20 |
| reviewer (sonnet) | 7 |
| fixer (default) | 1 |
| scribe (sonnet) | 1 |
| **Total** | **59** |

Documentation step: `docs/plan.md` (the phase heading and three "Done when" boxes) and `README.md` (the chord
chips are no longer triads only). `docs/USER_GUIDE.md` and `CONTEXT.md` were updated by the tickets and match
what was built. The change added no environment variables or configuration.
