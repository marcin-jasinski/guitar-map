---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W07]
---
## Question
With a capo, does the heading name the shape by its root alone or by its full chord symbol, and what does it say for a slash chord and for an overlay of 2–3 chords?
## Context
TICKET-041 gives one example, "A · G shape, capo 2", and says to show the shape for chords, arpeggios and scales. For a major triad the root
and the symbol are the same text. For Am7 with capo 2 they differ: "G shape" or "Gm7 shape". For the progression rail the brief asks for the
"shape symbol" beside the sounding one, so there Am7 shows Gm7.
The heading comes from `describeContent` (`src/lib/store.svelte.ts`), which joins an overlay as `A + E` and writes a slash chord as `A/C♯`.
It is also used for the exported title, for favorite names and in `ScalesThatFit.svelte`. Favorite names only add "capo 2" (TICKET-041).
Examples, capo 2: Am7, `A/C♯`, the overlay `A + E`, "Amaj7 arpeggio", "A Major (Ionian)".
## Known options
- A: Root only, everywhere: `Am7 · G shape, capo 2`, `A Major (Ionian) · G shape, capo 2`; an overlay lists its roots, `A + E · G + D shapes, capo 2`.
  Matches the words "the shape root is …"; "G shape" for a minor chord can mislead.
- B: Full symbol for chords and arpeggios, slash bass included, root only for scales: `Am7 · Gm7 shape, capo 2`, `A/C♯ · G/B shape, capo 2`.
  Matches the rail. An overlay lists the symbols.
- C: As B, but an overlay shows only "capo 2", because it draws notes and not shapes.
## Constraints
- The A major chord of the acceptance criterion reads "G shape".
- The shape root is the sounding root minus the capo, spelled as in `TUNING_SPELLING`.
- Without a capo every text is unchanged. `ScalesThatFit` buttons show no shape.
