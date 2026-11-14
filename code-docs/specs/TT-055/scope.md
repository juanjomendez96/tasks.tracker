---
title: "Scope: TT-055 Filter by milestone on the roadmap and in the board filters"
summary: "Change type: new behaviour (filters), released as fix: (patch) per the maintainer's standing rule. Ticket: TT-055. Built together with TT-057 on one branch and one PR (CI minutes). Status: G1 approved by the main session on the."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Scope: TT-055 Filter by milestone on the roadmap and in the board filters

_Change type: new behaviour (filters), released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-055.
Built together with TT-057 on one branch and one PR (CI minutes). Status: G1 approved by the main session on the
maintainer's behalf (delegation, 2026-11-07); see log.md._

## Goal
Show only the tasks of one milestone (or of none) on a board and on the roadmap, with the choice in the URL so
it can be linked, reloaded and saved as a view.

## In scope
- Board filters (`lib/filters.ts`, `FilterBar`): a Milestone select with the milestones known to the board
  (the project's milestones for project admins, plus every milestone a task on the board carries) and
  "No milestone"; `milestone=<id>|none` in the URL; counted in "Clear n filters"; saved in a view; also in
  the phone Filters sheet (same controls).
- Roadmap: `GET /projects/{ref}/roadmap?milestone=<id>|none` narrows bars and unscheduled tasks; MCP
  `get_roadmap` takes the same argument (parity, `docs/mcp-tools.md`); a Milestone select next to Board and
  Tag on the page, in the URL via `useSetSearchParam`.
- Docs: CLAUDE.md data-model line on milestones, `docs/mcp-tools.md`.

## Out of scope
Several milestones at once, a milestone filter on My work (milestones are per project, My work spans
projects; the select is not shown there), milestone filters on Analytics (the milestone drill exists),
filtering the roadmap's "Later" ideas (ideas have no milestone) or its milestone list, new milestone
endpoints for non-admins.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (board filters, roadmap page) | A | One more filter. |
| Backend (`services/roadmap.py`, roadmap router, MCP `get_roadmap`) | A | One optional query argument, read only. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | The roadmap keeps its admin check; the board filter only reads tasks already sent. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | A new filter; docs updated. |

## Safety impact
None (class A).
