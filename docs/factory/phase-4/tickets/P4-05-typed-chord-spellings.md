---
id: P4-05
title: Accept common spellings of typed chord symbols, and close TICKET-037
status: done
plan_tasks: [4.3]
decisions: []
spec: []
worker: implementer
depends_on: [P4-01, P4-02, P4-03, P4-04]
size: S
issue:
commit: f95fd68
fix_rounds: 0
---
## Goal
A player can type chord symbols the way they are usually written, such as `CM7`, `A-7`, `Bø` or `G7(b9)`. As the last ticket of the brief, this one also closes TICKET-037.

## Context
Brief: `wayfinder/tickets/037-more-chords.md` ("Typed symbols").
- `src/lib/progression.ts`: `parseChord(key, text)` splits a symbol into root and suffix, turns `#`/`b` into `♯`/`♭` with `norm()`, maps `dim7`, `dim` and `aug`, and then needs an exact match with
  the `suffix` of an entry in `CHORDS`. It returns `null` for anything else, and `src/lib/Progression.svelte` shows a warning.
- The 33 suffixes since P4-03: the empty one, `m`, `°`, `+`, `maj7`, `m7`, `7`, `m7♭5`, `°7`, `mMaj7`, `6`, `m6`, `6/9`, `sus2`, `sus4`, `7sus4`, `9sus4`, `add9`, `madd9`, `9`, `maj9`, `m9`, `11`, `m11`, `13`,
  `maj7♯5`, `7♯5`, `7♭5`, `7♭9`, `7♯9`, `maj7 (shell)`, `7 (shell)`, `m7 (shell)`.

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
No protocol decision.
- **Brief:** `parseChord()` also accepts `M7`/`Maj7`/`Δ` as maj7, `min`/`-` as minor, `min7`/`-7`, `ø`/`ø7` as m7♭5, `69` as 6/9, `7alt` as 7♯9, and parentheses around alterations (`7(b9)`, `m(maj7)`). Everything accepted today still works.
- **Scope, local choices:** `min`/`-` and `M`/`Maj`/`Δ` work as prefixes, so `-9` and `M9` parse too. Parentheses are removed only around alterations and `maj7`, so `maj7 (shell)` still parses.
- Rewrite the typed suffix to the shipped one in a small pure step before the lookup, and keep the exact match: a rewrite that gives no known suffix is still `null`. Case matters: `M7` is maj7, `m7` is minor.
- `Δ` alone and `Δ7` both mean maj7. A bare `CM` or `Cmaj` is not in the brief and stays unsupported.

## Acceptance criteria
- [x] AC1 (TICKET-037): each of these parses to the type named: `CM7`, `CMaj7`, `CΔ` → `maj7`; `Cmin`, `C-` → `minor`; `Cmin7`, `C-7` → `min7`; `Cø`, `Cø7` → `m7♭5`; `C69` → `6/9`; `C7alt` → `7♯9`;
      `C7(b9)`, `C7(♭9)` → `7♭9`; `C7(#9)` → `7♯9`; `Cm(maj7)` → `mMaj7`.
- [x] AC2: the prefixes combine with other suffixes: `C-9` and `Cmin9` → `m9`; `CM9` → `maj9`; `Cm7(b5)` → `m7♭5`; `C-(maj7)` → `mMaj7`.
- [x] AC3 (TICKET-037): everything accepted today still works: `Cdim7`, `Cdim`, `Caug`, ASCII accidentals, a lower-case root letter and the three `(shell)` symbols.
- [x] AC4: for all 33 types, the type's own symbol parses back to that type, on a natural and on a flat root.
- [x] AC5: symbols outside the vocabulary are still `null`: `Fm6/9`, `Cmaj13`, `G7♭9♯5`, `C7(b9`, `C(shell)`.
- [x] AC6: `docs/USER_GUIDE.md` lists the accepted spellings, briefly.
- [x] AC7 (brief, "Done when"): every criterion of TICKET-037 is met. `wayfinder/tickets/037-more-chords.md` has its proven boxes ticked, ends with `## Resolution` (what changed, decisions taken, the time for G13
      on an 8-string tuning, manual checks still open: none) and has `status: closed`. Task 4.3 is ticked in `docs/plan.md`.
- [x] AC8 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1–AC5: `src/lib/progression.test.ts`, as tables. The existing back-analysis tests stay unchanged; `Cmaj13` and `G7♭9♯5` may already be there from P4-03.
- AC6, AC7: read the diff. Measure G13 with a throwaway script or test that is not committed: the **uncached** search, on F♯1 B1 E2 A2 D3 G3 B3 E4, several runs, median.

## Files likely touched
- `src/lib/progression.ts`, `src/lib/progression.test.ts`
- `docs/USER_GUIDE.md`, `docs/plan.md` (only the box of task 4.3), `wayfinder/tickets/037-more-chords.md`; `CONTEXT.md` if a term changed

## Out of scope
- Typed slash chords, `Cmaj`, `C+7`, `Csus`, and new chord types.
- Changing the warning text or `SUPPORTED_SUFFIXES`, and `numeralOf`.
- A timing test in the suite: the time is recorded, not enforced.
- In `docs/plan.md`: the phase heading and the "Done when" boxes. Other briefs.

## Notes
For the Resolution, check against the code and the Notes of P4-01 to P4-04, and include:
- Shapes and favorites: the required-tone filter also applies to the old chord types, so an old chord favorite may open on another shape of the same chord. No migration; `Store.version` stays 1.
- Speed: the span rule of the brief alone skips nothing (a 5-fret window spans at most 4 frets, `MAX_SPAN` is 5); name the pruning that does the work, and the measured time. The prototype took about 155–185 ms unpruned.
- Labels: `9sus4` shows `9` because it has a 7th, though no 3rd; the existing `add9` changed from `2` to `9`.
- `V7♭5/V` is a secondary dominant: a diminished quality now needs the ♭3 as well.
- Existing tests changed on purpose, each named with its reason: the C/B♭ assertion in `view.test.ts` (P4-01), `C13` and `G7♯9` in `progression.test.ts` (P4-03), and any other the Notes name.

Implementation:
- Decided: `CmM7`, `CmΔ` and `C-maj7` stay `null`, because the ticket makes `M`/`Δ` prefixes of the suffix and names only `m(maj7)`.
- Decided: a new test covers the flat root of AC4, because the existing round-trip test already covers a natural one and stays unchanged.
- Measured, G13 on 8 strings, uncached, two series of 15 runs: medians 85.9 and 78.4 ms pruned, 143.6 and 140.1 ms unpruned (throwaway test, removed).
- No existing test changed. `CONTEXT.md` unchanged: no term or module changed.

AC → test (tester, round 1):
- AC1: `progression.test.ts` "the common spelling %s is read as %s"; "%s is read with its own root" (added: the Goal's `A-7`, `Bø`, `G7(b9)`, roots other than C).
- AC2: same "common spelling" table (`C-9`, `Cmin9`, `CM9`, `Cm7(b5)`, `C-(maj7)`).
- AC3: `progression.test.ts` "%s is still read as %s"; "back-analysis round-trips through the symbol".
- AC4: `progression.test.ts` "every chord type round-trips through its symbol" (natural) and "... on a flat root too".
- AC5: `progression.test.ts` "%s stays outside the vocabulary"; "an unsupported suffix parses to null".
- AC6: read `docs/USER_GUIDE.md` (Progression bullet).
- AC7: TICKET-037 boxes checked against `theory.test.ts` (spelling, labels), `view.test.ts` ("required chord tones", "pruning and remembering"), `progression.test.ts` (guide voices for 33); Resolution, `closed` and plan 4.3 read in the diff.
- AC8: gate run: check ok, 531 unit tests, 52 browser tests.

### Deferred findings
- spec-security/S1 minor 0.95 wayfinder/tickets/037-more-chords.md:139: The Resolution understates which old chord favorites shift; it names only `maj7 shell` and slash chords over a foreign bass, but ordinary inversions (a chord tone in the bass) of 6, 7th and add9 chords shift too.

- Orchestrator: deferred finding S1 (spec-security) was applied, wording only, in the TICKET-037 Resolution. The answer in Q04 has the same understatement.
