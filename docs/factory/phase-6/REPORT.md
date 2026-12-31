# Factory run report — Phase 6, Every player and instrument

- **Run:** phase-6 · started 2026-12-28T23:40:59+01:00 · paused by the user 2026-12-28T23:49:44 (while Q04 was being judged), resumed 2026-12-31T12:32:33 · report written 2026-12-31T14:13+01:00
- **Outcome:** all 11 tickets done, none parked; integration gate green; merged into local `develop`, not pushed
- **Integration gate:** PASS (type check 0 errors, 1147 unit, 76 browser tests)
- **Branch:** `factory/phase-6` · base 44cdd39 · last code commit 54e9502

The neck can be mirrored for left-handed players, a capo (1 to 11) works on every tab with shape names, and there
are four bass tunings that play with recorded bass samples. TICKET-040, TICKET-041 and TICKET-043 are closed with a
Resolution. One ticket (P6-08) needed one fix round. The whole-run review found one major defect (H1, a dragged region
survived a change to a tuning with fewer strings, leaving an empty neck), fixed with a regression check. The unit and
browser tests went from 890 and 65 before the run to 1147 and 76 (gate of the whole-run fix).

## Audit first

1. **Listen to the bass.** Nobody has heard the six samples or bass playback. Listen to one note from each file and to
   a slow 4 s chord high on the top strings of the 6-string bass. If they sound wrong, option B of D04 (encode again
   from WAV) is the way back.
2. **Check the bass licence at the source.** tonejs-instruments states CC-BY 3.0; Karoryfer states CC0 for its free
   libraries. That the set is Karoryfer's Pastabass is an inference (note in P6-10), so `LICENSE.md` credits Karoryfer
   Samples without naming a library.
3. **D04, the only decision that went to round 2.** It ended unanimous (E2), but the judge added the skeptic's
   amendment with its own correction (G3 keeps 393 frames), which the pragmatist and the architect never saw.
4. **Look at the left-handed neck and the capo by eye**, including SVG and PNG export and Print. The briefs list no
   manual check for them; this is a recommendation.
5. **H2, not fixed:** with a capo or a bass, the Octaves readout can name a top note that the drawn path does not reach
   (`src/App.svelte:150`). The user guide now says so.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P6-01 | Draw the neck mirrored for left-handed players | done | 1be420b | 0 | No findings |
| P6-02 | Add the "Left-handed neck" setting, stepping in screen direction, close TICKET-040 | done | 700692f | 0 | Two existing tests changed on purpose |
| P6-03 | Put the capo on the tuning and limit every search to the last fret | done | 7a58e73 | 0 | No findings |
| P6-04 | Read, save and name views that have a capo | done | 1eb48f6 | 0 | No findings |
| P6-05 | Draw the neck with a capo | done | ba81077 | 0 | One minor, covered in the same round (see Deferred findings) |
| P6-06 | Fit the Identify frets and the Practice ranges to the last fret | done | 7531279 | 0 | Applies D02; no findings |
| P6-07 | Add the "Capo" select on every tab | done | 181e4be | 0 | Applies D02; no findings |
| P6-08 | Show the shape name with a capo, close TICKET-041 | done | 17cea51 | 1 | Applies D01; a P6-07 browser assertion changed |
| P6-09 | Add bass tunings, a grouped picker and instrumentFor | done | 52695ac | 0 | Three existing test loops narrowed to the guitar presets |
| P6-10 | Check the licence of the bass samples and add them in under 1 MB | done | b2d3757 | 0 | Applies D04; licensed path |
| P6-11 | Play bass tunings with the bass samples, close TICKET-043 | done | e39a3b0 | 0 | Applies D03, D04; no findings |

The whole-run fix is commit 54e9502.

The P6-08 fix round: a browser assertion written in P6-07 (`e2e/capo.spec.ts`) expected the heading without the shape
name, which contradicts D01. It was changed with authorisation recorded in the ticket. Other changes to existing tests
are named in the ticket Notes (P6-02, P6-09). P6-09 narrowed three definitions in `src/lib/view.test.ts` to the guitar
presets, because a 4- or 5-string bass neck has no room for every three-octave path and cannot sound all of a 6/9 chord.

## Decisions

No decision was decided by the judge alone.

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D01 | Q01 shape name in the heading | unanimous | local | The heading adds the full shape symbol (root alone for scales) and the capo | "Shapes" is loose for an overlay, which draws notes and not fingerings |
| D02 | Q02 Identify frets above the last fret | unanimous | local | Mute only those strings, for good | The loss is permanent and can happen while Identify is not on screen |
| D03 | Q03 instrument change during a run | unanimous | local | The next lap takes the new instrument; notes are dropped until its samples are ready | Part of a loop can be silent after the first switch |
| D04 | Q04 fitting the bass samples in 1 MB | unanimous (round 2) | local | Six notes cut on MP3 frames and faded through `global_gain`, G3 kept long | Nobody has listened; on a custom bass with a string above C3 the highest notes stop before 4 s |

Method counts: unanimous 4 · majority 0 · debate 0 · judge 0. Blockers: 0.

Questions answered by the briefs, without a panel: Q05 (ship the samples only if the licence allows, checked again when
taken), Q06 (the longest Practice range is the whole shortened neck), Q07 (windows and Identify frets are checked against
`lastFret`, pins keep their form check), Q08 (no shape name on Identify or Practice).

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D01 | unanimous | none | sonnet x3 / opus | P6-08 (done, 1) | P6-08 r1: correctness C1 (the assertion at `e2e/capo.spec.ts:127` contradicts D01), spec-security S1 (the same), standards S1 (glossary wrong about overlay basses) |
| D02 | unanimous | none | sonnet x3 / opus | P6-06 (done, 0), P6-07 (done, 0) | none |
| D03 | unanimous | none | sonnet x3 / opus | P6-11 (done, 0) | none |
| D04 | unanimous | pragmatist E1 to E2, architect B to E2 | sonnet x3 / opus | P6-10 (done, 0), P6-11 (done, 0) | none |

## Panel statistics

Unanimous 4 · majority 0 · debate 0 · judge 0 · round-2 debates 1 (D04) · vote changes 2 (toward the final decision 2,
away 0) · ballots discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`).

## Quality checks

None configured, so none were run.

## ADRs written

None. Decisions are in `docs/factory/phase-6/decisions/`.

## Deferred findings

| Ticket | Finding | Location |
|---|---|---|
| whole run | H2 (minor, 0.75): with a capo or a bass, the Octaves view names a top note and a number of octaves that the drawn path does not reach | `src/App.svelte:150` |

Two findings were recorded as deferred in tickets and are not open:

- P6-05 correctness/C1 (minor, 0.6, pointer mapping with a capo untested): covered by the browser test the tester added
  in the same round (`e2e/app.spec.ts`, "with capo 5 a drag to the far end of the neck stops at fret 19 ...").
- P6-08 standards/S1 (minor, 0.85, `CONTEXT.md` "Shape name" entry wrong for overlays): corrected in this documentation
  step, against D01 and `describeShape` in `src/lib/store.svelte.ts`.

## Known limits

- If an instrument's samples fail to load, they are not requested again until a refresh; that instrument stays silent.
- On 4 or 5 bass strings three octaves do not fit above every root, and four strings cannot sound all of a 6/9 chord.

## Manual checks still open

- **(manual)** Phase 6: the licence of the bass samples is confirmed at its source (left unticked in `docs/plan.md`).
  The agents read it again on 2026-12-31 (P6-10 Notes); a human confirms it.
- **(manual)** Listen to the six bass samples and to bass playback (D04, P6-11).
- Recommended, not listed by a brief: left-handed neck and capo by eye, including export and print.

Still open from earlier phases, left unticked in `docs/plan.md`:

- **(manual)** Phase 2: exported SVG and PNG look like the neck on screen, in light and dark theme.
- **(manual)** Phase 3: by ear, looping has no gap and the click sits with the chords.

Older than this phase and not changed: `public/samples/guitar-acoustic/LICENSE.md` credits VCSL, while the source's
`sample-source-info.txt` says "guitar ac - Iowa".

## Statistics

- Tickets: 11 done, 0 parked. Fix rounds in tickets: 1 (P6-08). Whole-run fixes: 1 (H1).
- Disputed findings and judge verdicts on findings: none. Decisions: 4 unanimous, 0 majority, 0 judge.
- Forced continuations: 0 (stalled: 0). This is project unit 5 of 5 (`max_units`).
- Agent calls, from the hook state. The counter is probably low for some roles: the run directory holds 15 ballots
  against 12 solver calls, and 36 reviewer verdict files (test-guard not counted) against 33 reviewer calls. The six
  judge calls include the one stopped by the pause.

| Role and model | Calls counted |
|---|---|
| replanner (opus) | 1 |
| planner (opus) | 1 |
| solver (sonnet) | 12 |
| judge (opus) | 6 |
| ticket-writer (opus) | 1 |
| implementer (default) | 11 |
| tester (sonnet) | 12 |
| reviewer (opus) | 24 |
| reviewer (sonnet) | 9 |
| fixer (default) | 2 |
| scribe (sonnet) | 1 |
| **Total** | **80** |

Documentation step: `docs/plan.md` (the phase heading and four "Done when" boxes), `CONTEXT.md` (the "Shape name" entry)
and `docs/USER_GUIDE.md` (the Octaves path can stop early with a capo and its note range still names the full span;
what happens when samples fail to download). `README.md` and the rest were updated by the tickets. The change added no
environment variables or configuration; the only new stored setting, "Left-handed neck", is described in the user guide
and `CONTEXT.md`.
