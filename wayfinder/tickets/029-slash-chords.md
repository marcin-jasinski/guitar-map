---
id: TICKET-029
title: Slash chords on the Chord tab
label: wayfinder:task
status: closed
assignee: Marcin
blocked_by: []
map: null
---

The spelling decision this builds on is [TICKET-030](030-slash-bass-spelling.md); the vocabulary
is the `Slash chord` glossary entry in [`CONTEXT.md`](../../CONTEXT.md).

## What to build

A checkbox on the Chord tab that adds a **bass** to the chord and restricts the voicing stepper
to shapes with that note on the bottom — `C/E`, `E♭/F`.

```
[root ▾] [type ▾] [▶]
☑ Slash chord — bass note
[ F — 2 ▾ ]
```

**Arbitrary bass, not inversions-only.** The bass is any of 12 semitone offsets above the root,
spelled per [TICKET-030](030-slash-bass-spelling.md).
When it lands on a chord tone you get an inversion for free; when it doesn't you get a fourth
pitch class. One mechanism, not two.

**Single slot only.** `board()` runs the voicing search only at `slots.length === 1`; an overlay
draws pitch classes in a sliding window, so there is no bottom for a bass to be. A bass set
before a second chord is added is kept on the slot and ignored, and returns when you drop back
to one.

**Bass-is-lowest is a hard filter, not a score.** That is the entire content of the chord: a
preference would let `chordVoicings()` — which keeps one best shape per window — hand back plain
shapes while the heading says otherwise. The root stays hard-required; `ROOT_IN_BASS` is not
applied when a bass is set, since the bottom note is already pinned.

**Marked with a badge, not a colour.** `Dot.badge` is already implemented and idle on this tab
(only the overlay uses it), so the bass costs no new rendering. A chord tone in the bass keeps
its role colour and gains the `B`, saying both things at once; a foreign bass draws as
`--c-ext`. Marking is pitch-class level like every other cue here — all E's badge, not only the
lowest one.

**Stored as a semitone offset, not a name.** A stored name goes stale the moment the root
changes; an offset re-spells itself and keeps the inversion.

## Acceptance criteria

- [x] Checkbox on the Chord tab, visible only at one slot, defaulting to first inversion
- [x] 12 bass options spelled off the root, chord tones keeping the chord's own spelling
- [x] Every shape in the stepper has the bass as its lowest sounding note
- [x] The symbol reads `E♭/F` in the heading, the play button's label and the favorite name
- [x] A foreign bass is heard as well as seen
- [x] Zero reachable shapes says so, and hides the stepper
- [x] Favorites carry the bass; favorites saved before this load unchanged
- [x] Nothing added to the Arpeggio or Progression tabs

## Resolution

[`theory.ts`](../../src/lib/theory.ts) gained `BASS_LETTER_STEPS`, `bassOptions(root, chord)`
and `defaultBass(chord)`; `chordSymbol` took an optional `bass` offset.
[`ChordSlot`](../../src/lib/store.svelte.ts) gained `bass?: number`, passed through
`describeContent` only at one slot. In [`view.ts`](../../src/lib/view.ts), `noteMap` badges the
bass, and `bassPc` threads through `board` → `chordVoicings` → `voicing`, where it is a `return`
and not a bonus. [`App.svelte`](../../src/App.svelte) holds the checkbox, the bass select and the
`noShapes` empty state.

Two bugs fixed en route, both found while tracing the change:

- `chordVoicing()` filtered playback cells by `chordNotes()`, so a **foreign bass was drawn and
  never heard** — you would see `E♭/F` and the strum would sound plain `E♭`. It now takes the
  bass. The tempting alternative (pass `dots` in and delete the re-derivation) breaks the
  overlay's per-slot strum, which needs to isolate one chord out of a shared cell set.
- `board()`'s empty-voicing fallback returned a `Board` **without `ghosts`**, which the type
  declares non-optional. Pre-existing; this feature is the first thing that reaches it often.

`voicing()` now takes the lowest note **by pitch** rather than by string index. Those agree in
every preset tuning, but `tuningWarnings()` only *warns* about non-ascending custom tunings, so
they can diverge — this also corrects the pre-existing `ROOT_IN_BASS` bonus in that case.

Two self-checks in [`view.test.ts`](../../src/lib/view.test.ts): the bass-is-lowest invariant
across every shape of four chords (chord-tone and foreign basses both), and one that the foreign
bass survives into playback — a silent failure otherwise. 115 tests green (113 before),
`svelte-check` clean at 0 errors, build succeeds.

Not built, deliberately: no slash chords on the Arpeggio tab (no voicing for a bass to be the
bottom of) and none on the Progression tab (a separate Roman-numeral model — see
[B4](../backlog.md)). Unreachable basses are not greyed out; that would mean running the full
20-window brute-force search twelve times per render to disable a case the empty state already
explains.
