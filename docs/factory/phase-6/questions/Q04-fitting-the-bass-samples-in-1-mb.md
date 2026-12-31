---
id: Q04
status: decided
decision: D04
impact: medium
blocks: [W09]
---
## Question
How do the bass samples get under 1 MB, given that five or six of the source's files are larger than that?
## Context
TICKET-043 asks for 5–6 notes covering about B0–G3, at most 1 MB in total. The source's MP3s are mono, 192 kbit/s and 10–19 s long. Sizes in kB:
C♯1 451, E1 451, G1 428, A♯1 406, C♯2 361, E2 316, G2 316, A♯2 316, C♯3 316, E3 249, G3 249. Six notes from C♯1 to G3, a tritone apart, take 2121 kB.
The files are long because the notes ring out; after 6 s they are about 11–28 dB quieter than after 0.1 s. The app rings a clicked note for 1.4 s and
a progression chord for 4 s at most (`MAX_RING` in `src/lib/transport.ts`). A note played above its sample runs out sooner: 3 semitones up,
6 s last 5 s; at C5, 17 semitones above G3, they last 2.2 s.
This machine has no `ffmpeg`, `lame` or `sox`; Python 3.13 and Node are there, and `lameenc` (an MP3 encoder) is on PyPI. The source also has WAV files.
CC-BY 3.0 allows changed copies if the change is stated.
## Known options
- A: Cut the original MP3s after about 6 s at a frame boundary, with a small script that copies whole frames. No encoder and no quality loss;
  6 notes take about 0.9 MB. The end is abrupt. Up to about B♭3 no note gets there within 4 s; a long chord note higher up could end with a click.
- B: Encode again from the WAV files at a lower bitrate, shortened and with a fade-out, using a tool installed outside the repository. Best size
  (6 notes well under 1 MB) and clean ends; needs a third-party encoder once.
- C: Ship fewer notes, unchanged. Only two or three files fit, so notes are stretched much further; breaks "5–6 notes".
- D: Ship 5–6 notes unchanged, about 1.5–2.1 MB; breaks "at most 1 MB".
## Constraints
- At most 1 MB, 5–6 notes, about B0–G3 (TICKET-043). MP3, as for the guitar, so that every browser can play it.
- No new dependency in `package.json`. `LICENSE.md` says what was changed.
- A chord that rings for 4 s on a bass must not end in an audible click.
