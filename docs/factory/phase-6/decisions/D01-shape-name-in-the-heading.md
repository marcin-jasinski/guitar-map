---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: B, architect: B, skeptic: B }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-6/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use B: with a capo, the heading of the Scale, Chord and Arpeggio tabs is the unchanged `describeContent` text, then ` · `, the shape
name, the word "shape" and `, capo N`. The shape name is the full chord symbol for chords and arpeggios and the root alone for scales.
The shape root is the sounding root minus the capo, spelled as in `TUNING_SPELLING`.

| Content | Shape name | Heading at capo 2 |
|---|---|---|
| Plain chord | symbol on the shape root | `A · G shape, capo 2`; `Am7 · Gm7 shape, capo 2` |
| Slash chord (one slot with a bass) | the same with its bass, spelled off the shape root | `A/C♯ · G/B shape, capo 2` |
| Overlay (2–3 slots) | the symbols without any bass, joined with ` + `, then "shapes" | `A + E · G + D shapes, capo 2` |
| Scale | shape root only, without the scale name | `A Major (Ionian) · G shape, capo 2` |
| Arpeggio | symbol on the shape root, without the word "arpeggio" | `Amaj7 arpeggio · Gmaj7 shape, capo 2` |

Without a capo the heading is exactly as today.
## Why
- TICKET-041 asks for the "shape symbol" in the progression rail; with B the rail and the heading name the same chord the same way.
- "Am7 · G shape" would name a major chord. The brief's sentence on the shape root says how to find the root, not to drop the chord type.
- The brief's example and its criterion "G shape" hold, because the major suffix is empty (`chordSymbol`, `src/lib/theory.ts:246`).
- The slash bass is stored as an offset from the root, so `chordSymbol` on the shape root gives G/B with no extra logic.
- The brief says "Show it for chords", and an overlay is content of kind `chord`.
## Rejected
- A (root only): "G shape" for Am7 names a different chord, and differs from the rail.
- C (overlay shows only "capo 2"): drops a name the brief asks for on chords, and needs a special case.
- Symbol without the slash bass: loses information that costs nothing to keep.
- Whole transposed text ("G Major (Ionian) shape"): repeats the scale name or "arpeggio" and is long.
## Dissent
None. Risk to watch: an overlay draws pitch classes, not fingerings (`src/App.svelte:570`), so "shapes" is slightly loose there.
## Implementation notes
- `src/lib/theory.ts`: export `shapeRoot(root: string, capo: number): string`, for example `pitchFromMidi(60 + notePc(root) - capo).note`.
  `TUNING_SPELLING` stays private. Roots spelled outside `ROOTS` (`C♭`, `E♯`) must work, because the rail passes them.
- `src/lib/store.svelte.ts`, beside `describeContent`: export `describeShape(content: Content, capo?: number): string`. It returns `''` without
  a capo and for `progression` and `identify`; otherwise the suffix with its separator, for example ` · G shape, capo 2`.
- Chord: `chordSymbol(shapeRoot(s.root, capo), s.type, slots.length === 1 ? s.bass : undefined)`.
- `src/App.svelte`, the `<h2>` at line 689: `{describeContent(content)}{describeShape(content, tuning.capo)}`.
- Leave `describeContent` and `describeView` unchanged. Favorite names, the exported title, the "No playable …" hint and the `ScalesThatFit`
  buttons get no shape name. Favorite names and the exported title still get their own "capo 2" part (scope.md). Identify and Practice: see Q08.
- `src/lib/Progression.svelte`, rail entry near line 314: with a capo, beside the sounding symbol show
  `chordSymbol(shapeRoot(chordRoot(prog.key, ch), capo), ch.quality)` followed by the word "shape", so that text tells the two apart.
- Vitest, capo 2: the six headings in the table; an overlay whose slot keeps a bass shows no slash; C with capo 1 gives "B shape";
  a root outside `ROOTS` gives the right shape root; no capo gives `''`; `progression` and `identify` give `''`;
  `favoriteName` contains no "shape".
- Through `svelte/server` `render`: the rail shows Gm7 beside Am7 with capo 2, and is unchanged without a capo.
