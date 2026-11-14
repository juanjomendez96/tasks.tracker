---
title: "Design: TT-061"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: a view preference in the browser, the TT-013 pattern."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Design: TT-061

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: a
view preference in the browser, the TT-013 pattern._

## Storage (`features/sessions/expanded.ts`)
- Key `tt.sessions.agents.<username>`; value a JSON object `{ "<session id>": true | false }` holding only
  explicit choices, at most 500 (those of the oldest sessions, the lowest ids, are dropped on write). Every read and write in
  `try`; anything that is not such an object reads as `{}`.
- `useAgentsExpanded(username)` → `{ isExpanded(id, running), toggle(id, running), setAll(ids, value) }`;
  `isExpanded` is the choice, else `running` (REQ-TT-061-02).

## Page (`features/sessions/Sessions.tsx`)
- Each top-level row: the `Row` button as today, then, when `agentsOf(s.id)` (listed agents) is not empty,
  an `AgentsToggle` button: chevron (rotates when expanded), "N agent(s) · M open · newest <start time of
  the newest agent>", `aria-expanded`, `aria-controls="agents-<id>"`, `max-md:min-h-11`.
- The agents `<ul id="agents-<id>" aria-label="Agents" class="animate-fade-in">` is rendered only when
  expanded.
- Header: "Collapse all" and "Expand all" buttons (shown when some listed top-level session has agents),
  calling `setAll` with every such session id.
- Filters stay as they are: `agentsOf` already reads the filtered list (REQ-TT-061-05).

## Rejected alternatives
- `<details>`/`<summary>`: the row button would sit inside the summary, and the open state would not follow the default rule on reload.
- Storing the expanded state for every session: the default would never apply again; only choices are kept.
- A URL parameter: the state is a personal view preference, not something to link (as TT-013).
