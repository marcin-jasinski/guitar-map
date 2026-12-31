---
lens: holistic
ticket: phase-5 (9e05034..d86a800)
verdict: changes
---
- id: H1
  severity: major
  confidence: 0.85
  location: src/App.svelte:768
  claim: The two new tabs make the tab bar wider than a phone screen, so on every tab the whole page now scrolls sideways and the Identify and Practice tabs start out of view.
  evidence: `.tabs` is a flex row that cannot wrap or scroll, and P5-03 and P5-06 each added one button to it. Measured in Chromium with phone emulation on production builds of both commits - before the phase the document is 361, 390 and 430 px wide on screens of 360, 390 and 430 px, so it fits; at HEAD it is 526 px on all three, on the Scale tab too. The fourth tab ends at 361 px and the sixth at 526 px, so at 390 px Identify is cut off and Practice is wholly off screen, with nothing but a sideways pan of the page to reach it.
  fix: Add `flex-wrap: wrap` to `.tabs`. With that one rule injected, the document is as wide as the screen again at 360, 390 and 430 px, and Practice can be tapped.
- id: H2
  severity: minor
  confidence: 0.85
  location: src/lib/Practice.svelte:286
  claim: On narrow screens the Practice tab puts the quiz settings and the tuning panel above the neck, unlike the other tabs with a neck in `App.svelte`, so the question and answers start below the fold.
  evidence: App.svelte:774-775 states "Narrow screens stack - the neck first, the controls under it" and does it with `section { order -1 }`, but that style is scoped to App.svelte, and Practice.svelte, whose style block says it mirrors App's panel shell, has no such rule. Measured at 390x800 - on Scale and Identify the neck section starts at 177 px and the controls at 612 and 628 px; on Practice the controls start at 177 px, the section at 497 px and the question line at 799 px. The Progression tab already had the same gap before this phase.
  fix: Add `@media (max-width: 900px) { section { order: -1; } }` to the styles of Practice.svelte.
- id: H3
  severity: nit
  confidence: 0.8
  location: src/lib/Practice.svelte:132
  claim: Saving the current strings under a name on the Practice tab throws the open question away, although the tuning did not change.
  evidence: `save()` in TuningPicker.svelte assigns `tuning = named` with the same strings, and Practice's `setTuning` asks a new question on every assignment. Reproduced - "Find the 6. The root is D♯/E♭, string 6 fret 11." became "Find the 6. The root is B, string 1 fret 7." on "Save tuning". The score is kept. TICKET-039 asks for a new question when the tuning changes, not when it is named.
  fix: In `setTuning`, when the new tuning has the same strings, only put it into `round.setup` and keep the question, result and timer.
