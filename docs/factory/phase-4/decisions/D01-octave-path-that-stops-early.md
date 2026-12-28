---
id: D01
question: Q01
status: decided
method: unanimous
class: local
votes: { pragmatist: C, architect: C, skeptic: C }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-4/ballots/Q01.r1.tally.md]
adr:
---
## Decision
Use C: fix the path finder with a fallback. If any root gives a complete path under today's rule (at most 3 notes per
string, reach 4), offer exactly those roots with exactly today's paths. Only if none does, use a *stretched* walk: when the
hand rule says to leave a string, stay on it if it can play the pitch (fret 0–24) and no later string can. The stretch
ignores both the note count and the reach, with no cap. Offer the roots whose stretched path is complete; if there are none
either (custom tunings only), offer all roots, as today.
## Why
- TICKET-042 asks octave views to draw every new scale in every preset, and octave mode promises "full octaves"
  (`src/lib/store.svelte.ts:54`). Today 48 new-scale and 58 old-scale cases have no complete path, all at 3 octaves.
- The judge's own simulation of all presets, roots and octave counts leaves 0 incomplete cases with C.
- Views that are complete today keep their roots, paths and saved `display.anchor`, because the strict rule is tried first.
- No cap: four notes still fail for half–whole from D♯ and E♭ in Open G. On presets the stretch needs at most 5 notes and
  reach 6 on any string but the last, and the last string already ignores both limits.
- The solvers' figures may not be independent (shared scratch folder), so the figures above were computed again.
## Rejected
- A (leave it): draws and plays 9 of 25 notes while the readout says three octaves.
- B (always stretch): moves the root list in 403 old-scale and 533 new-scale cases that work today, so a saved anchor can
  open on another root. The per-root fallback has the same flaw.
- B with a four-note cap: two new-scale cases stay incomplete.
- E (offer fewer octaves) or a corrected readout: the neck reaches the pitch, so the view would still lack what the brief asks.
## Dissent
None. Risk to watch: C keeps some low roots hidden, as today. In every scale case it fixes on presets it offers a single
root, so the root arrows have nowhere to go there.
## Implementation notes
In `src/lib/view.ts`; `board()` and `App.svelte` need no change:
- Private `walk(tuning, dots, anchor, octaves, stretch: boolean): Set<string>`: today's `octavePath` loop with one addition.
  In `while (!fits(string, midi) && string + 1 < tuning.strings.length)`, when `stretch` is true, `break` if `string` can play
  `midi` and no string after it can. "Can play" means `midi - open(s)` is within `0..LAST_FRET`. Test all later strings, not
  just the next one: the results are the same on presets and better on custom tunings.
- Private `reaches(tuning, cells, midi): boolean`, taken from the loop in `usableAnchors`; `midi` is `anchor.midi + 12 * octaves`.
- `octavePath()` keeps its signature: the strict walk if it reaches the top, else the stretched walk. Update its doc comment.
- `usableAnchors()` keeps its signature: (1) roots whose **strict `walk`** reaches the top; (2) if none, roots whose stretched
  walk does; (3) if none, all. Do not filter step 1 with `octavePath()`: that would be the rejected per-root fallback.

Tests in `src/lib/view.test.ts` (existing tests stay unedited):
- Every `SCALES` key x `PRESET_TUNINGS` x `ROOTS` x 1–3 octaves: for every index in `usableAnchors`, `cellMidis` of the board
  equals the scale's pitches from `anchor.midi` to `anchor.midi + 12 * octaves`, with no gap or duplicate.
- Half–whole from F, standard, 3 octaves: 25 notes, from string index 0, fret 1, to string index 5, fret 13.
- Half–whole from E♭, Open G, 3 octaves: complete, with five notes on string index 1 (frets 0, 2, 3, 5, 6). This guards
  against a four-note cap.
- A case that is complete today keeps its anchor list and cells. Pin literal values taken before the change, and choose a case
  where B would add a root (such as half–whole from E, if open E is still hidden).
- A custom tuning out of pitch order and one with a gap of more than an octave: no crash and no duplicate pitch. Do not
  require completeness there.

Docs: one sentence in `docs/USER_GUIDE.md`, under "Octaves", saying that a string may take extra notes when no path within
normal reach covers the chosen octaves. In TICKET-042's Resolution, note that this also fixes 58 cases of the old scales and
4 of the arpeggios.
