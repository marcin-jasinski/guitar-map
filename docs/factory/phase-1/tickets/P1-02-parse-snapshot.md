---
id: P1-02
title: Validate untrusted view snapshots with parseSnapshot
status: done
plan_tasks: [1.3]
decisions: [D01]
spec: []
worker: implementer
depends_on: []
size: M
issue:
commit: b65ec6f
fix_rounds: 0
---
## Goal
`src/lib/store.svelte.ts` exports a pure `parseSnapshot(raw: unknown): Snapshot | null`. It turns any
parsed JSON into a clean, valid view snapshot, or returns `null`; it never throws. Nothing in the UI
uses it yet: P1-03 does, and later phases reuse it for share links and backup files.

## Context
- `src/lib/store.svelte.ts` owns `Favorite`, `Content`, `ChordSlot`, `Display` and `LabelMode`. There is no
  validation today: `load()` casts. A view snapshot is currently typed inline as `Omit<Favorite, 'id' | 'name'>`
  in `Favorites.svelte`, `Progression.svelte`, `favoriteName` and `addFavorite`.
- `src/lib/theory.ts` owns `ROOTS` (the 17 names in the menus), `SCALES`, `CHORDS`, `LAST_FRET` (24), `Tuning`,
  `Pitch` and `FretWindow`. `LETTERS` and `accidentals()` are private there.
- `src/lib/progression.ts` owns `PROG_CAP` (32), `Key` (`tonality: 'major' | 'minor'`),
  `Deg` (`{ degree: 1–7, alter?: -1 | 1 }`) and `Chord` (`Deg & { quality; of?: Deg; pin?: (number | null)[] }`).
- App's `snapshot()` omits `window`, `labelMode` and `display` for a progression, and favorites saved before
  display modes existed lack `display`.

**Rules that bind this ticket**
- The brief `wayfinder/tickets/032-bug-fixes.md` is the project owner's settled decision; it beats the older
  specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite `TICKET-032 §N` where the reason is in the brief.
- No new runtime dependency, no backend. `Store.version` stays `1`; `SCALES` and `CHORDS` keys are never renamed.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server`
  `render`; browser behaviour in Playwright under `e2e/` with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries.
- Change an existing test only where named below; list each changed test in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`.
  If Chromium is missing: `npx playwright install chromium`.

## Decisions to apply
**Brief §3.** `Snapshot = Omit<Favorite, 'id' | 'name'>`. Validate everything:

| Part | Valid |
|---|---|
| `tuning.strings` | array of 4–8 pitches; `note` in `ROOTS`; `octave` integer 0–8 |
| `tuning.name` | absent or a string |
| scale | `root` in `ROOTS`; known scale; `degree` `null` or integer 1–7 |
| arpeggio | `root` in `ROOTS`; known chord type |
| chord | 1–3 slots; `root` in `SPELLED_ROOTS` (D01); known chord type; `bass` absent or integer 0–11 |
| progression | `key.root` in `ROOTS`; tonality `major` or `minor`; at most `PROG_CAP` chords; `step` integer inside the list |
| progression chord | `degree` integer 1–7; `alter` absent, -1 or 1; known quality; `of` absent or a valid `Deg`; `pin` see below |
| `window` | absent, or integer `width` 4–6 and integer `startFret` ≥ 0 with `startFret + width - 1 <= LAST_FRET` |
| `labelMode` | absent, or `names`, `degrees`, `intervals` |
| `display` | absent, or `mode` `position`/`octaves`/`whole`, `octaves` integer 1–3, `anchor` integer ≥ 0 (views clamp it) |

Details that are easy to get wrong:
- **Empty progression:** `chords: []` with `step: 0` is valid (removing the last chord produces it); any other step is not.
- **`undefined` means absent.** In memory `alter`, `of`, `pin`, `bass` and `tuning.name` may be present with the
  value `undefined`. Absent is valid; present but wrong is `null` for the whole snapshot.
- **Pins (question Q05, answered by brief §5):** check form only: 4–8 entries, each `null` or an integer fret
  0–`LAST_FRET`. Do not compare the pin with the snapshot's tuning. A stale pin is kept on purpose, because
  going back to the old tuning revives it; rejecting it would lose the session.
- **Untrusted input:** look names up with `Object.hasOwn(SCALES, x)` after a `typeof x === 'string'` check, never
  with `in` or `SCALES[x]`, which accept `constructor`. Use `Number.isInteger`, which rejects `NaN`, strings and fractions.
- **Output:** a new plain object holding only known fields. Drop unknown fields; do not return `raw` or parts of it by reference.

**D01 — known chord roots.** *Decision:* accept as a chord-slot root any name `spell()` can produce, checked
against a closed set of 84 names (7 letters × alteration -6..5) that `theory.ts` builds with its own
`accidentals()`. Accept only `ROOTS` for the key root, scale root, arpeggio root and tuning note names. Do
not respell anything in `playChord`. *Why:* "Open in the Chord tab" stores `chordRoot(...)`, raw `spell()`
output such as `C♭` or `E𝄫`, and "+ Add chord" copies slot 1's root on.
*Implementation notes:*
- `src/lib/theory.ts`, beside `ROOTS` (`LETTERS` and `accidentals` stay private):
  `export const SPELLED_ROOTS: ReadonlySet<string> = new Set(LETTERS.flatMap((l) => Array.from({ length: 12 }, (_, i) => l + accidentals(i - 6))));`
  with a comment saying it is the full range of `spell()`, and why a chord slot can hold such a name.
- In `parseSnapshot`: check `typeof root === 'string'`, then `SPELLED_ROOTS.has(root)` for all 1–3 chord slots
  and `ROOTS.includes(root)` everywhere else. Return the name unchanged.
- `CONTEXT.md`: one line saying a chord slot's root may be any spelled name, while the menus offer `ROOTS`.
- Known and out of scope: the Chord tab's root menu shows no selection for such a name.

## Acceptance criteria
- [x] AC1 (brief §3): `parseSnapshot` round-trips a snapshot of each content kind: scale, chord, arpeggio, progression.
- [x] AC2 (brief §3): it returns `null` for garbage, an unknown scale, 3 strings, 9 strings, an out-of-range
      window and a bad chord slot, and it never throws.
- [x] AC3 (brief §3): every other row of the table above has at least one rejection test, including
      `constructor` and `toString` as scale, chord type and quality.
- [x] AC4 (D01): chord slots rooted on `C♭`, `E𝄫` and `F♯♯♯` round-trip, at least one of them in slot 2 or 3. The chord
      roots `H`, `C#`, `''`, `C♯♯`, `C♯♭`, a run of 7 accidentals and a non-string give `null`; so does `C♭` as
      scale root, arpeggio root, key root and tuning note.
- [x] AC5 (D01): every `chordRoot` over `ROOTS` × tonality × degree × `alter` × `of` (including `of.alter`) is in `SPELLED_ROOTS`.
- [x] AC6 (Q05): a progression with a 6-entry pin on a 7-string tuning round-trips; a pin with 3 or 9 entries, or with
      a fret of -1, 25 or 1.5, gives `null`.
- [x] AC7: an empty progression at step 0, a snapshot without `window`/`labelMode`/`display`, and optional fields set
      to `undefined` are accepted; unknown fields are dropped; the result shares no object with the input.
- [x] AC8: `CONTEXT.md` names `Snapshot` and `parseSnapshot` in the `store.svelte.ts` row of the module map, and
      carries the D01 line on chord-slot roots.

## Test plan
- AC1–AC4, AC6, AC7: Vitest, `src/lib/store.test.ts`, table-driven. Start from a valid snapshot and break one field
  per case. Include `null`, `undefined`, a number, a string, `[]` and `{}` as garbage. Run round-trips on
  `JSON.parse(JSON.stringify(x))` too, since that is how stored data arrives.
- AC5: Vitest, `src/lib/progression.test.ts` (or `theory.test.ts`).
- AC8: read the diff.

No existing test should need a change.

## Files likely touched
- `src/lib/store.svelte.ts`, `src/lib/store.test.ts`
- `src/lib/theory.ts`
- `src/lib/progression.test.ts`
- `CONTEXT.md`

## Out of scope
- Reading or writing `guitar-map/session`, and any change to `App.svelte` (P1-03).
- Validating the existing `guitar-map/v1` store in `load()`.
- Share links, export, backup (Phase 2).
- Adding spelled roots to the root menus, or respelling chord names.
- Deciding whether a pin fits the tuning (P1-05).

## Notes
- Allowed local choice: replacing the inline `Omit<Favorite, 'id' | 'name'>` with `Snapshot` where it is already
  spelled out is fine, but not required.
- Decided: `Snapshot` replaces the inline type only inside `store.svelte.ts`; `Favorites.svelte` and `Progression.svelte` keep theirs, because the ticket needs no change there.
- Decided: absent optional fields are left out of the result rather than set to `undefined`, so it equals its own JSON round-trip.
- Existing tests changed: none (only imports extended in `store.test.ts` and `progression.test.ts`).
- AC1: `store.test.ts` "parseSnapshot round-trips: %s" (scale, arpeggio, chord, progression).
- AC2: `store.test.ts` "returns null for garbage" and "rejects a bad field" (scale, 3/9 strings, window, chord slot; a throw fails them).
- AC3: `store.test.ts` "rejects a bad field" (every table row, `constructor`/`toString`); limits accepted: "accepts a value at the limit" (tester).
- AC4: `store.test.ts` "chords on spelled roots", "rejects a bad field" (bad roots, `C♭` elsewhere), "keeps every spelled root" (tester).
- AC5: `progression.test.ts` "every chord root a progression can reach is a known spelled root".
- AC6: `store.test.ts` "progression with a stale pin", pin cases in "rejects a bad field", 4/8-entry pins in "at the limit" (tester).
- AC7: `store.test.ts` "empty progression", "no window, label mode or display", "undefined optional field", "drops unknown fields", "shares no object".
- AC8: read the diff: `CONTEXT.md` module-map row and "Chord-slot root" line.

### Deferred findings
- standards/S1 nit 0.7 src/lib/progression.test.ts:1: The working-tree copy of the edited test file has LF line endings while the other edited files have CRLF.
