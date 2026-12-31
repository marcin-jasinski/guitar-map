---
id: P6-10
title: Check the licence of the bass samples and add them in under 1 MB
status: done
plan_tasks: [6.6]
decisions: [D04]
spec: []
worker: implementer
depends_on: []
size: S
issue:
commit: b2d3757
fix_rounds: 0
---
## Goal
The licence of the bass samples is checked at its source. If it allows redistribution, six samples and their `LICENSE.md` are in `public/samples/bass-electric/`, at most 1 MB together. If there is any doubt, no file is committed and the fallback applies. Nothing uses the files yet.

## Context
Brief: `wayfinder/tickets/043-bass-support.md`.
- `public/samples/guitar-acoustic/` holds the guitar's eight MP3s and a `LICENSE.md`, the model for the new one.
- The source is the `bass-electric` set of `https://github.com/nbrosowsky/tonejs-instruments`, branch `master`. Its files are 10–19 s long, so five or six of them are over 1 MB; D04 says how to shorten them.
- This machine has Python 3 and Node, but no `ffmpeg`, `lame` or `sox`.

**Rules that bind this ticket**
- The brief is the project owner's settled decision and beats the older specs under `wayfinder/guitar-map/`. Do not reopen it. There are no ADRs.
- Use the vocabulary of `CONTEXT.md`. Code comments cite the brief (`TICKET-0NN`) where the reason is there.
- No new runtime dependency, no backend. `Store.version` stays `1`; new stored fields are optional; keys of `SCALES` and `CHORDS` are never renamed.
- Shapes are computed from intervals and tunings, never authored per tuning.
- Every note dot keeps its text label and ARIA label; nothing is told by colour alone.
- Pure logic is tested in Vitest beside the module (no DOM); component markup through `svelte/server` `render`; browser behaviour in Playwright under `e2e/`
  with `e2e/fixtures.ts`. Wait on conditions, never on time; no retries; keep the browser suite small.
- Change an existing test only where this ticket names it; name each one in Notes with the reason.
- Code, UI text and docs are in English.
- Gate (run in the Bash tool, not PowerShell): `npm run check && npm test && npm run test:e2e`. If Chromium is missing: `npx playwright install chromium`.
- Line numbers below are from before the phase and may have shifted.

## Decisions to apply
**Brief**
- Take 5–6 notes covering about B0–G3, at most 1 MB in total, under `public/samples/bass-electric/`, with a `LICENSE.md` like the guitar's.
- **Verify the licence at the source first.** It must allow redistribution. If it does not, or the files cannot be downloaded, ship the tunings and `instrumentFor`, keep the guitar sampler for bass, and say so prominently in the Resolution. Never commit samples of unclear licence.

**Q05, the licence** (answered by the brief). **Step 1: verify this evidence again, before any file is committed.** It was seen on 2026-12-28:
- `LICENSE.md` of nbrosowsky/tonejs-instruments: code under MIT, "SAMPLES RELEASED UNDER CC-BY 3.0". Its `README.md` says the same.
- Its `sample-source-info.txt`: "bass - Karoryfer", with a link to karoryfer.com.
- `karoryfer-samples.myshopify.com/pages/free-samples`: "All our free sample libraries are under a Creative Commons Zero license. Older downloads may include a less permissive license, but we changed that and now they are all CC0." The project does not say which Karoryfer library it used, so this supports the licence but does not replace it.
- Record in Notes what you read, where and when. If a page is gone, says something else or leaves any doubt, take the **fallback**: commit no samples, write why in Notes under "FALLBACK", and stop. P6-11 then follows its fallback path.
- `LICENSE.md` credits Karoryfer Samples and tonejs-instruments, links the licence (CC-BY 3.0) and names the changes. Do not copy the VCSL credit of the guitar.

**D04, the files** (`docs/factory/phase-6/decisions/D04-…md`). Six notes, made from the source's MP3s by copying whole frames and fading the end through each granule's `global_gain`. Nothing is encoded again and nothing is installed.

| Note | File | Frames kept | Length | Bytes |
|---|---|---|---|---|
| C♯1, G1, C♯2, G2, C♯3 | `Cs1.mp3`, `G1.mp3`, `Cs2.mp3`, `G2.mp3`, `Cs3.mp3` | first 230 | 6.01 s | 143,980 each |
| G3 | `G3.mp3` | first 393 of 397 | 10.27 s | 246,018 |

Every file fades over its last 57 frames (114 granules, 1.5 s). ID3 tags are dropped. The total is 965,918 B. "1 MB" means 1,000,000 bytes for the whole folder, `LICENSE.md` included.

**Step 2: produce.** Download the six files from `https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/samples/bass-electric/<name>.mp3` to a new temporary folder outside the repository. Make an empty output folder. Save this script in a third folder and run it once with `python -I <script> <src> <out>`:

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

Expected SHA-256 of the results:
- `Cs1.mp3` 2fbf310f5b68543d7d199f707d7e38935d997415e5d66d8fb5c6793ea20986e5
- `G1.mp3` 151351084f5a07bef22a32e33b5c67639074721bf50cef8d7da0404d980c1670
- `Cs2.mp3` 2732f42741fd43bc2e889c6dd10cc7fa32ddd4594ea1ed019dc37829582adb6a
- `G2.mp3` fac45ccb81b71dbd7ff0e3f9af28444b20c33aa29165399d0623bf41e3d959a3
- `Cs3.mp3` 712f42abe92e691ca74f6ab88fa1e214a68dd989160ea377632fecd914dea868
- `G3.mp3` 6c0bed4d0467fd7112f7a1abddda0e2fe59807ce23541cf7c5a3d965b772e01c

If a hash differs, the source file has changed or the script was altered: find out which before committing.

**Step 3: `LICENSE.md`** has the credit and licence as above, and the changes: "Shortened by dropping whole MP3 frames: the first 230 frames (about 6 s) of C♯1, G1, C♯2, G2 and C♯3, and the first 393 (about 10.3 s) of G3. The last 114 granules (1.5 s) are faded by lowering `global_gain` by up to 40 steps, linearly. ID3 tags removed. Not re-encoded." Add that G3 is longer on purpose, because it serves every higher note.

## Acceptance criteria
AC1 always applies; AC2–AC5 on the licensed path, AC6 on the fallback.
- [x] AC1 (Q05): Notes record the licence evidence as read again at the source, with addresses and the date, and which path follows.
- [x] AC2 (TICKET-043, D04): `public/samples/bass-electric/` holds exactly the six MP3s of the table and `LICENSE.md`. The hashes match, and the folder is at most 1,000,000 bytes.
- [x] AC3 (D04): each file decodes in the repo's Chromium (`decodeAudioData`) to 6.01 s, and G3 to 10.27 s. The peak of the last 100 ms is below 0.005.
- [x] AC4 (TICKET-043, Q05): `LICENSE.md` names Karoryfer Samples, tonejs-instruments, CC-BY 3.0 with its link, and the changes. It does not name VCSL.
- [x] AC5 (D04): the script and the source files are not in the repository.
- [x] AC6 (TICKET-043): on the fallback no sample is in the repository, and Notes say why.
- [x] AC7: `npm run check`, `npm test` and `npm run test:e2e` all pass.

## Test plan
- AC2, AC3: by command, with the output recorded in Notes; TICKET-043 accepts proof by a command, so add no automated test. For AC3 use a throwaway script outside the repository that starts the Chromium of the repo's Playwright. Check the last **100 ms**: the source's G3 has a loud click about 28 ms before its end, which a check of the last 5 ms would miss.
- AC4–AC6: read the diff.

## Files likely touched
- `public/samples/bass-electric/` (new): `Cs1.mp3`, `G1.mp3`, `Cs2.mp3`, `G2.mp3`, `Cs3.mp3`, `G3.mp3`, `LICENSE.md`

## Out of scope
- Loading or playing the samples, and the docs about them (P6-11).
- Another source, another encoder or other notes.
- `public/samples/guitar-acoustic/`: leave its `LICENSE.md` as it is, see Notes.

## Notes
**Manual checks, for `REPORT.md`** (not acceptance criteria; never tick them, fail or park the ticket for them)
- A human checks the licence at the source (TICKET-043).
- A human listens to one note from each file. Nobody has listened to them yet. If they sound wrong, option B of D04 (encoding again from WAV) is the way back.

**To name in `REPORT.md`**: `public/samples/guitar-acoustic/LICENSE.md` credits VCSL, but the source's `sample-source-info.txt` says "guitar ac - Iowa". This is older than the phase and is not changed here.

**Licence evidence, read again on 2026-12-31 (AC1). Path taken: licensed.**
- `https://raw.githubusercontent.com/nbrosowsky/tonejs-instruments/master/LICENSE.md`: MIT text, then "SAMPLES RELEASED UNDER [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/)".
- `README.md` there: "Code: MIT License (see LICENSE.md)", "Samples: [CC-by 3.0](https://creativecommons.org/licenses/by/3.0/)".
- `sample-source-info.txt` there: "bass        - Karoryfer", link `https://www.karoryfer.com/karoryfer-samples` (it now redirects to `https://shop.karoryfer.com/`).
- `https://karoryfer-samples.myshopify.com/pages/free-samples` (now redirects to `https://shop.karoryfer.com/pages/free-samples`): "All our free sample libraries are under a Creative Commons Zero license. Older downloads may include a less permissive license, but we changed that and now they are all CC0. Only Marie Ork has a different license, as she uses a different technology which uses monolithic voice bank files which cannot be open sourced." The last sentence is not in Q05; it is about a voice bank, not a bass.
- Extra check, which library it is: very likely Karoryfer's free **Pastabass**, "spaghetti" set. All 17 notes of the source are there, labelled one octave higher, and all 17 WAV sizes differ by the same 6,808–6,810 bytes; the sample counts of the two notes opened (C♯1, G3) are equal. This is an inference: none of the 9 "spaghetti" takes compared for each of those two notes was the same recording. `https://github.com/sfzinstruments/karoryfer.pastabass`: `LICENSE` is "CC0 1.0 Universal"; `readme.txt` says "Free download, open source and royalty-free for all commercial and non-commercial use, including conversion into other sampler formats and redistribution as part of larger sample libraries."

**Proof by command (AC2, AC3), 2026-12-31**
- All six SHA-256 hashes match the ticket. Seven files, 967,071 bytes with `LICENSE.md`.
- Playwright's Chromium, `decodeAudioData`, length / peak of the last 100 ms: Cs1 6.008 s / 0.000145; G1 6.008 / 0.000119; Cs2 6.008 / 0.000102; G2 6.008 / 0.000110; Cs3 6.008 / 0.000075; G3 10.266 / 0.000003.
- Decided: `LICENSE.md` does not name Pastabass, because the source project does not name it and the match is inferred.

**AC mapping, tester round 1 (2026-12-31).** No automated test, as the test plan says; no test code added. All proved by command.
- AC1: the three source files and the Karoryfer free-samples page fetched again; the quoted wording is there. The Pastabass check was not repeated.
- AC2: folder listing (six MP3s and `LICENSE.md`), `sha256sum` matches, 967,071 bytes; the ticket's script on freshly downloaded sources gives byte-identical files.
- AC3: Chromium `decodeAudioData`: 6.008 s (G3 10.266 s), last 100 ms peak at most 0.000145; the samples equal the source's up to the fade.
- AC4: read of `LICENSE.md`: both credits, CC-BY 3.0 link and changes present, no VCSL.
- AC5: no `.py` or `.wav` file outside `node_modules`; the committed MP3s are the shortened ones, not the sources.
- AC6: not applicable (licensed path).
- AC7: gate exit 0, 1147 unit and 73 browser tests (`.tmp/P6-10.r1.*.log`).
