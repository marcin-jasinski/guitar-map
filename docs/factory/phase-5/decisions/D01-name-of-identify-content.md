---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: C, architect: C, skeptic: C }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-5/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use C: the page heading of an Identify view is its frets alone, `x-3-2-0-1-0`. The exported title and the default favorite
name put the best match in front: `C (x-3-2-0-1-0) — Standard`. Without a match they use the frets alone:
`x-3-2-0-1-0 — <tuning>`. The signature of `describeContent` does not change.
## Why
- The chord follows from frets plus tuning. `favoriteName` gets a `Snapshot`, which has both (`src/lib/store.svelte.ts:124`);
  `describeContent` gets only the content.
- The favorites list and the exported image have no large chord name beside them, so their text has to say the chord.
- On screen the best name is already shown large, so the heading does not repeat it.
- An exported title that says more than the heading has a precedent (`src/lib/Progression.svelte:90`, TICKET-035 Resolution).
- The frets stay in the name, so two shapes of C get different names. The name is never empty.
## Rejected
- A (frets only everywhere): the favorites list and the image would not say which chord it is.
- B (chord and frets everywhere): repeats the chord on screen, and callers without identify content would deal with a tuning.
- D (chord alone): two shapes of one chord get the same name.
- E (fixed heading "Identify"): the heading says nothing the tab name does not.
## Dissent
None. Risk to watch: the printed heading holds only frets, so the large best name must stay visible on paper.
## Implementation notes
`src/lib/identify.ts` (imports only `theory.ts`)
- Add `identifyFrets(tuning: Tuning, frets: (number | null)[]): Match[]`. It skips `null` and any index
  `>= tuning.strings.length`, maps the rest with `fretMidi`, returns `[]` for fewer than 3 different pitch classes, and otherwise
  returns `identifyChord(midis)`. The tab uses this function too, so the names and the tab cannot disagree.
- The index check only keeps naming from throwing. Fitting the frets to the tuning is still required (Q06).

`src/lib/store.svelte.ts`
- `describeContent`: add an identify branch that returns `voicingReadout(c.frets)`, before the `describeProgression` fallback.
- Add `export const describeView = (content: Content, tuning: Tuning): string`. For identify with a match `m`, the first of
  `identifyFrets`, return `` `${chordSymbol(m.root, m.type, m.bass)} (${describeContent(content)})` ``. In every other case return
  `describeContent(content)`.
- `favoriteName`: its first part becomes `describeView(f.content, f.tuning)`. An identify snapshot has no `window`, so no fret range
  is added.
- Leave "(no 5th)" out of these names: `G7 (3-x-3-4-x-x) — Standard`. The tab still shows it beside the match.

`src/App.svelte`
- `exportTitle` becomes `` `${describeView(content, tuning)} — ${tuning.name || autoLabel(tuning)}` ``. The `<h2>` keeps
  `describeContent(content)`. `exportName` needs no change.
- Keep the large best name out of the elements hidden in `@media print`.

`src/lib/view.ts`
- `contentRoot`: explicit identify branch that returns `'C'`, with a comment that it is only a safe value and is never shown.
- `display` is shared by the tabs, so `octaves` chosen on the Scale tab reaches `usableAnchors` (`App.svelte:123`) and `board`
  (`view.ts:347`). For identify, skip anchors, ghosts and the octave path in both.

Tests
- `src/lib/store.test.ts`, default favorite name:
  - `x-3-2-0-1-0` in standard: `C (x-3-2-0-1-0) — Standard`; `0-3-2-0-1-0` starts with `C/E (`
  - no match, fewer than 3 different notes, and all muted (`x-x-x-x-x-x — Standard`): frets alone
  - `x-3-2-0-1-0` in DADGAD: starts with `C9 (`, not `C (`
  - 6 frets on a 4-string tuning: does not throw
  - `describeContent` returns the frets alone when there is a match
  - names of the other content kinds are unchanged (existing tests stay as they are)
- `src/lib/view.test.ts`: `board` for identify with `display.mode: 'octaves'` returns no ghosts and does not throw.
- Browser, inside an existing Identify test: with octaves chosen on Scale first, the Identify tab shows its own frets.
