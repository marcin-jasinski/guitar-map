---
id: Q02
status: decided
decision: D02
impact: low
blocks: [W09]
---
## Question
What does "Add to overlay" do when the Chord tab has no parked content yet?
## Context
TICKET-038 §2: the button "adds a slot to the Chord tab's parked content, up to 3, and switches to it". Content is parked
in `stash` (`src/App.svelte`) only after the Chord tab has been open. Before that, and after every refresh ("the other tabs
start fresh", `docs/USER_GUIDE.md`), nothing is parked, and `switchTab` would show the default, C major. So this is
the common case for somebody who starts on the Scale tab.
## Known options
- A: Add to the default: the overlay shows C major and the new chord. Same as opening the Chord tab first, but the
  player never chose C major.
- B: Start the overlay with the new chord alone. The first press then does the same as "Open in Chord tab", and the
  next presses build an overlay of chosen chords only.
- C: Disable the button until the Chord tab has content.
## Constraints
- "Add to overlay" keeps the chords already in the Chord tab (plan, "Done when"; proven in `e2e/`).
- Disabled at 3 chords, with a hint (TICKET-038).
