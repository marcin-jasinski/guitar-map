---
id: Q01
status: decided
decision: D01
impact: medium
blocks: [W02]
---
## Question
What does an Identify view call itself in the page heading, the exported title and the default favorite name: its frets, its chord, or both?
## Context
TICKET-036 says to update `describeContent` and `contentRoot`, but not what they return. Both take only a `Content`
(`src/lib/store.svelte.ts`, `src/lib/view.ts`). The identify content holds frets, and the chord they form depends on the tuning,
so naming it needs another parameter. Callers of `describeContent` are the heading and `exportTitle` in `src/App.svelte`,
`favoriteName`, `Progression.svelte` and `ScalesThatFit.svelte`; the first three have the tuning at hand.
The default name is stored with the favorite, so names saved now stay as they are; the player can rename them.
The tab also shows the best name large, so a heading with the chord may say it twice.
## Known options
- A: Frets only: `x-3-2-0-1-0`, favorite `x-3-2-0-1-0 — Standard`. No signature changes. The list of favorites does not say
  which chord it is.
- B: Chord and frets: `C (x-3-2-0-1-0)`, or the frets alone without a match. `describeContent` gets a tuning (optional, or
  passed by every caller), and `store.svelte.ts` imports `identify.ts`.
- C: Frets in `describeContent`; only `favoriteName` and the exported title, which know the tuning, add the chord.
## Constraints
- Never empty, also with every string muted or without a match.
- `contentRoot` must return something safe or not be reached: without a match there is no root.
- Names in existing favorites do not change; `Store.version` stays 1.
