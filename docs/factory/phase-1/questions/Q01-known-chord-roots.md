---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W03, W04]
---
## Question
Which root names does `parseSnapshot` accept for chord slots: only the 17 names in `ROOTS`, or every
spelled name the app itself can put there?
## Context
Brief §3 says "known roots" and does not name the list. The root menus offer `ROOTS`
(`src/lib/theory.ts`), but `playChord` in `src/lib/Progression.svelte` opens a chord in the Chord tab
with `chordRoot(prog.key, ch)`, which is key-correct and can fall outside `ROOTS`. Examples from
running it on unaltered degrees: E♭ minor VI = `C♭`, F♯ major VII = `E♯`, G♭ minor VI = `E𝄫`; 29 of the
238 key/degree pairs are affected. Altered and secondary chords add more.

With `ROOTS` only, refreshing on such a chord silently drops to the default view, against the
criterion "after a refresh the last active view is back". In Phase 2 the same function would reject the
chord's share link (TICKET-034) and skip an existing favorite of it on import (TICKET-045).
The Chord tab's root menu has no option for these names today; that is existing behaviour.
Tuning notes, key roots, scale roots and arpeggio roots always come from `ROOTS`.
## Known options
- A: `ROOTS` everywhere. Smallest and strictest; loses the views above.
- B: `ROOTS` everywhere except chord-slot roots, which accept a letter A–G plus a bounded run of
  accidentals (`♯ ♭ 𝄪 𝄫`), i.e. what `spell()` produces.
- C: `ROOTS` everywhere, and `playChord` respells to an enharmonic name in `ROOTS`. Changes visible
  chord names, and old favorites with such roots still fail.
## Constraints
- Invalid input returns `null` and never throws; the function reads untrusted input (brief §3).
- Saved user data must keep loading (`.claude/factory.md`).
- Spelling is key-correct, with no respelling pass (`CONTEXT.md`, Spelling engine).
