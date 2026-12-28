# Factory run report — Phase 1, Bug fixes

- **Run:** phase-1 · started 2026-12-28T13:53:49+01:00 · report written 2026-12-28T14:36+01:00 (before the final integration gate and merge)
- **Outcome:** ready to merge into `develop` (not merged yet)
- **Branch:** `factory/phase-1` · base 10cf342 · last code commit 0de8c5a

All 5 tickets are done, none parked. The whole-run review led to one fix (H1). The last gate, after that
fix, passed with 236 unit and 17 e2e tests (115 and 8 before the run).

## Audit first

1. **Old chord favorites can open on another shape (question Q06).** A chord favorite stores the index of
   its shape, and new shapes are added in neck order. An old favorite of a 7th or shell chord still loads,
   but can show another shape of the same chord: G7's third shape was `x-x-5-7-6-7` and is now
   `3-5-3-4-3-3`.
2. **A misleading hint is now much more common (H2, deferred).** `src/App.svelte` says "Nothing complete
   fits here — omits …" for a one-mute shape even when a complete shape in the same frets is listed. The
   reviewer counted 18724 of 68402 shapes with this false hint (5737 of 37680 before), almost all over a
   slash bass. Suggested wording: "This shape omits G."
3. **The H1 fix is only partly covered.** Shortening a playing progression could leave a session that a
   refresh rejected. It is fixed, with one e2e test. The remove-a-chord variant has no test of its own, and
   the test's run without the fix failed at the highlighted-chord check, before it reached the reload.
4. **Three panel decisions, all unanimous** (D01–D03). No question went to a `judge` ruling and no ADR was
   written. D02 and D03 change which shapes are offered, so try a few on the neck (for example C/D and
   G `dom7 shell`).
5. **Housekeeping.** The hooks left `.claude/factory-run.hooks.json.*.tmp` files (three untracked), which
   `.gitignore` does not cover.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P1-01 | Number picker strings from the high string and load favorites without a stale selection | done | fc25610 | 0 | Two `TuningPicker.test.ts` tests changed (§1) |
| P1-02 | Validate untrusted view snapshots with parseSnapshot | done | b65ec6f | 0 | One deferred nit |
| P1-03 | Restore the last active view after a refresh | done | 02b974b | 0 | One e2e test changed so it still proves the favorite load |
| P1-04 | Find partial-barre and one-interior-mute voicings | done | d255688 | 0 | The adjacency test is narrowed to triads |
| P1-05 | Ignore and report pinned voicings that no longer fit, and close TICKET-032 | done | ee184bc | 0 | One pin in an existing test replaced (Q04); new test file `ProgressionTab.test.ts` |
| whole run | Review fix H1 | done | 0de8c5a | — | See "Audit first" 3 |

## Decisions

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D01 | Q01 known chord roots | unanimous | local | A chord-slot root may be any name `spell()` can produce; other roots and tuning notes must be in `ROOTS` | The Chord tab's root menu shows no selection for such names (existing behaviour; confirmed by reading, not in a browser) |
| D02 | Q02 barre over an interior mute | unanimous | local | A muted inner string blocks the lowest-fret barre as an open string does | A barre that damps the string under it is a real technique and is counted as separate fingers; ranking differs for 43 root/type combinations |
| D03 | Q03 foreign bass in the one-mute search | unanimous | local | A foreign bass counts as a pitch class | More steps in the stepper, some shapes awkward; C/D goes from 8 to 19 shapes |

Method counts: unanimous 3 · majority 0 · debate 0 · judge 0. Blockers: 0.

Questions answered from the brief, without a panel: Q04 (the old pin test was not a G7, so the test
changed), Q05 (`parseSnapshot` checks a pin's form, not its fit), Q06 (shapes keep neck order), Q07 (the
partial-barre rule applies to both "no barre" exits).

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D01 | unanimous | none | sonnet x3 / opus | P1-02 (done, 0) | none |
| D02 | unanimous | none | sonnet x3 / opus | P1-04 (done, 0) | none |
| D03 | unanimous | none | sonnet x3 / opus | P1-04 (done, 0) | none |

## Panel statistics

Unanimous 3 · round-2 debates 0 · vote changes 0 (toward the final decision 0, away 0) · ballots
discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0.

## Acceptance

Not run: simulation is off (`simulation.enabled: false`) and the repository has no personas or scenarios.

## Quality checks

None configured (`checks.md`). The release rehearsal was not run (`release.enabled: false`).

## ADRs written

None. Decisions are in `docs/factory/phase-1/decisions/`.

## Deferred findings

| Ticket | Finding | Location |
|---|---|---|
| whole run | H2 (minor, 0.7): the "Nothing complete fits here" hint is false for many one-mute shapes | `src/App.svelte:490` |
| P1-02 | standards/S1 (nit, 0.7): the working-tree copy of the edited test file had LF line endings; committed content is unaffected | `src/lib/progression.test.ts:1` |

H3 (minor), the out-of-date `store.svelte.ts` row in `README.md`, was fixed in this documentation step.

## Manual checks still open

None. TICKET-032 lists no manual checks and the plan's "Done when" has no `(manual)` item.

Known limits, accepted during the run:

- A change made less than about 300 ms before a refresh may be lost.
- Two browser tabs share one session; the last write wins.
- The voicing search is slower: in the planner's prototype, solving 32 dom7 chords went from 121 to 172 ms
  on 6 strings and from 428 to 704 ms on 8 (one run each, Node).

## Statistics

- Tickets: 5 done, 0 parked. Fix rounds in tickets: 0. Whole-run fixes: 1.
- Disputed findings and judge verdicts: none. Decisions: 3 unanimous.
- Forced continuations: 1.
- Agent calls, **approximate**: the hook state lost counts to parallel writes, so the real numbers are
  higher than these. The run directory holds 16 reviewer verdict files (not counting test-guard) against 11
  reviewer calls counted, so the gap may be more than a few.

| Role and model | Calls counted |
|---|---|
| planner (opus) | 1 |
| solver (sonnet) | 9 |
| judge (opus) | 3 |
| ticket-writer (opus) | 1 |
| implementer (default) | 5 |
| tester (sonnet) | 5 |
| reviewer (opus) | 7 |
| reviewer (sonnet) | 4 |
| fixer (default) | 1 |
| scribe (sonnet) | 1 |
| **Total** | **37** |
