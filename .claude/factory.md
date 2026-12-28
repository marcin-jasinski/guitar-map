---
# Dark factory config for Guitar Map. Paths are relative to the repository root.

plan: docs/plan.md                 # dark-factory-plan/1; a unit is done when its heading reads "## [x]"
spec: ""                           # none: the briefs the plan names (wayfinder/tickets/032-045) are the specification
unit_kind: phase
next_unit_hint: "first '## [ ] Phase N' heading in the plan"
read_first:
  - CLAUDE.md
  - CONTEXT.md
docs_to_update:
  - docs/plan.md
  - docs/USER_GUIDE.md
  - CONTEXT.md
  - README.md
adr_dir: ""                        # decisions live in wayfinder/ tickets and in the run directory, not in ADRs
run_dir: docs/factory

git:
  integration_branch: develop
  protected_branches: [master, main]
  phase_branch: "factory/{run_id}"
  push: false                      # local only; to change: push develop first, then set true
  park_mode: branch
commit_format: "feat({scope}): {ticket} {title}"
ignore_dirty: []

commands:
  fast: "npm test"
  gate: "npm run check && npm test && npm run test:e2e"   # test:e2e builds the app first
  extra_gates: []

simulation:                        # no personas or scenarios in this repository; browser tests are part of the gate
  enabled: false

quality_checks: []

release:
  enabled: false

project:
  max_units: 5
  pause_on: [blocker, parked, judge_adr, acceptance_findings, operations]

review:
  lenses: [correctness, standards, spec-security]
  blocker_min_confidence: 0.5
  major_min_confidence: 0.7

limits:
  max_fix_rounds: 3
  decisions_per_ticket: 2
  parallel_agents: 6
  max_agent_calls: 300
  max_continuations: 40
  max_stalled_continuations: 5

models:
  planner: opus
  ticket-writer: opus
  judge: opus
  solver: { high: opus, medium: sonnet, low: sonnet }
  reviewer: { correctness: opus, spec-security: opus, holistic: opus, standards: sonnet }
  implementer: inherit
  fixer: inherit
  tester: sonnet
  scribe: sonnet
  bootstrapper: inherit
  simulator: sonnet
  replanner: opus

tracker:
  github: false                    # true mirrors runs to GitHub Issues
  label: factory
  labels: { ready: ready-for-agent, human: ready-for-human }

standards_map:
  "src/lib/{theory,view,store.svelte,audio.svelte}.ts": [wayfinder/guitar-map/spec.md]
  "src/**/*.svelte": [wayfinder/guitar-map/spec.md]
  "src/lib/{progression.ts,Progression.svelte}": [wayfinder/guitar-map/progressions-spec.md]
---

# House rules for factory agents

- The briefs named in the plan unit (`wayfinder/tickets/`) are the project owner's settled
  decisions. Classify what they answer as `answered` and cite the brief. Where a brief and an older
  spec under `wayfinder/guitar-map/` disagree, the brief wins.
- Copy a brief's "Acceptance criteria" into tickets as ACs. Its "Manual checks" are not ACs: list
  them in the ticket's Notes and in `REPORT.md`. Never fail or park a ticket because one has no
  automated test.
- Use the vocabulary of `CONTEXT.md` in code, tests and tickets.
- Shapes are computed from intervals and tunings, never authored per tuning.
- No new runtime dependency and no backend. Saved user data must keep loading: `Store.version`
  stays 1, and keys of `SCALES` and `CHORDS` are never renamed.
- Every note dot keeps a text label and an ARIA label; nothing is told by colour alone.
- Tests: pure logic in Vitest, beside the module, without a DOM. Behaviour that needs a browser
  (clicks, drags, keys, storage, downloads, network) in Playwright under `e2e/`, using
  `e2e/fixtures.ts`. Wait on conditions, not time; no retries. Keep the browser suite small.
- Playwright needs Chromium: if it is missing, run `npx playwright install chromium`.
- Code, UI text, docs and `REPORT.md` are in English. The end-of-run summary to the user is in Polish.
- This is Windows: run the gate with the Bash tool. PowerShell 5.1 does not support `&&`.
