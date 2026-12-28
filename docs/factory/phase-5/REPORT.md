# Factory run report — Phase 5, Identify and practise

- **Run:** phase-5 · started 2026-12-28T19:48:46+01:00 · report written 2026-12-28T23:38:33+01:00 (before the final integration gate and merge)
- **Outcome:** all 8 tickets done, none parked; the integration gate and the merge into `develop` are pending (the last full gate, after the H1 fix, was green with 890 unit and 65 browser tests); nothing is pushed
- **Branch:** `factory/phase-5` · base 9e05034 · last code commit c710d10

There is a new Identify tab, which names the chord of the frets you set, and a new Practice tab with three
quizzes: "Name the note", "Find the interval" and "Hear the interval". TICKET-036 and TICKET-039 are closed
with a Resolution. No ticket needed a fix round. The whole-run review found one major defect (H1, the tab bar
was wider than a phone screen), fixed with a regression test. The unit and browser tests went from 601 and 56
before the run to 890 and 65.

## Audit first

1. **D02, decided by the judge from a single ballot.** Ties between chord names follow the declared picker
   order of the chord types, not the key order of the `CHORDS` object. So E G A C with E lowest is listed as
   Am7/E before C6/E. You may have expected the sixth chord first.
2. **D04, decided by the judge from a single ballot.** In "Find the interval", a click on a fret beyond the
   chosen range does nothing at all: no score, no message. It may look as if the app is broken. The range band
   was seen on screen and is faint (note in P5-07). If it confuses, add a status hint (option D of Q04).
3. **D03, decided by majority.** The root shown in "Find the interval" is never an answer. Picking it is not
   scored and gives a message. The pragmatist would have counted it as wrong.
4. **H2, not fixed:** on a narrow screen, Practice shows the settings and tuning panel above the neck, so the
   question and the answers start below the fold (`src/lib/Practice.svelte`). Try it on a phone, together with
   the wrapped tab bar of the H1 fix.
5. **P5-04 C1, not fixed:** a region dragged on another tab clips the chord that "Open in Chord tab" opens from
   Identify, and Identify gives no sign that a region is active. `docs/USER_GUIDE.md` now says so.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P5-01 | Name a set of notes with a pure identifyChord | done | 7affddc | 0 | Applies D01, D02; no findings |
| P5-02 | Start at the first shape when a link opens content in another tab | done | 4bb8259 | 0 | Fixes H2 of Phase 4; no findings |
| P5-03 | Add the Identify tab, where frets are set on the neck or by selects | done | 6280866 | 0 | Applies D01; one deferred nit |
| P5-04 | Name the chord on the Identify tab, and close TICKET-036 | done | 5cef28a | 0 | Applies D01; one deferred minor; one existing test changed on purpose |
| P5-05 | Generate and score quiz questions in a pure quiz.ts | done | 75ce4ac | 0 | Applies D03, D04; no findings |
| P5-06 | Add the Practice tab with "Name the note" | done | 2fddf38 | 0 | No findings |
| P5-07 | Add the "Find the interval" quiz | done | 4f17fed | 0 | Applies D03, D04; one deferred minor |
| P5-08 | Add the "Hear the interval" quiz, and close TICKET-039 | done | d86a800 | 0 | No findings |

The whole-run fix is commit c710d10. The existing tests changed on purpose are named in the Resolution of
TICKET-036 and in the ticket Notes (P5-03, P5-04, P5-08).

## Decisions

The judge-decided questions come first, then the majority decision.

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D02 | Q02 `CHORDS` order in ties | judge | local | Ties follow the declared picker order from `CHORD_GROUPS` (shells left out), then root order | One ballot; the owner may have expected C6/E before Am7/E |
| D04 | Q04 clicks beyond the fret range | judge | local | Ignore them, and mark the range with the window band | One ballot; an ignored click may look like a broken app |
| D03 | Q03 the shown root for the octave | majority | local | The shown root is never an answer; picking it is ignored with a status message | The pragmatist would count it as wrong, so that "Check" always responds; the message must show on both routes |
| D01 | Q01 name of an Identify view | unanimous | local | The heading is the frets alone; the exported title and favorite name put the best match in front | The printed heading holds only frets, so the large best name must stay visible on paper |

Method counts: unanimous 1 · majority 1 · debate 0 · judge 2. Blockers: 0.

Questions answered without a panel: Q05 (a link to another tab starts at the first shape or root, which fixes
H2 of Phase 4), Q06 (frets reset when the string count changes; a saved list of another length is refused),
Q07 (Practice is not stored as the session; a refresh brings back the last content view), Q08 ("Hear the
interval" plays through `playSequence`, so leaving the tab cuts it), Q09 (a dot on a pickable neck reports its
cell and plays nothing).

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D02 | judge | none | sonnet x1 / opus | P5-01 (done, 0) | none |
| D04 | judge | none | sonnet x1 / opus | P5-05 (done, 0), P5-07 (done, 0) | none |
| D03 | majority | none | sonnet x3 / opus | P5-05 (done, 0), P5-07 (done, 0) | none |
| D01 | unanimous | none | sonnet x3 / opus | P5-01 (done, 0), P5-03 (done, 0), P5-04 (done, 0) | none |

The spec-security review of P5-07 names D03 and D04 as what it checked the code against; it raises no finding
on them.

## Panel statistics

Unanimous 1 · majority 1 · debate 0 · judge 2 · round-2 debates 0 · vote changes 0 (toward the final decision 0,
away 0) · ballots discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`) and the repository has no personas or scenarios.

## Quality checks

None configured (`checks.md`), so none were run.

## ADRs written

None. Decisions are in `docs/factory/phase-5/decisions/`.

## Deferred findings

Locations are as the reviewer gave them.

| Ticket | Finding | Location |
|---|---|---|
| P5-03 | spec-security/SS1 (nit, 0.9): a hand-made link, session or backup with the fret `-0` is accepted, and that string's select is then blank instead of showing `0` | `src/lib/store.svelte.ts:252` |
| P5-04 | correctness/C1 (minor, 0.55): a region dragged on another tab clips the chord that "Open in Chord tab" on Identify opens, and Identify gives no sign that a region is active | `src/App.svelte:462` |
| P5-07 | correctness/C1 (minor, 0.6): in "Find the interval", a click on a fret number under the neck, which is on no string, is scored as an answer on the lowest string (named as a known limit in TICKET-039) | `src/lib/Practice.svelte:171` |
| whole run | H2 (minor, 0.85): on narrow screens, Practice shows the quiz settings and tuning panel above the neck | `src/lib/Practice.svelte:286` |
| whole run | H3 (nit, 0.8): "Save tuning" on Practice replaces the open question, although the strings did not change; the score is kept | `src/lib/Practice.svelte:132` |

P5-01, P5-02, P5-05, P5-06 and P5-08 have no deferred findings.

Also noted, not findings: odd bass names such as E♭°7/D𝄫 come from the spelling rule of TICKET-030 (TICKET-036
Resolution). In a question about an open string the neck shows the string's name, and in an `8` both notes are
drawn as roots (TICKET-039 Resolution).

## Manual checks still open

Phase 5 has none: its "Done when" holds no `(manual)` item, and the two briefs list no manual checks.

Still open from earlier phases, left unticked in `docs/plan.md`:

- **(manual)** Phase 2: exported SVG and PNG look like the neck on screen, in light and dark theme.
- **(manual)** Phase 3: by ear, looping has no gap and the click sits with the chords.

## Statistics

- Tickets: 8 done, 0 parked. Fix rounds in tickets: 0. Whole-run fixes: 1 (H1: the six tabs made the page
  526 px wide on phone screens of 360 to 430 px; the tab bar now wraps).
- Disputed findings and judge verdicts on findings: none. Decisions: 1 unanimous, 1 majority, 2 judge.
- Forced continuations: 0 (stalled: 0). The reviews of P5-03 were interrupted once and resumed.
- Agent calls, from the hook state. The reviewer count is probably low: the run directory holds 25 reviewer
  verdict files (8 tickets x 3 lenses, plus the whole-run review; test-guard not counted) against 15 calls.

| Role and model | Calls counted |
|---|---|
| replanner (opus) | 1 |
| planner (opus) | 1 |
| solver (sonnet) | 8 |
| judge (opus) | 2 |
| ticket-writer (opus) | 1 |
| implementer (default) | 8 |
| tester (sonnet) | 8 |
| reviewer (opus) | 10 |
| reviewer (sonnet) | 5 |
| fixer (default) | 1 |
| scribe (sonnet) | 1 |
| **Total** | **46** |

Documentation step: `docs/plan.md` (the phase heading and four "Done when" boxes) and `docs/USER_GUIDE.md` (a
dragged region can clip what another tab opens). `CONTEXT.md`, `README.md` and the rest of the user guide were
updated by the tickets and match what was built. The change added no environment variables or configuration.
