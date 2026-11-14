---
title: "Scope: TT-014 Customise a board's columns directly on the board"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-014. Status: draft for gate G1. Built on TT-013."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Scope: TT-014 Customise a board's columns directly on the board

_Change type: feature (released as `fix:`, patch). Ticket: TT-014. Status: draft for gate G1. Built on TT-013._

## Goal
A project admin shapes each board's columns where the work happens, on the board itself, instead of going to
Settings → Columns.

## Problem report
N/A (feature).

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Who may change columns | **Decided by the maintainer on 2026-11-03:** project admins only, as today. No board admin role. The server already enforces it (`administer`). |
| D2 | Where | **Decided by the maintainer on 2026-11-03:** on the board itself. Settings → Columns stays as it is. |
| D3 | Reordering | Proposed: "Move left" and "Move right" in the column menu. Dragging columns is out of scope (follow-up idea). |
| D4 | Deleting | Proposed: from the column menu, with the confirmation used in Settings today: a column with tasks asks where they go; an empty one only asks to confirm. |

## In scope
- **Add column**: an "Add column" control after the last column (also on a board with no columns).
- **Rename in place**: click the column name to edit it (Enter saves, Escape cancels).
- **Column menu** per column: colour, WIP limit, done column on/off, move left, move right, delete (D4).
- Controls only for project admins; others see the board as today, without the column-settings link.
- Live: everyone looking at the board sees the change (existing `column.*` events).

## Out of scope
- A board admin role, or letting editors change columns (D1).
- Dragging columns to reorder (D3), column templates, copying columns between existing boards.
- Any backend or MCP change: the column API is already complete.
- Changes to Settings → Columns.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Frontend (`features/board`) | A | Column header editing, column menu, Add column. Reuses the delete confirmation from Settings. |
| Backend API, MCP server, Database | A | None. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | Uses the existing admin-only column API; the UI only hides controls. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Column changes are already recorded in the activity log. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README and CLAUDE.md updated. |

## Safety impact
None. The risks are deleting a column by mistake and controls shown to people who may not use them.
