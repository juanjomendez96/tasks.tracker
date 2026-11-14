---
title: "ADR-0014: Column rules are set per board and nobody can override them"
summary: "We store a board's rules as one JSONB value on the board (boards.rules, {rule: {columns, value}}), validated on every save against the board's columns, the project's fields and the roles. One service, services/columnrules.py,."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0014", "TT-056"]
related: []
updated: 2026-11-07
---

# ADR-0014: Column rules are set per board and nobody can override them

- **Status:** Accepted
- **Date:** 2026-11-07
- **Change:** TT-056
- **Requirements:** REQ-TT-056-01, REQ-TT-056-04, REQ-TT-056-05, REQ-TT-056-25, REQ-TT-056-26
- **Risks:** RISK-TT-056-01, RISK-TT-056-02, RISK-TT-056-03
- **Software items:** Backend API (`services/column_rules.py`, `services/tasks.py`, `services/boards.py`), MCP server, Frontend, Database (class A)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
Any task could move into any column. TT-056 adds 19 conditions (an output before Done, an assignee before In
Progress, only from Review, not by the assignee, ...). The maintainer decided (2026-11-07) that rules are per
board, all off by default, changed by project admins only, that nobody (application admins, project admins,
Claude) can override them, and that the board shows while dragging which columns a card may not enter.

## Decision
We store a board's rules as one JSONB value on the board (`boards.rules`, `{rule: {columns, value}}`), validated
on every save against the board's columns, the project's fields and the roles. One service,
`services/column_rules.py`, owns the 19 rules as a table of small predicates. `tasks.create_task` and
`tasks.move_task`, which every way into a column goes through, call its `check`; a refusal is one `Invalid`
listing every unmet rule. There is no argument, role or tool that skips it: turning a rule off is the only way
past it. The board response carries, per task and for the viewer, the columns it may not enter and why
(`TaskOut.refused`), computed by the same predicates, so the UI never re-implements a rule. MCP reads rules and
refusals through `get_board` but has no tool to change them.

## Alternatives considered
- Rules per project: boards of one project have different workflows (a sprint and a bug list).
- Rules on each column row: `allowed_from` and `no_reopening` relate columns of the board; one value per board validates them together.
- An override for admins ("move anyway"): refused by the maintainer (D1); it would also need its own audit trail.
- Computing refusals in the browser: two implementations drift, and rules 18 and 19 depend on the viewer.

## Consequences
- A board response does a few more queries when its board has rules (none when it has none).
- Deleting a column removes it from the rules; deleting or relocating tasks by deleting a column or board is not checked.
- Claude learns a move's requirements from `get_board` and from the refusal message.
- SOUP: none.
- Verification: see `specs/TT-056/verification.md`.

## Architecture view
Inline Graphviz in `specs/TT-056/design.md` shows the callers of the check.
