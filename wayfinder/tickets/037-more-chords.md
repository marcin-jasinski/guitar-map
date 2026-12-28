---
id: TICKET-037
title: Extended and altered chords
label: wayfinder:task
status: open
assignee: null
blocked_by: [TICKET-032]
map: null
---

Add 17 chord types. **Adding the formulas alone is not enough:** tried against the engine as it was
before TICKET-032, C9 came out as `x-3-5-3-3-3`, which has no 3rd. The search must know which tones
may be dropped.

## What to build

**Data.** Add to `CHORDS`, with a new `optional` field listing the intervals a voicing may omit:

| Key | Intervals | Letter steps | Suffix | Optional |
|---|---|---|---|---|
| `m6` | 0 3 7 9 | 0 2 4 5 | `m6` | – |
| `6/9` | 0 2 4 7 9 | 0 1 2 4 5 | `6/9` | – |
| `madd9` | 0 2 3 7 | 0 1 2 4 | `madd9` | – |
| `mMaj7` | 0 3 7 11 | 0 2 4 6 | `mMaj7` | 7 |
| `maj7♯5` | 0 4 8 11 | 0 2 4 6 | `maj7♯5` | – |
| `7♯5` | 0 4 8 10 | 0 2 4 6 | `7♯5` | – |
| `7♭5` | 0 4 6 10 | 0 2 4 6 | `7♭5` | – |
| `7sus4` | 0 5 7 10 | 0 3 4 6 | `7sus4` | 7 |
| `9sus4` | 0 2 5 7 10 | 0 1 3 4 6 | `9sus4` | 7 |
| `9` | 0 2 4 7 10 | 0 1 2 4 6 | `9` | 7 |
| `maj9` | 0 2 4 7 11 | 0 1 2 4 6 | `maj9` | 7 |
| `m9` | 0 2 3 7 10 | 0 1 2 4 6 | `m9` | 7 |
| `7♭9` | 0 1 4 7 10 | 0 1 2 4 6 | `7♭9` | 7 |
| `7♯9` | 0 3 4 7 10 | 0 1 2 4 6 | `7♯9` | 7 |
| `11` | 0 2 4 5 7 10 | 0 1 2 3 4 6 | `11` | 2 4 7 |
| `m11` | 0 2 3 5 7 10 | 0 1 2 3 4 6 | `m11` | 2 7 |
| `13` | 0 2 4 7 9 10 | 0 1 2 4 5 6 | `13` | 2 7 |

Existing types: `maj7`, `min7` and `dom7` get `optional: [7]`; all others get none.
Never rename existing keys, because favorites store them.

**Voicing search.** `chordVoicings()` first considers only shapes that sound every non-optional
tone (this is a filter, not a score). If that yields nothing on the whole neck, it repeats without
the filter, as today, and the "omits" hint tells the truth. A slash bass is always required.
The completeness bonus still goes only to shapes with every tone. Pass the required pitch classes
in from the callers; `chordCandidates()` in `progression.ts` needs them too.

**Speed.** The search is brute force; a prototype took about 170 ms for G13 on 8 strings, and
`solveChain()` calls it for every chord on every edit. Skip branches whose fretted span already
exceeds `MAX_SPAN`, and memoise `chordVoicings()` by tuning pitches, pitch classes, required tones,
root and bass, with a cap of 200 entries. Callers must not mutate results.

**Labels.** In a chord with a 3rd, letter step 1 reads `9` and step 3 reads `11`; in a chord with a
7th, step 5 reads `13`. Accidentals carry over (`♭9`, `♯9`). `9sus4` shows `9` and `4`; `6`, `m6` and
`6/9` keep `6`. Scale labels do not change. Roles and colours follow the letter step as today.

**Pickers.** All three chord-type selects (Chord, Arpeggio, Progression editor) use `<optgroup>`:
Triads, Sevenths, Sixth / sus / add, Extended, Altered, Shell. Store the group on the entry and
derive the lists from it.

**Typed symbols.** `parseChord()` also accepts `M7`/`Maj7`/`Δ`, `min`/`-` as minor,
`min7`/`-7`, `ø`/`ø7`, `69`, `7alt` as `7♯9`, and parentheses around alterations
(`7(b9)`, `m(maj7)`). Everything accepted today still works.

## Out of scope

Rootless voicings, maj13/m13, combined alterations such as `7♭9♯5`.

## Acceptance criteria

- [ ] Spelling tests: C7♯9 = C D♯ E G B♭; C7♭9 = C D♭ E G B♭; E♭7♭5 has B𝄫; C13 has A
- [ ] In standard tuning C9 offers `x-3-2-3-3-3`, G13 offers `3-x-3-4-5-x`, C6/9 offers
      `x-3-2-2-3-3`
- [ ] For every new type, on roots C, E♭ and F♯, in every preset tuning: at least one shape, and
      none omits a non-optional tone
- [ ] Pruned and memoised results equal those of the plain search on a sample of chords
- [ ] Label tests: `add9` shows 9, `13` shows 9 and 13, `6` shows 6, `7♯9` shows ♯9
- [ ] Guide voices resolve for all types, and the "all 16 qualities" test covers all 33
- [ ] The time for G13 on an 8-string tuning is recorded in the Resolution

## Working rules (unattended run)

- The decisions above are settled by the project owner: treat them as already answered, do not
  reopen them. A local choice the ticket leaves open: take the smallest option and note it. A
  load-bearing one: use the factory's decision protocol, not a guess.
- Stay inside this ticket's scope. No new runtime dependency, no backend, UI copy in English.
- Old data must keep loading: `Store.version` stays `1`, new stored fields are optional.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and
  name each one in the notes; an unexplained test change counts as weakening.
- Put logic in pure functions with Vitest tests beside the module (`src/lib/*.test.ts`);
  components' markup through `svelte/server` `render`. What needs a real browser gets a Playwright
  test under `e2e/`, using `e2e/fixtures.ts`.
- "Manual checks", where present, are for a human. Implement the behaviour, but do not tick them and
  do not fail or park the work because they have no automated test.

## Done when

- [ ] Every acceptance criterion above is met and proven by a test or a command
- [ ] `npm run check`, `npm test` and `npm run test:e2e` (which builds the app) all pass
- [ ] `docs/USER_GUIDE.md` describes any user-visible change; `CONTEXT.md` is updated if a module,
      type or domain term changed
- [ ] The last change that completes this brief appends `## Resolution` here (what changed,
      decisions taken, manual checks still open) and sets `status: closed`
