---
id: TICKET-030
title: How a slash chord's bass is spelled
label: wayfinder:grilling
status: closed
assignee: Marcin
blocked_by: []
map: null
---

Extends [TICKET-002](002-content-scope.md)'s spelling rule (spec §2) to a new case. No map owns
it — the decision was found while grilling [TICKET-029](029-slash-chords.md), which builds it.

## Question

TICKET-002 settled the spelling engine: spell each degree by letter first, accidental from the
semitone, and **double accidentals render faithfully — no respelling pass**. That is why `C°7`
renders its seventh as `B𝄫` rather than quietly prettifying it to `A`.

That rule was written for **derived** tones — notes the engine computes from a formula. A slash
chord's bass is different in kind: it is a name the **user picks from a dropdown**, and what they
are picking is how the chord gets written on a chart. Chart convention and strict spelling
disagree for sharp roots, so the policy has to be extended deliberately rather than by default.

The request that prompted this asked, literally, for `D♯/F`.

## Resolution

The bass is spelled strictly, off the chord root, using a fixed chromatic map from semitone
offset to letter step:

```
[0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6]
```

Two semitones is therefore a **2nd**, never a diminished 3rd — `D♯` + 2 spells `E♯`.

**The requested `D♯/F` is not what the app shows.** It shows `D♯/E♯`. That is the honest cost,
accepted with eyes open.

**Flat roots are exact.** `spell('E♭', 2, 1)` → `F`, so `E♭/F` — which is how anyone would
actually write that chord — comes out right. `D♯` is an unusual root to voice in; the picker
offers both spellings of every black key (TICKET-002's 17 roots), so the good spelling is always
one click away.

**Interval labels stay clean.** Because the letter steps are fixed by the map, every bass reads
as a single accidental — `R ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7` — so the `intervals` label mode needs no
carve-out for the bass dot. Forcing `F` over `D♯` would have meant letter step 2, whose interval
name is `𝄫3`.

**Sharp-heavy roots produce spellings nobody writes.** `D♯` with a major-7th bass is `C𝄪`. Same
trade TICKET-002 already made, applied to a wider surface — the dropdown now *offers* these,
where before they only appeared as computed chord tones.

### Rejected

- **Chart-friendly respelling** — respell the bass to its common name, giving `D♯/F` and `C♯/F`.
  Breaks the letter-first rule for one field, and the `intervals` label mode then needs its own
  special case for that dot. Worth reopening only if the sharp-root spellings bite real use, in
  which case the respell belongs in the bass name alone, never in `spell()`.
- **Reuse the 17 `ROOTS`** — the same list the root pickers use. Cannot spell `E♯`, so `C♯`
  major's own third is unreachable as a bass; offers `D♯` and `E♭` as two options for one bass
  note, which is meaningless once the note is defined relative to a chord; and yields no interval
  name, so the labels would have to be derived a second way.

## Refinement — chord tones keep the chord's own spelling

Surfaced while assembling the build, and resolved before any code was written: a pitch class the
chord **already owns** keeps the chord's own spelling. The map and the chord formulas agree for
12 of the 16 chord types; they diverge on the altered-fifth chords, where the chord's spelling
wins:

| Chord | Chord tone spells | Bare map would say |
|---|---|---|
| `C°` 5th | `G♭` | `F♯` |
| `C+` 5th | `G♯` | `A♭` |
| `Cm7♭5` 5th | `G♭` | `F♯` |
| `C°7` 7th | `B𝄫` | `A` |

Without this, `C°7`'s dropdown would read `A` while the dot beside it on the neck read `B𝄫` —
the same note, two names, on screen at once.

Verified against the shipped engine: `bassOptions('C', 'dim7')[9].name === 'B𝄫'`,
`bassOptions('C', 'aug')[8].name === 'G♯'`, `chordSymbol('E♭', 'major', 2) === 'E♭/F'`,
`chordSymbol('D♯', 'major', 2) === 'D♯/E♯'`.
