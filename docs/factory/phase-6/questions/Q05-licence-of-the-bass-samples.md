---
id: Q05
status: answered
impact: high
blocks: [W09]
answered_by: wayfinder/tickets/043-bass-support.md#what-to-build
---
## Question
May the bass samples be redistributed with the app, and what happens if not?
## Context
The brief decides both cases: ship them if the licence at the source allows redistribution, otherwise use the fallback. Checked by the planner on 2026-12-28:
- `LICENSE.md` of nbrosowsky/tonejs-instruments: code under MIT, "SAMPLES RELEASED UNDER CC-BY 3.0". Its `README.md` says the same.
- Its `sample-source-info.txt`: "bass - Karoryfer", with a link to karoryfer.com.
- Karoryfer's page of free samples (karoryfer-samples.myshopify.com/pages/free-samples): "All our free sample libraries are under a Creative Commons
  Zero license. Older downloads may include a less permissive license, but we changed that and now they are all CC0." The project does
  not say which Karoryfer library it used, so this supports the licence but does not replace it.
- The files download without trouble from `samples/bass-electric/` on the `master` branch.
## Known options
- A: Licensed path: ship under CC-BY 3.0 with attribution.
- B: Fallback: tunings and `instrumentFor` only, guitar sampler for the bass, said prominently in the Resolution.
## Constraints
- Take path A, and check the licence again when the files are taken. Any doubt then means path B.
- `LICENSE.md` credits Karoryfer Samples and tonejs-instruments, links the licence and names the changes. Do not copy the VCSL credit of the guitar.
- The manual check of the brief stays with the human; list it in `REPORT.md`.
