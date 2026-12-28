---
id: P1-04
title: Find partial-barre and one-interior-mute voicings
status: done
plan_tasks: [1.4]
decisions: [D02, D03]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: d255688
fix_rounds: 0
---
## Goal
The voicing search finds standard shapes it misses today, such as the G7 shell `3-x-3-4-x-x`, and counts
fingers correctly for shapes such as `x-3-2-3-3-3`, where one finger stops the top strings above the
lowest fret. Plain triads keep the shapes they have.

## Context
Everything is in `src/lib/view.ts`. Shapes are written low string to high, `x` = muted; string index 0 is the lowest string.
- `fingering(shape)` (private) returns `{ fingers, barre }`. It knows only a barre at the lowest fretted fret. It has
  two "no barre" exits for shapes with fretted notes: fewer than two strings share the lowest fret, and an
  open string lies inside the would-be barre. A third exit handles shapes with no fretted notes.
- `voicing(tuning, win, dots, rootPc, bassPc?)` (private) brute-forces one 5-fret window and returns the best
  shape. It rejects any muted string between played ones (`// no interior mutes`), spans over `MAX_SPAN` (5)
  and more than `MAX_FINGERS` (4).
- `chordVoicings(tuning, dots, rootPc, bassPc?)` slides the window up the neck and removes duplicates. The Chord
  tab uses it directly; the Progression tab uses it through `chordCandidates()` in `src/lib/progression.ts`, so
  progression voicings change too. That is intended.
- `dots` comes from `noteMap()`: one entry per pitch class, including a slash chord's bass when it is foreign to the chord.
- `Fretboard.svelte` draws `board.barre` as a bar from string `from` to string `to`, and marks muted strings with ×.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/032-bug-fixes.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-032 §N` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; `SCALES` and `CHORDS` keys are never renamed.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server`
  `render`; browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries.
- Change an existing test only where named below; list each changed test in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.
- Shapes are computed from intervals and tunings, never authored per tuning.

## Decisions to apply
**Brief §4, partial barre.** Where `fingering()` today returns "no barre" for a shape with fretted notes, look at
the run of adjacent strings that ends on the **instrument's highest string**, all at the same fret. If the run is
2+ strings **and its fret is above the shape's lowest fretted fret**, it costs one finger and is returned as the
`barre`. Both conditions are essential:
- without the second, F major degrades from `1-3-3-2-1-1` to `1-0-3-2-1-1`;
- if the run may end on any played string, the C barre chord `x-3-5-5-5-3` is replaced by `x-3-5-5-5-x`, and no existing test notices.

This applies to both "no barre" exits (question Q07), not to the exit for shapes with no fretted notes.

**Brief §4, one interior mute.** For each window, `chordVoicings()` runs a second search beside the current one,
allowing shapes with **exactly one** muted string between played ones, **at most 4** played strings and **no open
strings**. Keep both winners, deduplicated, in window order. Run it only if the chord has 4+ pitch classes or has
no 5th (no pitch class 6, 7 or 8 semitones above the root). Two muted strings between played ones stay disallowed.
The existing limits (3+ played strings, root sounds, span, four fingers, bass filter) hold for the second search too.

**D02 — barre over an interior mute.** *Decision:* in `fingering()`, a muted string inside the span blocks the
lowest-fret barre exactly as an open string does. The partial-barre rule is then tried, and if it does not apply the
shape counts one finger per fretted string with `barre: null`.
*Implementation notes:*
- The span loop treats `null` like `0` (`shape[s] === 0 || shape[s] === null`) and takes the same exit as an open
  string. That exit goes on to the partial-barre rule, not to an early return.
- Doc comment: a barre crosses neither an open nor a muted string, since the finger would stop it.
- No change to signatures, `Board`, `Barre`, `Fretboard.svelte` or `App.svelte`. (Exporting `fingering` for its test is fine.)
- Do not pin complete shape lists or counts: the finger count decides some winners.

**D03 — a foreign bass counts.** *Decision:* count every pitch class in `dots`, a foreign bass included. The second
search runs when `dots.size >= 4`, or when no pitch class in `dots` lies 6, 7 or 8 semitones above the root. So C/D
gets it; C, C/E and C/G do not.
*Implementation notes:*
- `chordVoicings()` keeps its signature. Compute once, before the window loop:
  `const hasFifth = [6, 7, 8].some((i) => dots.has((rootPc + i) % 12));`
  `const oneMute = dots.size >= 4 || !hasFifth;`
- Comment: a foreign bass counts on purpose (`CONTEXT.md`, Slash chord), and cannot pass for a 5th because it already makes the size 4+.
- The second search applies the same `bassPc` filter as the first. No change to `progression.ts`.
- Do not pin shape counts.

**Question Q06, answered by the brief:** keep window order; do not append the new shapes at the end. A chord favorite
stores a shape index, so an old favorite of a 7th or shell chord may open on another shape of the same chord. That is accepted.

## Acceptance criteria
- [x] AC1 (brief §4): in standard tuning, `dom7 shell` on G includes `3-x-3-4-x-x`, and that shape has `barre === null` (D02).
- [x] AC2 (brief §4): a test shows `x-3-2-3-3-3` counts as 3 fingers with a partial barre at fret 3 (string indices 3 to 5).
- [x] AC3 (brief §4): F major still offers `1-3-3-2-1-1` and C major `x-3-5-5-5-3` (a new test for the latter), and C major
      has no shape with an interior mute.
- [x] AC4 (brief §4): the test "played strings are adjacent, with no muted string in the middle" is narrowed to triads, and
      a new one pins the one-mute rule for 7th chords: at most one interior mute, and a shape that has one plays at
      most 4 strings, none of them open.
- [x] AC5 (D02): for all `ROOTS` and all chord types in standard tuning, every string in `barre.from..barre.to` of
      every shape has a cell.
- [x] AC6 (D03): C/D (`bass: 2`) includes `x-5-x-5-5-3`, and D is the lowest note of every shape. C/E (`bass: 4`) has no
      shape with an interior mute. C `major` with `bass: 10` and C `dom7` with `bass: 10` give the same shapes.
- [x] AC7: all other existing tests in `view.test.ts` and `progression.test.ts` pass unchanged.
- [x] AC8: the doc comments of `fingering()`, `voicing()` and `chordVoicings()` match the new rules. In `CONTEXT.md`, the
      "Voicing" entry replaces "played strings are adjacent" with the one-mute rule, says a barre does not cross the
      mute, mentions the partial barre, and says a foreign bass counts as a pitch class. `docs/USER_GUIDE.md` says that
      chords with four or more notes, slash chords over a foreign bass included, and shells may show shapes with one muted inner string.

## Test plan
All in Vitest, `src/lib/view.test.ts`, standard tuning unless stated:
- AC2: call `fingering([null, 3, 2, 3, 3, 3])` directly; export it for that. There is no C9 chord type, so this shape
  cannot be proven through `chordVoicings()`. Also test each condition's negative: a top run at the lowest fret
  is not a *partial* barre, and a run that stops short of the highest string is not one.
- AC1, AC3–AC6: through `chordVoicings(tuning, noteMap(content, 'names'), notePc(root), bassPc)`, turning `cells` into a
  per-string array. Look for named shapes among the results; do not assert whole lists.
- AC4: name the narrowed test in Notes.
- The helper in "every shape fits one hand: four fingers, five frets" counts fingers as if every barre sat at the
  lowest fret. Leave that test alone, but do not reuse its formula for a partial barre. Leave "a barre is only
  claimed where one finger really could stop the run" as it is; AC5 is a new test.
- AC7: `npm test`, plus the unchanged e2e suite.

## Files likely touched
- `src/lib/view.ts`, `src/lib/view.test.ts`
- `CONTEXT.md`, `docs/USER_GUIDE.md`

## Out of scope
- New chord types (C9 and others), rules on which tones may be omitted, pruning or memoising the search (Phase 4).
- Changing the score weights, `MAX_SPAN`, `MAX_FINGERS` or `VOICING_WINDOW`.
- Migrating shape indices in saved favorites.
- Changes to `progression.ts`, `Fretboard.svelte` or `App.svelte`.

## Notes
- For orientation: the planner ran a prototype of these rules outside the repository. The existing `view` and
  `progression` tests passed with it, and solving 32 dom7 chords went from 121 to 172 ms on 6 strings and from 428
  to 704 ms on 8 (one run each, Node). That slowdown is accepted in this phase.
- Changed existing test (`src/lib/view.test.ts`, AC4): "played strings are adjacent, with no muted string in the
  middle" is now "played strings of a triad are adjacent, ..." and keeps only the three-tone cases, because
  chords with 4+ pitch classes may now have one interior mute. No other existing test changed.
- Decided: the second search is the same `voicing()` with a private `oneMute` flag, because every other limit is shared.
- Decided: the partial-barre rule is a private helper `partialBarre()`, because two exits of `fingering()` use it.
- AC -> test (tester, round 1; `src/lib/view.test.ts`, block "partial barres and one interior mute" unless stated):
  - AC1: "a G7 shell has the shape with one muted string inside, and no barre across it".
  - AC2: "one finger stops the top strings above the lowest fret"; negatives "a top run at the lowest fret ..." and "a run that stops short of the highest string ...".
  - AC3: "plain triads keep their barre chords and gain no interior mute".
  - AC4: "played strings of a triad are adjacent, ..." (block "chord voicings are playable"); "a 7th chord has at most one interior mute, ..."; added "shells, 6 and add9 chords follow the one-mute rule too, ..." and "each window keeps its adjacent-string winner beside the one-mute winner".
  - AC5: "every string under a barre is played"; added "a muted string blocks the barre at the lowest fret, ...".
  - AC6: "a foreign bass counts as a pitch class, ..."; added "no shape of any triad with a 5th has an interior mute, on any root".
  - AC7: `npm test` and the e2e suite; the only changed existing test is the one named above.
  - AC8: read in review of the diff (comments, `CONTEXT.md`, `docs/USER_GUIDE.md`); no automated test.
