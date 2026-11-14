---
title: "ADR-0016: Idea fields share the project's field definitions"
summary: "We keep one table of definitions (fielddefinitions) and add appliesto (tasks, ideas, both, default tasks), and we store an idea's values in a new JSONB column ideas.fields, validated and merged by the same functions as a task's.."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0016", "TT-070"]
related: []
updated: 2026-11-13
---

# ADR-0016: Idea fields share the project's field definitions

- **Status:** Accepted
- **Date:** 2026-11-13
- **Change:** TT-070
- **Requirements:** REQ-TT-070-01, REQ-TT-070-02, REQ-TT-070-05, REQ-TT-070-06
- **Risks:** RISK-TT-070-01, RISK-TT-070-02, RISK-TT-070-05
- **Software items:** Backend API (`services/fields.py`, `services/ideas.py`), Database, MCP server, Frontend (class A)
- **Supersedes:** N/A

_Once Accepted, never edit this file except to set the status to `Superseded by ADR-NNNN` or `Deprecated`;
record a changed decision in a new ADR._

## Context
Custom fields are defined per project and their values live in `Task.fields`. Ideas had none. The maintainer
decided (G1, 2026-11-13) that ideas get custom fields configured per project, from the same place as task
fields, and that promoting an idea copies the values that make sense on both.

## Decision
We keep one table of definitions (`field_definitions`) and add `applies_to` (`tasks`, `ideas`, `both`,
default `tasks`), and we store an idea's values in a new JSONB column `ideas.fields`, validated and merged by
the same functions as a task's. `fields.list_defs` takes the kind and returns the definitions that apply to
it, so every task code path keeps reading task definitions only. Narrowing a definition or deleting it removes
its values where it no longer applies. Promotion copies the values of `both` definitions that still validate.
The server defaults (`tasks`, `{}`) make the migration free of a backfill.

## Alternatives considered
- A second definitions table for ideas: duplicates the model, service, Settings page and MCP tools.
- Values keyed by definition id in a child table: the task side uses JSONB and the contains/merge helpers; a different shape for ideas would not reuse them.

## Consequences
- Ideas and tasks may share a field and its select options; changing options changes both.
- A definition's `applies_to` change can delete stored values; the UI asks first.
- Filtering ideas by field is not built (a follow-up idea).
- SOUP: none.
