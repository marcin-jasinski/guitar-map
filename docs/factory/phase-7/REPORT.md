# Factory run report — Phase 7, Offline

- **Run:** phase-7 · started 2026-12-31T15:07:43+01:00 · report written 2026-12-31T15:39+01:00
- **Outcome:** all 3 tickets done, none parked. The integration gate and the merge into `develop` come after this report; the orchestrator records their result. Nothing is pushed (`git.push: false`), and there is no release.
- **Branch:** `factory/phase-7` · base ccc9d8f · last code commit 0eaf67f

After one online visit the app loads and plays with no network, and it can be installed. A service worker, built with no
new dependency, stores every file of the build. TICKET-044 is closed with a Resolution, and Phase 7 is ticked in
`docs/plan.md`. No ticket needed a fix round. The last ticket gate passed: `svelte-check`, `tsc`, 1162 unit and 84
browser tests (before the run: 1147 and 76). Gates were run as parallel parts: the same checks as `commands.gate`,
started together.

## Audit first

1. **Install the app on a phone and look at the icon.** This is the one manual check, and no one has done it.
2. **H1, not fixed (minor):** in the first tab opened after a deployment that changed the `tone` chunk, going offline
   before the first sound leaves that tab silent until a reload (`pwa/sw.js:48`). Found by reading the code, not
   reproduced. It is now listed under "Known limits" of TICKET-044.
3. **D02, the 3 s limit.** A link slower than 3 s opens the stored version, which can be the previous one. A fresh page
   with slow assets and a captive portal that answers 200 are not handled.
4. **D01, `clients.claim()`.** The brief rules out `skipWaiting` and says nothing about a claim; the panel added it so
   that the tab of the first visit also plays offline.

No question was decided by the judge alone, no ADR was written and no ticket was parked.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|
| P7-01 | Add the web app manifest and icons | done | 39efd38 | 0 | No findings |
| P7-02 | Precache the app with a service worker, so it loads and plays offline | done | 0518a08 | 0 | Applies D01; no accepted findings |
| P7-03 | Open the saved copy on a weak network, document offline use, and close TICKET-044 | done | 0eaf67f | 0 | Applies D01, D02; one nit deferred |

## Decisions

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|
| D01 | Q01 first visit without a reload | unanimous | local | Delete old caches and call `clients.claim()` on every `activate`; no `skipWaiting`, no reload | No dissent. A hard-reloaded page older than a new worker can be claimed by it; going offline before the install finishes still fails |
| D02 | Q02 slow network on navigation | unanimous | local | Use the stored `index.html` when the fetch fails, takes over 3 s or answers 500 or higher | No dissent on the choice. A link slower than 3 s opens the previous version |

Method counts: unanimous 2 · majority 0 · debate 0 · judge 0. Blockers: 0.

Q03 (how updates arrive) and Q04 (which requests are handled) were answered by TICKET-044 and needed no panel.

## Decision outcomes

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|
| D01 | unanimous (A/A/A) | none | sonnet ×3 / opus | P7-02 (done, 0), P7-03 (done, 0) | holistic H1: the first tab after a deployment can stay silent offline (cited with D02) |
| D02 | unanimous (C/C/C) | none | sonnet ×3 / opus | P7-03 (done, 0) | holistic H1 (same finding) |

## Panel statistics

Decisions per method: unanimous 2 · round-2 debates 0 · vote changes 0 (toward the final decision 0, away 0) · ballots
discounted for false evidence 0 · disputed findings: valid 0, invalid 0, defer 0 (there are no rulings).

## Acceptance

Not run: simulation is off for this repository.

## Quality checks

None configured (`quality_checks: []`), so none were run.

## ADRs written

None. D01 and D02 are recorded in `decisions/` and in the Resolution of TICKET-044.

## Deferred findings

- **Whole run, H1** (minor, confidence 0.5, `pwa/sw.js:48`): the silent first tab described above. Possible fix: in
  `cacheFirst`, search all caches before going to the network (`reviews/holistic.md`).
- **P7-03, spec-security S1** (nit, `pwa/sw.test.ts:183`): the tester added a test for the 404 and the redirect, which the
  ticket's test plan ruled out. The test is correct, but a "Decided" note in the ticket still says there is none.

## Manual checks still open

- Install the app on a phone and look at the icon.

The "Done when" boxes of Phase 7 have no `(manual)` item. All four are ticked: the done tickets and their tests prove them.

## Statistics

- Tickets: 3 done, 0 parked. Fix rounds: 0. Disputed findings: 0. Decisions: 2, both unanimous.
- Agent calls (from the hook state, this report's author included): 23

| Role | Model | Calls |
|---|---|---|
| planner | opus | 1 |
| solver | sonnet | 5 |
| judge | opus | 2 |
| ticket-writer | opus | 1 |
| implementer | default (inherit) | 3 |
| tester | sonnet | 3 |
| reviewer | opus | 6 |
| reviewer | sonnet | 1 |
| scribe | sonnet | 1 |

- Forced continuations: 2 (stalled: 0).
