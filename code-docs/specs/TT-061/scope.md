---
title: "Scope: TT-061 Claude sessions: collapse a session's background agents under it"
summary: "Change type: changed behaviour (UI only), released as fix: (patch). Ticket: TT-061. Shipped on the TT-059 branch (one PR, decided by the main session). Status: G1 approved by the main session on the maintainer's behalf."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Scope: TT-061 Claude sessions: collapse a session's background agents under it

_Change type: changed behaviour (UI only), released as `fix:` (patch). Ticket: TT-061. Shipped on the
TT-059 branch (one PR, decided by the main session). Status: G1 approved by the main session on the
maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
On the Claude sessions page a session's background agents (TT-027) can be collapsed under it, so a long
session with a dozen agents no longer pushes every other session down. The list reads one parent per row.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Toggle | A chevron button under the session's row with the summary, e.g. "12 agents · 2 open · newest Nov 7, 16:55"; `aria-expanded`, `aria-controls`; 44px tall on a phone. Clicking the row still opens the details. |
| D2 | Default | Collapsed, except a session with a listed open agent, which starts expanded. |
| D3 | Remembered | Only explicit choices, per person (`tt.sessions.agents.<username>`) in guarded `localStorage`, as TT-013's collapsed columns; never on the server or in the URL. Choices for at most the 500 newest sessions are kept. |
| D4 | Collapse all / Expand all | Two buttons in the page header, shown when a listed session has agents; they set every listed session's choice. |
| D5 | Filters | Unchanged; the chevron counts the agents that are listed, so a session whose agents are all filtered out has none. |
| D6 | Motion | The agents list fades in with `animate-fade-in` (off under reduced motion). |

## In scope
`features/sessions/Sessions.tsx` (chevron, header buttons), a small `features/sessions/expanded.ts`
(storage), Playwright tests (desktop and phone), CLAUDE.md's Claude sessions bullet.

## Out of scope
Server-side storage, collapsing the detail panel's Agents section, sorting or grouping agents, a count
badge in the sidebar, nesting deeper than one level (agents of agents), any backend change.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/sessions`) | A | Collapsible agents. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Only session ids and a yes/no per session in the browser. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Agents collapsed by default; docs updated. |

## Safety impact
None (class A).
