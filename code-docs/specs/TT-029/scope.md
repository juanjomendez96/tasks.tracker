---
title: "Scope: TT-029 Roadmap bars by status, a hover box, and a sidebar that opens on hover"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-029. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-029"]
aliases: ["TT-029"]
related: []
updated: 2026-11-04
---

# Scope: TT-029 Roadmap bars by status, a hover box, and a sidebar that opens on hover

_Change type: improvement (released as `fix:`, patch). Ticket: TT-029. Status: draft for gate G1._

## Goal
A roadmap bar's colour says where the task is (its status, the column), and hovering a bar shows the rest:
priority, dates, milestone, board and flags.

## Problem report
- **Observed (maintainer, 2026-11-03):** bars are coloured by priority; the status, which matters more on a
  plan, cannot be seen without opening each task. There is no hover box: the chart tooltip is off and
  hovering only outlines the bar.
- **Expected:** bar colour = status; details on hover.

## Decisions (maintainer, 2026-11-03)
| # | Question | Decision |
|---|---|---|
| D1 | Colour of a status | The column's own colour when set; otherwise by position on its board: first column grey, done column green, the columns between a fixed ramp of distinct colours. No real column has a colour today. |
| D2 | Hover box | Opens on hovering a bar, or hovering/focusing its row in the rail; shows key and title, status, priority, start → due, milestone, board, and the flags that apply (overdue, starts before a blocker is finished, done). |
| D3 | Legend | One chip per status drawn on the timeline, above it. |
| D4 | Sidebar on hover (added by the maintainer to this ticket, 2026-11-03) | Proposed: on a screen with a pointer that hovers, resting on the collapsed sidebar for 150 ms opens it **over** the page (the page does not move) and leaving it closes it again; the remembered collapsed/open choice does not change; the expand button still pins it open. Phones are unchanged. To confirm at G1. |

## In scope
- `GET /projects/{id}/roadmap` bars carry their status colour (or none) and the column's position on its board.
- Bar colour by status; the hover box; the legend.
- The collapsed sidebar opens over the page while hovered (D4).

## Out of scope
- Colouring the board's cards by status, changing column colours, the MCP `get_roadmap` text beyond the new fields.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/roadmap.py`, `schemas.py`) | A | Two read-only fields per bar. |
| Frontend (`features/roadmap`, `features/projects/Sidebar.tsx`) | A | Colours, hover box, legend; sidebar hover. |
| MCP server, Database | A | None (no migration). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Same access rule (project admins). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README roadmap and sidebar sections updated. |

## Safety impact
None.
