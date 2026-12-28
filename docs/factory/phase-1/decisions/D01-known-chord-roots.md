---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: B, architect: B, skeptic: B }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-1/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use B: in `parseSnapshot`, accept as a chord-slot root any name `spell()` can produce, checked against a
closed set of 84 names (7 letters x alteration -6..5) that `theory.ts` builds with its own
`accidentals()`. Accept only `ROOTS` for the progression key root, scale root, arpeggio root and tuning
note names. Do not respell anything in `playChord`.
## Why
- `playChord` (Progression.svelte:154) stores `chordRoot(...)`, which is raw `spell()` output, and "Add
  chord" (App.svelte:357) copies slot 1's root on. 29 of 238 unaltered key/degree pairs, and 1961 of
  5712 with alterations and targets, fall outside `ROOTS`, so `ROOTS` alone breaks the refresh AC.
- Reachable names run to 4 accidentals through the editor and 5 in the data model, so a bound of one or two is wrong.
- `wrap()` limits alterations to -6..5, so the set is exact: no miss in 15708 combinations.
- A closed set is strict on untrusted input, and `theory.ts` already owns spelling (CONTEXT.md, module map).
- Every other root and tuning note comes from a `ROOTS` menu, the presets, or the key root.
## Rejected
- A: rejects views the app itself creates.
- C: breaks the no-respelling rule, and old favorites with such roots would still fail.
- Regex form of B: also admits names `spell()` never writes, and restates spelling rules in the store.
- Only names reachable from `chordRoot`: ties validation to the progression vocabulary for no added safety.
## Dissent
None on substance; the skeptic's "D" is this decision. Risk to watch: the Chord tab's root menu shows no
selection for these names. That is existing behaviour and out of scope; restore code must not replace
the root with a menu option.
## Implementation notes
- `src/lib/theory.ts`, beside `ROOTS` (`LETTERS` and `accidentals` stay private):
  `export const SPELLED_ROOTS: ReadonlySet<string> = new Set(LETTERS.flatMap((l) => Array.from({ length: 12 }, (_, i) => l + accidentals(i - 6))));`
  with a comment saying it is the full range of `spell()`, and why a chord slot can hold such a name.
- `parseSnapshot` in `src/lib/store.svelte.ts`: check `typeof root === 'string'`, then `SPELLED_ROOTS.has(root)`
  for all 1-3 chord slots and `ROOTS.includes(root)` everywhere else. Return the name unchanged.
- Check scale, chord type and quality names with `Object.hasOwn`, not `in`, so `toString` is rejected.
- `theory.test.ts` or `progression.test.ts`: every `chordRoot` over `ROOTS` x tonality x degree x alter x `of`
  (including `of.alter`) is in `SPELLED_ROOTS`.
- `store.test.ts`: round-trip chord slots rooted on `C♭`, `E𝄫` and `F♯♯♯`, one of them in slot 2 or 3.
  `null` for the chord roots `H`, `C#`, `''`, `C♯♯`, `C♯♭`, a run of 7 accidentals and a non-string.
  `null` for `C♭` as scale root, arpeggio root, key root and tuning note.
- `CONTEXT.md`: one line saying a chord slot's root may be any spelled name, while the menus offer `ROOTS`.
