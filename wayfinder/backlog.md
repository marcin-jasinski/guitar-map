# Backlog — standalone briefs

Small, decided work items that don't belong to a map: the way to done is already clear, so
hand one of these to an implementation agent as-is. Ruled out of scope of
[MAP-002](map-002.md) while charting it.

## B1 — Tone.js sample-based guitar tone

**Promoted to [TICKET-028](tickets/028-tonejs-guitar-tone.md)** so it shows up in the frontier
query. The brief's constraints moved there in full; nothing lives here any more.

## B2 — Download the current neck diagram

**Promoted to [TICKET-035](tickets/035-export-diagram.md)**, which holds the full brief.

## B4 — Slash chords on the progression tab

TICKET-029 put slash chords on the Chord tab only. In a progression they are real music —
descending bass lines, pedal points — but `Chord` there is `{ degree, quality, of? }`, a
Roman-numeral model with its own UI and rendering path and **no voicing search**, so none of
TICKET-029's machinery transfers. The bass would have to be a scale degree relative to the key,
not a semitone offset from the chord root, and the tab draws whole-neck pitch classes rather
than shapes, so "bass" would need a meaning there before any code is written. Read
[TICKET-030](tickets/030-slash-bass-spelling.md) first — the spelling question returns.

## B3 — Reset view to default

A button that returns the app to its startup state: default tuning, default content, default
fret window, default label mode, default display mode. The initial values already exist where
the app's state is created — reset means re-applying them, not inventing a new default set.
Leave favorites and saved custom tunings alone.
