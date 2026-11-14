---
title: "Scope: TT-013 Collapsible board columns"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-013. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Scope: TT-013 Collapsible board columns

_Change type: feature (released as `fix:`, patch). Ticket: TT-013. Status: draft for gate G1._

## Goal
Each person can fold away board columns they are not looking at, so the columns they work in get the room,
without changing the board for anyone else.

## Problem report
N/A (feature).

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Who sees a column collapsed | **Decided by the maintainer on 2026-11-03:** only the person who collapsed it. It is a view preference kept per board in that browser (`localStorage`), never sent to the server. |
| D2 | What a collapsed column shows | Proposed: a narrow vertical strip with the column name (rotated), the task count, the done tick and the WIP-limit warning, and an Expand button. |
| D3 | Dropping a card on a collapsed column | Proposed: allowed. The card goes to the end of that column, which stays collapsed. |

## In scope
- A Collapse / Expand button in each column header, on every board, for every member.
- The collapsed strip (D2), and dropping cards on it (D3).
- Remembering the collapsed columns per board in this browser across reloads; a board works normally when storage is unavailable.
- Filters keep working: the strip shows the filtered count like the full column does.

## Out of scope
- Shared or server-stored collapse state, "collapse all", or collapsing whole boards (D1).
- Keyboard moving of cards into a collapsed column (dragging is pointer-only today).
- Any change to columns themselves (TT-014).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/board`) | A | Lane header button, collapsed strip, a small per-board storage hook. |
| Backend API, MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Column ids only, in the browser. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New control on the board; README and CLAUDE.md updated. |

## Safety impact
None. The only risk is work hidden from view in a collapsed column (RISK-TT-013-01).
