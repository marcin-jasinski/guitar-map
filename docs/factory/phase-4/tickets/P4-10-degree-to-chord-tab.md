---
id: P4-10
title: Open a scale degree in the Chord tab or add it to the overlay
status: done
plan_tasks: [4.6]
decisions: [D02]
spec: []
worker: implementer
depends_on: [P4-09]
size: M
issue:
commit: 70af92e
fix_rounds: 0
---
## Goal
With a degree selected on the Scale tab, one button opens its chord in the Chord tab and another adds it to the chords already there, up to three. The chord's root is always one the root menu offers.

## Context
Brief: `wayfinder/tickets/038-chord-scale-links.md` (section 2).
- `src/App.svelte`: the chips come from `diatonicChords()` (P4-08), whose results hold `root` and `type`; P4-09 added the Triads / 7ths switch. `openContent(c)` stops playback, parks the current content in `stash`, and switches to
  the tab of `c`. `switchTab()` and `loadView()` also park the content they leave.
- `stash` is a plain object, not `$state`. It starts empty, so after a refresh the Chord tab has nothing parked until it has been open. `DEFAULT_CONTENT.chord` is C major.
- `src/lib/theory.ts`: `ROOTS` holds the 17 roots in the menus. A scale degree can have another name, such as E♯, C♭ or F𝄪; `ChordSlot.root` accepts it, but the root select would be blank.

**Rules that bind this ticket**
- The brief named above is the project owner's settled decision; it beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it, or deliberately changes the behaviour it pins; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**D02, overlay with nothing parked** (`docs/factory/phase-4/decisions/D02-overlay-with-nothing-parked.md`)
- Decision: when the Chord tab has no parked content, "Add to overlay" opens the Chord tab with the new chord alone. Do not add the default C major. When content is parked, keep all its chords and append the new one, up to 3.

Implementation notes:
- Next to `openContent`: `addToOverlay(slot: ChordSlot)` reads `stash.chord?.kind === 'chord' ? stash.chord.slots : []` and, below 3 slots, calls `openContent({ kind: 'chord', slots: [...parked, slot] })`. Do not fall back to `DEFAULT_CONTENT.chord`.
- "Open in Chord tab" calls `openContent({ kind: 'chord', slots: [slot] })`. Both buttons use the root already mapped into `ROOTS`.
- Disabled at 3 parked slots, with a visible hint. A `$derived` that reads only the plain `stash` goes stale: make `stash` `$state`, or also read `tab`, which changes whenever the Chord tab is left. It must also be right after a favorite or a link was just loaded.
- A C major the player has seen (Chord tab opened, nothing changed) is parked content and is kept.
- The same chord may be added twice, as with "+ Add chord".

**Q07, roots outside the menus** (answered by the brief: "the enharmonic root that is in `ROOTS`")
- One pure exported helper in `theory.ts`, such as `menuRoot(name)`; P4-11 uses it too. A name in `ROOTS` is returned unchanged. Otherwise it gives the root in `ROOTS` with the same pitch class: E♯ → F, C♭ → B, B♯ → C, F♭ → E, F𝄪 → G.
- If two roots fit, stay on the side of the accidental: a flat name gives the flat root. C𝄫 (the 4th degree of G♭ altered) → B♭. `𝄫` and `𝄪` are two UTF-16 units: use the `u` flag in a regular expression.
- Do not remap the Progression tab's own link to the Chord tab: its spelling is deliberate.

## Acceptance criteria
- [x] AC1 (TICKET-038): with a degree selected, the Scale tab shows "Open in Chord tab" and "Add to overlay"; without one, neither. They act on the chord the chips show, triad or 7th.
- [x] AC2 (TICKET-038): "Open in Chord tab" replaces the Chord tab's content with that chord alone and switches to it.
- [x] AC3 (TICKET-038, in the browser): "Add to overlay" keeps the chords already in the Chord tab, unchanged and in order, appends the new one and switches to it.
- [x] AC4 (D02): with nothing parked, "Add to overlay" gives exactly one slot, with the chosen chord.
- [x] AC5 (TICKET-038): with three chords parked, "Add to overlay" is disabled and a visible hint says why. "Open in Chord tab" still works. The state is right after a favorite with three chords was loaded and the player went back to the Scale tab.
- [x] AC6 (TICKET-038): a chord opened from F♯ major's 7th degree (E♯°) shows a valid root, F, in the Chord tab.
- [x] AC7 (Q07): for every degree of every 7-note scale on all 17 roots, `menuRoot` gives a name in `ROOTS` with the same pitch class. C𝄫 gives B♭, and names in `ROOTS` are unchanged.
- [x] AC8: `docs/USER_GUIDE.md` (Scale tab) describes both buttons, the limit of three, and in one sentence that the overlay starts with that chord if the Chord tab has not been opened yet. `CONTEXT.md` (Chord-slot root, `Content`) matches.
      Task 4.6 is ticked in `docs/plan.md`.
- [x] AC9: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC7: `src/lib/theory.test.ts`.
- AC1–AC6: Playwright, `e2e/app.spec.ts`, two tests at most:
  - Fresh load, select a degree, add: exactly one slot (AC1, AC4). Set up two chords in the Chord tab with known roots and types, go to Scale, add: three slots, the first two unchanged (AC3). Back on Scale the button
    is disabled and the hint shows (AC5). Then "Open in Chord tab" leaves one slot (AC2).
  - F♯ major, 7th degree, "Open in Chord tab": the select "Chord 1 root" has the value `F` and the type is `dim` (AC6). The favorite case of AC5 fits here.
- AC8: read the diff. "each tab keeps its own content" and "stepping a progression follows the chords, and opens one in the Chord tab" must pass unchanged.

## Files likely touched
- `src/App.svelte`, `src/lib/theory.ts`, `src/lib/theory.test.ts`, `e2e/app.spec.ts`
- `docs/USER_GUIDE.md`, `CONTEXT.md`, `docs/plan.md` (only the box of task 4.6)

## Out of scope
- Resetting the shape index or the Show mode on the way: the display controls are shared by all tabs, as with every other tab switch.
- Removing duplicates from the overlay; more than three chords; sending a degree to the Arpeggio or Progression tab.
- Keeping parked tabs over a refresh. The "Scales that fit" list (P4-11).
- In `docs/plan.md`: the phase heading and the "Done when" boxes.

## Notes
For the Resolution of TICKET-038 (written in P4-11): D02, and the root mapping with its one ambiguous name.
Decided: `stash` is now `$state`, because then the overlay count follows every way of leaving the Chord tab, favorites and links included.
Decided: the hint reads "The Chord tab already has three chords, the most an overlay can hold.", shown under the two buttons, in the style of the other sidebar hints.
No existing test was changed.

Tests (tester r1):
- AC1: e2e 'a scale degree opens in the Chord tab or joins its overlay' (hidden without a degree, triad and 7th).
- AC2: e2e 'a scale degree opens in the Chord tab or joins its overlay' (three slots become one).
- AC3: e2e 'a scale degree opens in the Chord tab or joins its overlay' (two chords unchanged, third appended); e2e 'a degree spelled outside the root menu ... loaded overlay counts' (bass kept, ADDED).
- AC4: e2e 'a scale degree opens in the Chord tab or joins its overlay' (fresh load, one slot). D02 seen C major is kept: e2e 'a degree spelled outside the root menu ... loaded overlay counts' (ADDED).
- AC5: e2e 'a scale degree opens in the Chord tab or joins its overlay' (disabled, hint, Open works); e2e 'a degree spelled outside the root menu ... loaded overlay counts' (favorite).
- AC6: e2e 'a degree spelled outside the root menu ... loaded overlay counts' (F dim through Open, and through Add, ADDED).
- AC7: theory.test.ts 'menu roots (TICKET-038)'.
- AC8: diff of USER_GUIDE.md, CONTEXT.md, plan.md read.
- AC9: gate r1: check, unit 593, e2e 55 pass; the two degree tests 16/16 with --repeat-each=8.
