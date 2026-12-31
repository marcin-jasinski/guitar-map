# Factory run report — Phase 2, Share, export and back up

- **Run:** phase-2 · started 2026-12-28T14:52:29+01:00 · report written 2026-12-28 about 15:40+01:00 (before the final integration gate and merge)
- **Outcome:** ready to merge into `develop` (not merged yet)
- **Branch:** `factory/phase-2` · base fa31c50 · last code commit 4711fce

All 7 tickets are done, none parked, and none needed a fix round. The briefs TICKET-034, TICKET-035 and
TICKET-045 are closed. The last gate recorded in the journal (P2-07) had 344 unit and 36 e2e tests
(236 and 17 before the run).

## Audit first

1. **Look at an exported image (open manual check).** Nobody has judged by eye that the SVG, opened on its
   own, looks like the neck on screen in light and dark theme; the PNG is drawn from it. One thing to
   expect: in dark theme a faded open-string note has a dark label on the dark panel and is nearly
   unreadable. That is how it looks on screen too, and it was not changed (P2-04).
2. **An imported tuning can be listed but not chosen (H1, deferred).** If an imported custom tuning has the
   name of a saved one but other strings, the import reports it as added, but choosing it in the picker
   selects the first one. `TuningPicker.svelte` finds a tuning by name. The lookup predates this phase;
   moving tunings between devices makes the case more likely. No data is lost. The user guide now says so.
3. **The link shown for copying by hand can be out of date (P2-02 correctness/C1, deferred).** Without a
   clipboard, the box keeps the old view's link after the view changes, so the wrong view can be shared.
4. **Two things were not checked outside this machine.** The production Vercel analytics script was not
   checked: only the public debug build was read, so "an opened link is not reported" is not proven for
   production (P2-03). `downloadBlob` revokes its URL after `setTimeout(…, 0)`, which is unproven in
   Safari; the browser tests cover only Chromium. It serves SVG, PNG and backup downloads (P2-04).
5. **The one split decision: D03 (2 to 1).** On the Progression tab the image title and the printed heading
   also name the current chord, which goes beyond the brief's "heading plus tuning".

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P2-01 | Encode a view as a URL hash and decode it back | done | e61728a | 0 | One deferred nit |
| P2-02 | Copy a link to the current view | done | ca9841e | 0 | Three deferred minors |
| P2-03 | Open shared links at startup and in a running tab, and close TICKET-034 | done | c93abc2 | 0 | Analytics checked on the debug build only |
| P2-04 | Export the neck as a standalone SVG and a 2x PNG | done | 83cbb53 | 0 | Manual check open |
| P2-05 | Print the neck on a clean landscape page, and close TICKET-035 | done | 9885988 | 0 | One deferred nit; PDF output also checked once by hand in Chromium |
| P2-06 | Parse backup files and merge them into the favorites | done | d9d5fa7 | 0 | Applies D01 and D02 |
| P2-07 | Export and import favorites from the panel, and close TICKET-045 | done | 4711fce | 0 | One deferred nit, fixed in this documentation step |

## Decisions

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D01 | Q01 same content and name | unanimous | local | "Same content" is the whole view without `id` and name; the existing name wins | A rename made on the other device is not brought over, and the favorite is counted as "already here" |
| D02 | Q02 second import of a clash | unanimous | local | A clashing `id` is skipped if the view was saved before the import, else added under a new `id` | Deleting the original, or passing backups back and forth, can leave two favorites with the same view |
| D03 | Q03 progression title | majority | local | The title and printed heading name the current chord before the parent scale; the screen is unchanged | Pragmatist (keep the literal heading, 0.6): no criterion asks to name the step; the title is longer |

Method counts: unanimous 2 · majority 1 · debate 0 · judge 0. Blockers: 0.

Questions answered from the briefs, without a panel: Q04 (the PNG is 2× the exported SVG, title band
included), Q05 (every non-empty hash is read as a link), Q06 (the swap sentences and warnings are the
progression notes that print), Q07 (a link opened in a running tab acts like a favorite load).

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D01 | unanimous | none | sonnet x3 / opus | P2-06 (done, 0), P2-07 (done, 0) | none |
| D02 | unanimous | none | sonnet x3 / opus | P2-06 (done, 0), P2-07 (done, 0) | none |
| D03 | majority | none | sonnet x3 / opus | P2-04 (done, 0), P2-05 (done, 0) | none |

## Panel statistics

Unanimous 2 · majority 1 · round-2 debates 0 · vote changes 0 (toward the final decision 0, away 0) ·
ballots discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`) and the repository has no personas or scenarios.

## Quality checks

None configured (`checks.md`). The release rehearsal was not run (`release.enabled: false`).

## ADRs written

None. Decisions are in `docs/factory/phase-2/decisions/`.

## Deferred findings

| Ticket | Finding | Location |
|---|---|---|
| whole run | H1 (minor, 0.75): an imported tuning with a saved tuning's name cannot be chosen | `src/lib/backup.ts:101`, `src/lib/TuningPicker.svelte:62` |
| whole run | H2 (nit, 0.6): two e2e files build share links and the standard tuning by hand instead of sharing a helper | `e2e/export.spec.ts:211`, `e2e/share.spec.ts` |
| P2-01 | correctness/C1 (nit, 0.85): the "longest link" test fixture is not the longest, as its pins have no muted strings | `src/lib/share.test.ts:20` |
| P2-02 | correctness/C1 (minor, 0.75): the fallback link box keeps the old view's link | `src/lib/Favorites.svelte:50` |
| P2-02 | correctness/C2 (minor, 0.5): a copy that settles late overwrites a newer action's message | `src/lib/Favorites.svelte:28` |
| P2-02 | standards/S1 (minor, 0.75): the new browser tests repeat each other | `e2e/share.spec.ts:91` |
| P2-05 | correctness/C1 (nit, 0.6): the printed Progression heading runs off the page when the tuning name is one very long word | `src/lib/Progression.svelte:388` |

P2-07 standards/S1 (`importReport` missing from the module map in `CONTEXT.md`) was fixed in this
documentation step, which also added `fitTitle` and `svgBlob` to the `export.ts` row.

Reviewer remarks not filed as findings:

- P2-03: the production Vercel analytics script was not checked.
- P2-04: `downloadBlob` revokes its URL after `setTimeout(…, 0)`, unproven in Safari.
- P2-07: `TuningPicker.svelte` finds a tuning by name (the same limit as H1).

## Manual checks still open

- **(manual)** "Done when" of Phase 2, left unticked in `docs/plan.md`: exported SVG and PNG look like the
  neck on screen, in light and dark theme. TICKET-035 asks the same of the SVG opened on its own.

TICKET-034 and TICKET-045 list no manual checks. The Phase 2 heading is ticked with this one item open.

Known limits, accepted during the run:

- A refresh within about 300 ms of opening a link can bring back the older session.
- Tuning names have no length limit, so an absurdly long one can make a link over 16 000 characters that
  will not open.
- A very large import may not survive a refresh if the browser's storage is full.
- The other tabs print their heading without the tuning name.

## Statistics

- Tickets: 7 done, 0 parked. Fix rounds in tickets: 0. Whole-run fixes: 0.
- Disputed findings and judge verdicts: none. Decisions: 2 unanimous, 1 majority.
- Forced continuations: 1 (stalled: 0).
- Agent calls, **approximate**: the run directory holds 22 reviewer verdict files (7 tickets × 3 lenses,
  plus the whole-run review; test-guard not counted) against 13 reviewer calls counted, so the hook state
  undercounts.

| Role and model | Calls counted |
|---|---|
| planner (opus) | 1 |
| solver (sonnet) | 7 |
| judge (opus) | 3 |
| ticket-writer (opus) | 1 |
| implementer (default) | 7 |
| tester (sonnet) | 7 |
| reviewer (opus) | 11 |
| reviewer (sonnet) | 2 |
| scribe (sonnet) | 1 |
| **Total** | **40** |
