---
id: Q02
status: decided
decision: D02
impact: medium
blocks: [W06]
---
## Question
When a capo is set on the Identify tab and a string's fret lies above the new last fret, what happens to that fret?
## Context
Identify stores one fret per string (`Content` kind `identify`), from 0 to 24. With capo 5 the neck ends at fret 19, so a stored 22 cannot be drawn,
selected or played (TICKET-041: "nothing is drawn, searched or played above fret 19"). The brief names pins that stop fitting, but not these frets.
Today `setTuning` in `src/App.svelte` keeps the frets on a tuning change and resets them only when the string count changes (TICKET-036).
The content may be active, parked in `stash.identify`, or lie under the open Practice tab. Only shapes above fret 13 can be affected.
## Known options
- A: Mute only the strings that no longer fit. The rest of the shape stays; removing the capo does not bring them back.
- B: Reset the whole view to `defaultFrets`, as for another string count. Simple, but loses frets that still fit.
- C: Move the fret to the last fret. Every string keeps a note, but a wrong one, so the chord name changes silently.
- D: Keep the stored fret and ignore it while it does not fit, as with a pin. Reversible, but the selects, the drawing, the name, the
  session and share links must all cope with a hidden value.
## Constraints
- A view that does not fit must never be drawn or saved, so the change happens in the same update as the tuning.
- `parseSnapshot` has to accept what the app itself saves (Q07).
- Frets are relative to the capo: those that fit keep their numbers, and the shape moves with the capo.
