---
id: P3-01
title: Add tempo, meter and chord lengths to the progression data
status: ready
plan_tasks: [3.1]
decisions: []
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit:
fix_rounds: 0
---
## Goal
A progression can hold a tempo, a meter and a length for each chord. The session, favorites, links and backups keep these
values, and refuse invalid ones. Nothing shows or uses them yet; later tickets do.

## Context
- `src/lib/progression.ts` defines `Chord` (`degree`, `alter?`, `quality`, `of?`, `pin?`) and `PROG_CAP`.
- `src/lib/store.svelte.ts` defines `Content`; its progression variant is `{ kind, key, chords, step }`. `parseContent` and
  `parseChordEntry` copy known fields only, so a new field is dropped until it is added there.
- The session, link opening (`share.ts`) and backup import (`backup.ts`) all read views through `parseSnapshot`. Saving copies
  the whole content, so writing needs no change.
- `viewKey` in `backup.ts` compares the parsed views as JSON to find favorites that are already saved.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/033-tempo-metronome.md` is the project owner's settled decision; it beats the older specs under
  `wayfinder/guitar-map/` (such as "No duration" in `progressions-spec.md` §1). Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-033` where the reason is in the brief.
- No new runtime dependency, no backend, no new audio file. `Store.version` stays `1`; new stored fields are optional; `SCALES` and `CHORDS`
  keys are never renamed.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM), with all timing rules in `src/lib/transport.test.ts`; component markup through `svelte/server` `render`;
  browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket deliberately changes the behaviour it pins, and name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
No decision record. **The brief decides:**
- `Chord.beats?: number`, integer 1–16, default 4.
- On the progression content: `bpm?: number`, integer 40–240, default 100; `beatsPerBar?: 2 | 3 | 4 | 6`, default 4.

**Q07 (answered by the brief):** a chord without `beats` lasts 4 beats in every meter; the default does not follow `beatsPerBar`. Presets
hold no tempo, meter or lengths.

**Q08 (answered by `parseSnapshot`):** a value out of range makes `parseSnapshot` return `null` for the whole view, as for every other field.
It does not clamp. An absent or `undefined` field is valid.

Implementation notes:
- Leave absent fields absent in the result; do not fill in defaults. Otherwise old favorites stop matching their own backups.
- Export the limits and defaults once from `progression.ts` (suggested: `MIN_BPM`, `MAX_BPM`, `DEFAULT_BPM`, `BEATS_PER_BAR`,
  `DEFAULT_BEATS_PER_BAR`, `MAX_BEATS`, `DEFAULT_BEATS`). `planLap`, the controls and the scale tabs use them later.
- `isOneOf` in `store.svelte.ts` takes strings only; `beatsPerBar` is a number.

## Acceptance criteria
- [ ] AC1 (TICKET-033): `parseSnapshot` keeps valid `bpm`, `beatsPerBar` and `beats`, at both ends of each range and for each of the four meters.
- [ ] AC2 (TICKET-033): `parseSnapshot` returns `null` for `bpm` 39, 241, 99.5, `'100'` and `null`; `beatsPerBar` 0, 1, 5, 7, `'4'` and `null`;
      `beats` 0, 17, 1.5, `'4'` and `null`.
- [ ] AC3 (TICKET-033): a favorite, link or session without the fields still loads, and the parsed result does not have them.
- [ ] AC4 (TICKET-033): a view with all three fields survives a link round trip and a backup round trip unchanged, and importing that
      backup twice adds nothing the second time.
- [ ] AC5: `Store.version` is still `1`.
- [ ] AC6: the `Content` entry in `CONTEXT.md` names the three optional fields with their defaults.
- [ ] AC7 (brief, "Done when"): `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- Vitest, `src/lib/store.test.ts`: extend the existing `test.each` tables. AC1 in the "value at the limit" and round-trip tables, AC2 in the
  "rejects a bad field" table, AC3 in "reads an undefined optional field as absent".
- AC4: add a view with the fields to `VIEWS` in `src/lib/share.test.ts` and to `FULL_STORE` in `src/lib/backup.test.ts`.
- AC5: an existing test in `store.test.ts` pins it. AC6: read the diff. AC7: run the gate.

## Files likely touched
- `src/lib/progression.ts`, `src/lib/store.svelte.ts`
- `src/lib/store.test.ts`, `src/lib/share.test.ts`, `src/lib/backup.test.ts`
- `CONTEXT.md`

## Out of scope
- `planLap`, playback, controls, and the user guide (nothing is visible yet).
- Tempo in favorite names, or tempo and lengths in `PRESET_PROGRESSIONS`.
- Ticking task 3.1 in `docs/plan.md`: P3-02 completes it.

## Notes
