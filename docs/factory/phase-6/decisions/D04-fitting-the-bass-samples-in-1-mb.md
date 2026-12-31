---
id: D04
question: Q04
status: decided
method: unanimous
class: local
votes: { pragmatist: E2, architect: E2, skeptic: E2 }
vote_changes: { pragmatist: E1->E2, architect: B->E2 }
models: { pragmatist: sonnet, architect: sonnet, skeptic: sonnet, judge: opus }
tallies: [docs/factory/phase-6/ballots/Q04.r1.tally.md, docs/factory/phase-6/ballots/Q04.r2.tally.md]
adr:
---
## Decision
Use E2, with G3 kept long: ship six notes, C♯1, G1, C♯2, G2, C♯3 and G3, made from the source's MP3s by copying whole frames and fading the end
through each granule's `global_gain`. Nothing is encoded again and nothing is installed.

| Note | File | Frames kept | Length | Bytes |
|---|---|---|---|---|
| C♯1, G1, C♯2, G2, C♯3 | `Cs1.mp3`, `G1.mp3`, `Cs2.mp3`, `G2.mp3`, `Cs3.mp3` | first 230 | 6.01 s | 143,980 each |
| G3 | `G3.mp3` | first 393 of 397 | 10.27 s | 246,018 |

Every file fades over its last 57 frames (114 granules, 1.5 s). ID3 tags are dropped. The total is 965,918 B.

The skeptic's amendment is **part of the decision**, with one correction by the judge: G3 is not cut to 6 s, but it loses its last 4 frames,
because the source file has a loud click there.

"1 MB" means 1,000,000 bytes, the stricter reading, for the whole folder including `LICENSE.md`. That leaves 34,082 B for `LICENSE.md`;
the guitar's has 881 B.
## Why
- Every end is faded in the file itself, so no tuning, pitch or ring can end in a click. Measured: the last 100 ms are at -84 dB or lower.
- It meets TICKET-043 as written: six notes within "about B0–G3", at most 1 MB, no dependency, no change to playback code for the fade.
- Up to the fade the sound is the source's own: the decoded samples are identical.
- G3 serves every note from E3 up; the other files are played at most 2 semitones up and last over 5 s. So only G3 needs the length.
  With it C5, the top of the 6-string preset, lasts 3.85 s instead of 2.25 s, for 102 kB of spare budget. This answers the one weakness
  that both other ballots name in E2.
- The source's `G3.mp3` has a pulse at 0.68 of full scale about 28 ms before its end. Cutting 4 frames removes it.
## Rejected
- B (encode again from WAV): also correct, but runs a downloaded binary once, lowers the bitrate with no gate to judge it, and lasts no longer at C5 (3.75 s).
- E1 (plain cuts, A♯3 whole): on a custom bass F♯5 reaches the end of A♯3 after 3.27 s, and that file has the same loud click at its end.
- E2 with G3 cut at 6 s: valid, but chords high on the neck stop early while the budget is unused.
- A, C, D: a click in long chords; too few notes; over 1 MB.
## Dissent
None on E2; the pragmatist and the architect did not see the amendment. Risk to watch: nobody has listened to the files. On a custom bass with
a string above C3 the highest notes still stop before 4 s (F♯5 after 2.72 s), silently. If the files sound wrong, B is the way back; only the
MP3s and `LICENSE.md` would change.
## Implementation notes
This applies only on the licensed path of Q05. Check the licence at the source again first; any doubt means the fallback and no files.

**Produce** (W09). Download the six files from
`https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples/bass-electric/<name>.mp3` to a temporary folder outside the
repository. Run this once with Python 3, standard library only (`src` and `out` are folders):

```python
import sys
src, out = sys.argv[1:]
for n in 'Cs1 G1 Cs2 G2 Cs3 G3'.split():
    d = open(f'{src}/{n}.mp3', 'rb').read()
    assert d[:3] == b'ID3'
    i = 10 + (d[6] << 21 | d[7] << 14 | d[8] << 7 | d[9])   # skip the tag
    frames = []
    while i < len(d):  # MPEG1 Layer III, no CRC, 192 kbit/s, 44.1 kHz, mono
        assert d[i:i+2] == b'\xff\xfb' and d[i+2] & 0xfc == 0xb0 and d[i+3] >> 6 == 3
        size = 626 + (d[i+2] >> 1 & 1)
        assert i + size <= len(d)
        frames.append(bytearray(d[i:i+size])); i += size
    frames = frames[:393 if n == 'G3' else 230]
    for k, f in enumerate(frames):
        for g in (0, 1):
            left = 2 * len(frames) - (2 * k + g)            # granules left, this one included
            if left > 114: continue
            shift = len(f) * 8 - (32 + 18 + 59 * g + 21) - 8   # global_gain, 8 bits, 1.5 dB a step
            v = int.from_bytes(f, 'big'); gain = v >> shift & 255
            new = max(0, gain - round(40 * (1 - (left - 1) / 114)))
            f[:] = (v + ((new - gain) << shift)).to_bytes(len(f), 'big')
    open(f'{out}/{n}.mp3', 'wb').write(b''.join(frames))
```

**Expected SHA-256** of the results, from the judge's run on 2026-12-31:
- `Cs1.mp3` 2fbf310f5b68543d7d199f707d7e38935d997415e5d66d8fb5c6793ea20986e5
- `G1.mp3` 151351084f5a07bef22a32e33b5c67639074721bf50cef8d7da0404d980c1670
- `Cs2.mp3` 2732f42741fd43bc2e889c6dd10cc7fa32ddd4594ea1ed019dc37829582adb6a
- `G2.mp3` fac45ccb81b71dbd7ff0e3f9af28444b20c33aa29165399d0623bf41e3d959a3
- `Cs3.mp3` 712f42abe92e691ca74f6ab88fa1e214a68dd989160ea377632fecd914dea868
- `G3.mp3` 6c0bed4d0467fd7112f7a1abddda0e2fe59807ce23541cf7c5a3d965b772e01c

If a hash differs, the source file has changed or the script was altered: find out which before committing.

**Commit** only `public/samples/bass-electric/` with the six MP3s and `LICENSE.md`. Do not commit the script or the source files.

**`LICENSE.md`**: credit, licence link and wording as Q05 decides, plus the changes: "Shortened by dropping whole MP3 frames: the first 230 frames
(about 6 s) of C♯1, G1, C♯2, G2 and C♯3, and the first 393 (about 10.3 s) of G3. The last 114 granules (1.5 s) are faded by lowering
`global_gain` by up to 40 steps, linearly. ID3 tags removed. Not re-encoded." Add that G3 is longer on purpose, because it serves every higher note.

**Verify by command** and record the output in the ticket:
- Six MP3s; the whole folder, `LICENSE.md` included, is at most 1,000,000 bytes; the hashes match.
- Each file decodes in the repo's Chromium (`decodeAudioData`) to 6.01 s, G3 to 10.27 s, and the peak of the last **100 ms** is below 0.005.
  Checking only the last 5 ms would miss the source's click.
- No automated test is required for this; TICKET-043 accepts proof by a command.

**Sampler map** (W10, `src/lib/audio.svelte.ts`), base URL `${import.meta.env.BASE_URL}samples/bass-electric/`:
`{ 'C#1': 'Cs1.mp3', G1: 'G1.mp3', 'C#2': 'Cs2.mp3', G2: 'G2.mp3', 'C#3': 'Cs3.mp3', G3: 'G3.mp3' }`. The file names have no `#`.
Put a short comment beside it saying why G3 is the long file.

**Manual check for `REPORT.md`**: listen to one note from each file, and to a slow 4 s chord high on the top strings of the 6-string bass.
