---
id: D02
question: Q02
status: decided
method: unanimous
class: local
votes: { pragmatist: A, architect: A, skeptic: A }
vote_changes: {}
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-6/ballots/Q02.r1.tally.md]
adr:
---
## Decision
Use A: when the tuning changes, mute (set to `null`) only the Identify strings whose fret is above `lastFret` of the new tuning. Do it in
`setTuning`, in the same update, for the active and the parked view. Every other fret keeps its number. Lowering or removing the capo does not
bring a muted string back. Another string count still resets the view to `defaultFrets`.
## Why
- `setTuning` (`src/App.svelte:219-228`) already refits Identify there, so that "a view that does not fit must never be drawn or saved".
- Identify frets "are the whole view, so they have to fit its tuning" (`src/lib/store.svelte.ts:358`). With A, everything the app saves passes
  the check of Q07 against `lastFret(tuning)`.
- It needs no new state: `null` already means a muted string, and the player sees it as `×` in the select and on the neck.
- The loss is small: only frets above 13 can be affected, and one click or select sets a string again.
## Rejected
- B: discards frets that still fit, which must keep their numbers.
- C: puts a note the player never chose on the string and renames the chord silently.
- D: a hidden fret would be saved and then refused by `parseSnapshot` (Q07). A pin may stay stale because it is only a part of a view.
- E (A plus a session-only memory of the muted frets): extra hidden state that goes stale after a click, Clear or a loaded view; no brief asks for it.
- F (disable capo values that cut off a set fret): TICKET-041 offers None and 1–11, and a parked tab would block a shared control.
- G (lower the fret numbers to keep the pitches): frets are relative to the capo, so the numbers stay.
## Dissent
None. Risk to watch: the loss is permanent, and it can happen while Identify is not on screen (capo changed on another tab, or a view with a
capo loaded). Stepping through the capo select with the arrow keys may also pass a high capo and mute frets; this was not tested.
## Implementation notes
- `src/lib/identify.ts`, beside `defaultFrets`; pure, imports only `theory.ts`:
  `export const fitFrets = (frets: (number | null)[], last: number): (number | null)[] => frets.map((f) => (f !== null && f > last ? null : f));`
- `setTuning(next)` in `src/App.svelte`: keep the string-count branch as it is. Otherwise, after `tuning = next`, apply
  `fitFrets(c.frets, lastFret(next))` to both `content` and `stash.identify` where the kind is `identify`. No `$effect`. Do not make it depend
  on `tab`: under Practice, `content` is still the view beneath. Both may be the same object; applying it twice is harmless. Update the doc comment.
- `loadView` calls `setTuning` before it stashes the old content, so the old Identify frets are fitted too. Keep that order.
- The Identify fret selects (`src/App.svelte:444`) offer `0` to `lastFret(tuning)` instead of `LAST_FRET`.
- `parseFrets` is shared by pins and Identify. The `lastFret` check for Identify belongs in `parseSnapshot` (Q07, W04); pins keep 0 to 24.
- Vitest, `identify.test.ts`: with last 19, 19 stays, 20 becomes `null`, `null` stays, the other frets are unchanged.
- Playwright, `e2e/identify.spec.ts`, kept small: set 22 on one string and leave a low fret on another, choose capo 5: the first select reads `×`,
  the second is unchanged. After a reload the view is restored, not the default. With the capo back at None the string still reads `×`. Cover
  the parked view too: change the capo on another tab and return.
- `docs/USER_GUIDE.md`: a capo mutes Identify strings set above the new last fret, and removing it does not bring them back.
  `CONTEXT.md`: name `fitFrets` in the `identify.ts` row.
