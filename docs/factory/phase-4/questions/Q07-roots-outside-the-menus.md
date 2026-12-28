---
id: Q07
status: answered
impact: low
blocks: [W09, W10]
answered_by: wayfinder/tickets/038-chord-scale-links.md#what-to-build
---
## Question
Which root replaces one that is not in `ROOTS`, and does the rule also apply when a chord opens a scale?
## Context
**Answer:** "the enharmonic root that is in `ROOTS`" (§2): E♯ to F, C♭ to B, B♯ to C, F♭ to E, F𝄪 to G, and so on. Among all degrees of
all 7-note scales on all 17 roots, only one name has two candidates: C𝄫, the 4th degree of G♭ altered, is A♯ or
B♭. Stay on the side of the accidental: a flat name gives the flat root, B♭.

The rule applies to "Scales that fit" as well. A chord slot may hold C♭ or E𝄫 ("Open in the Chord tab" from a
progression keeps its spelling, TICKET-032 §3), but `parseContent` accepts only `ROOTS` for a scale. Without the
mapping the select would be blank and the session and share link would be refused. Do not remap the
Progression tab's own bridge; its spelling is deliberate.
## Known options
- A: One pure helper in `theory.ts`, used by both links.
- B: Accept any spelled root in a scale (changes validation and the root menus).
## Constraints
The root select is never blank (TICKET-038).
