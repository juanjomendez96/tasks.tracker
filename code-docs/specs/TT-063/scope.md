---
title: "Scope: TT-063 Show each idea's number (#472) in the UI, so a referenced idea can be found"
summary: "Change type: UI and search improvement, released as fix: (patch). Ticket: TT-063 (created by the maintainer). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Scope: TT-063 Show each idea's number (#472) in the UI, so a referenced idea can be found

_Change type: UI and search improvement, released as `fix:` (patch). Ticket: TT-063 (created by the
maintainer). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07);
see log.md._

## Goal
Ideas are referred to as "idea #472", but the UI never shows that number. Show it as `#<id>` wherever an
idea appears, and let the ⌘K search find an idea by it.

## Decisions
| # | Question | Decision |
|---|---|---|
| D1 | Which number | The existing `Idea.id`. No new column, no migration. |
| D2 | Style | `#<id>` in the muted monospace style of a task card's key (`font-mono text-[11px] text-ink-soft`). |
| D3 | Dialog | A `Number` fact first in the right rail's Properties, a `CopyButton` copying `#<id>`, like the task key. |
| D4 | Task dialog | The "From" fact reads "idea #<id>" instead of "An idea". |
| D5 | Search `#<id>` | `#472` (optional spaces after `#`) finds idea 472 in any project the caller can see (`visible_clause`, archived excluded), ranked first. |
| D6 | Search bare number | With a project hint, `472` also finds idea 472 when it belongs to the hinted project, next to the existing task-number match. Without a hint a bare number is no id (the rule task numbers follow). |
| D7 | Palette row | The ⌘K idea row shows `#<id>` too, so the match is visible. |

## In scope
Ideas list rows, ideas board cards, idea dialog, task dialog "From", ⌘K idea rows, `services/search.py`,
tests, CLAUDE.md.

## Out of scope
Per-project idea numbers, an `IDEA-` key format, MCP changes (`get_idea` already takes the id), a `#` link
syntax in markdown.

## Affected software items
`backend/app/services/search.py`, `frontend/src/features/ideas/{Ideas,IdeasBoard,IdeaDialog,IdeaParts}.tsx`,
`frontend/src/features/board/TaskDialog.tsx`, `frontend/src/features/projects/CommandPalette.tsx`.

## Regulatory impact screen
Class A. No new component, storage or access path: search stays within `permissions.visible_clause`.
