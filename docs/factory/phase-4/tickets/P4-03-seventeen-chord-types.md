---
id: P4-03
title: Add the 17 extended and altered chord types with tension labels
status: done
plan_tasks: [4.2]
decisions: []
spec: []
worker: implementer
depends_on: [P4-01, P4-02]
size: M
issue:
commit: 501351b
fix_rounds: 0
---
## Goal
All 33 chord types can be chosen, spelled and drawn as musically valid shapes. Tensions read `9`, `11` and `13`, with their accidentals, instead of `2`, `4` and `6`.

## Context
Brief: `wayfinder/tickets/037-more-chords.md` ("Data", "Labels").
- `src/lib/theory.ts`: `CHORDS` has 16 entries. After P4-01 an entry may have `optional`, the intervals a voicing may leave out. `note()` builds an interval label from the letter step alone, for scales and chords alike.
  `chordNotes(root, type)` and `scaleNotes(root, scale)` both go through `notesOf()`. `bassOptions()` reuses the chord's own notes.
- A note's `interval` is the label in *intervals* mode, the spoken role in the dot's ARIA label, and the text of the bass-note menu.
- `src/lib/view.ts`: `chordVoicings()` filters by required tones (P4-01), prunes and memoises (P4-02).
- `src/lib/progression.ts`: `isDiminished` tests only for interval 6, so `V7♭5/V` would be called a "secondary leading-tone chord".
- The chord-type selects in `src/App.svelte` and `src/lib/Progression.svelte` list `Object.keys(CHORDS)`, so the new types appear there at once. P4-04 groups them.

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

**Brief, data.** Add to `CHORDS`:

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

**Brief and Q06, labels.** They depend on which letter steps the chord has. "With a 3rd" means letter step 2; "with a 7th" means letter step 6.
- Step 1 reads `9` if the chord has a 3rd or a 7th. Step 3 reads `11` if it has a 3rd. Step 5 reads `13` if it has a 7th. Accidentals carry over: `♭9`, `♯9`.
- So `9sus4` shows `9` and `4`; `sus2` keeps `2`; `sus4` and `7sus4` keep `4`; `6`, `m6` and `6/9` keep `6`. The existing `add9` now shows `9`.
- The rule belongs in `chordNotes`, not in `note()`: scale labels must not change. Roles and colours follow the letter step as today.
- In the bass menu a C9's own D reads `9`, but a D under a plain C, which is foreign to it, still reads `2`.

**Scope, local:** `isDiminished` needs the ♭3 as well as the ♭5. Leave `minorish` alone: it looks at letter step 2, so `7♯9` stays major.

JavaScript lists integer-like keys first, so `Object.keys(CHORDS)` starts with `6, 9, 11, 13`. Never rename keys to avoid that.

## Acceptance criteria
- [x] AC1 (TICKET-037): `CHORDS` has 33 entries, the new ones exactly as in the table. C7♯9 = C D♯ E G B♭; C7♭9 = C D♭ E G B♭; E♭7♭5 has B𝄫; C13 has A.
- [x] AC2 (TICKET-037): `add9` shows 9, `13` shows 9 and 13, `6` shows 6, `7♯9` shows ♯9. Also `7♭9` shows ♭9, `11` and `m11` show 9 and 11, `9sus4` shows 9 and 4, `6/9` shows 9 and 6, `sus2` shows 2.
- [x] AC3 (TICKET-037): scale labels are unchanged. A foreign bass keeps its plain label, and a chord's own tension in the bass reads as on the neck.
- [x] AC4 (TICKET-037): in standard tuning C9 offers `x-3-2-3-3-3`, G13 offers `3-x-3-4-5-x`, C6/9 offers `x-3-2-2-3-3` (low string first, `x` = not played).
- [x] AC5 (TICKET-037): for every new type, on roots C, E♭ and F♯, in every preset tuning, there is at least one shape and none omits a non-optional tone.
- [x] AC6 (TICKET-037): guide voices resolve for all 33 types.
- [x] AC7: `V7♭5/V` is labelled "secondary dominant of V"; secondary chords of type `dim`, `dim7` and `m7♭5` keep "secondary leading-tone chord".
- [x] AC8: `docs/USER_GUIDE.md` says which kinds of chords there are and how tensions are labelled. `CONTEXT.md` has the tension-label rule. The comments in `progression.ts` that say "16" say 33.
- [x] AC9: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC1, AC2, AC3: `src/lib/theory.test.ts` (`chordNotes`, `bassOptions`, `scaleNotes`).
- AC4, AC5: `src/lib/view.test.ts`. Split AC5 with `test.each`, for example per tuning, so that each test stays well below Vitest's 5 s limit.
- AC6, AC7: `src/lib/progression.test.ts`; AC7 through `inferParent(…).labels`.
- AC8: read the diff.

**Existing tests to change** (the test guard flags lost assertions, so repeat this in Notes):
- `src/lib/progression.test.ts`, "an unsupported suffix parses to null (the caller warns, stores nothing)": `C13` and `G7♯9` are valid chords from this ticket on. Keep `Fm6/9`, and replace those
  two with symbols that stay unsupported, such as `Cmaj13` and `G7♭9♯5`.
- `src/lib/progression.test.ts`, "guide voices resolve for all 16 qualities by the priority rule": the title says 33. Its loop already covers every type; no assertion is lost.
- `src/lib/view.test.ts`, "every string under a barre is played" loops over all types and took 2.7 s of the 5 s limit with 33 types before pruning. If it is still slow, split it with `test.each` without dropping a case.

## Files likely touched
- `src/lib/theory.ts`, `src/lib/progression.ts`
- `src/lib/theory.test.ts`, `src/lib/view.test.ts`, `src/lib/progression.test.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`

## Out of scope
- Rootless voicings, maj13 and m13, combined alterations such as `7♭9♯5`.
- `<optgroup>` in the selects (P4-04), new spellings of typed symbols (P4-05).
- Changing `numeralOf`, `minorish` or the guide-voice priorities.
- Ticking task 4.2 in `docs/plan.md`: P4-04 does that.

## Notes

- From the P4-01 review: in `src/lib/progression.test.ts` the comment "Pins that stop fitting (TICKET-032 §5)" now sits above the test "every candidate voicing sounds all required tones". Move it back above the code it describes while editing that file. (Done.)

Existing tests changed:
- `progression.test.ts`, "an unsupported suffix parses to null": `C13` and `G7♯9` are valid now, replaced by `Cmaj13` and `G7♭9♯5`; `Fm6/9` kept.
- `progression.test.ts`, "guide voices resolve for all 33 qualities by the priority rule": title, plus an assertion that there are 33 types.
- `view.test.ts`, "every string under a barre is played" (3.0 s) and "every type on every root has a shape, and none omits a required tone" (2.7 s, not named above): split by type with `test.each`, because both came near the 5 s limit. Every type and root is still checked, with the same assertions; the second is now titled "%s has a shape on every root, and none omits a required tone".
- `view.test.ts`, the `boards` helper: without a bass it uses `voicingsOf`, which runs each search once for all tests.

- Decided: new `CHORDS` entries go after the shells, in the brief's order, because P4-04 sets the picker order by group.
- Seen, not changed: `defaultBass` takes a chord's second interval, so switching a bass on under `9` starts on the 9th, as it already does for `add9`, although its comment says "first inversion".

AC mapping (tester, round 1):
- AC1: theory.test.ts "there are 33 types, the 17 new ones as the brief lists them", "altered and extended tones are spelled by their letter".
- AC2: theory.test.ts "%s reads %s" (maj9, m9 rows added); view.test.ts "the dots of a chord and an arpeggio read its tensions as 9 and 13" (added).
- AC3: theory.test.ts "scale labels stay within the octave" (extended to every scale), "a bass reads as the chord's own tension, or plainly when it is foreign".
- AC4: view.test.ts "%s%s offers the shape guitarists play".
- AC5: view.test.ts "every extended or altered type has a shape in %s, and none omits a required tone".
- AC6: progression.test.ts "guide voices resolve for all 33 qualities by the priority rule"; "every chord type round-trips through its symbol" (added).
- AC7: progression.test.ts "only a chord with both ♭3 and ♭5 is a secondary leading-tone chord".
- AC8: read in the diff (USER_GUIDE.md, CONTEXT.md, progression.ts comments).
- AC9: gate r1: check ok, 487 unit, 51 e2e. The split view.test.ts tests keep every case and assertion of HEAD.

### Deferred findings
- correctness/C1 minor 0.5 src/lib/theory.ts:190: defaultBass returns the 9th instead of the 3rd for the new types that have both, contradicting its "First inversion" contract.
- correctness/C2 nit 0.8 src/lib/theory.ts:180: The bassOptions comment that "the four altered-fifth chords are where the two spellings diverge" is no longer true.
