---
lens: holistic
ticket: phase-2
verdict: approve
---
- id: H1
  severity: minor
  confidence: 0.75
  location: src/lib/backup.ts:101
  claim: An imported custom tuning that has the name of a saved one but other strings is reported as added, yet cannot be chosen in the tuning picker.
  evidence: "`mergeBackup` matches tunings by strings only and keeps the imported name (backup.ts:101-109), while `TuningPicker.svelte:62` finds the chosen tuning by name and takes the first match. Reproduced on the production build: import a backup with `Mine` = C A D G B E, then one with `Mine` = D♭ A D G B E. Both report 'Added 0 favorites and 1 tuning.' and both options are listed, but choosing the second loads the first (session string 6 is C2, not D♭2). The picker's lookup by name predates this phase and saving two tunings under one name also triggers it, but moving tunings between devices makes it more likely. No data is lost. P2-07's Notes already mention this limit; the brief's Resolution and the user guide do not."
  fix: In TuningPicker, use the index in `all` (or the strings) as the option value instead of the name; or list it as a known limit in the TICKET-045 Resolution and REPORT.md.
- id: H2
  severity: nit
  confidence: 0.6
  location: e2e/export.spec.ts:211
  claim: The browser tests of the link and export tickets each build share links and the standard tuning by hand instead of sharing one helper.
  evidence: "`share.spec.ts` defines `hashOf` and `STANDARD`; `export.spec.ts` repeats the same `#v1=` + base64url expression and the same six-string literal inline in two tests. `.claude/factory.md` asks for browser tests 'in Playwright under `e2e/`, using `e2e/fixtures.ts`'. A change of the link format would need edits in three places."
  fix: Move `hashOf` and `STANDARD` to `e2e/fixtures.ts` and use them in both files.
