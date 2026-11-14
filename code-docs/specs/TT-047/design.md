---
title: "Design: TT-047"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: one nullable column and a rule next to an existing one (writers()), easy to reverse."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Design: TT-047

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR: one
nullable column and a rule next to an existing one (`writers()`), easy to reverse._

## Data (migration `0019_idea_inventor`, down_revision `0018`)
- `ideas.inventor_id` integer, nullable, FK `users.id` (no `ON DELETE`: users are never deleted), index
  `ix_ideas_inventor_id`. `Idea.inventor_user` is a joined relationship; `Idea.inventor` (property) is the
  username; `Idea.inventor_access = True` is a transient attribute like `Task.assignee_access`.
- Backfill, hand-written in the migration:
  ```sql
  UPDATE ideas SET inventor_id = a.actor_user_id
  FROM activity_log a
  WHERE a.entity_type = 'idea' AND a.entity_id = ideas.id AND a.action = 'created'
    AND a.actor_user_id IS NOT NULL
  ```
  It only reads `activity_log` (append-only). An idea has at most one `created` row (ids are never reused).
  Downgrade drops the column.

## Rule (`services/permissions.py`)
- `readers(db, project_id) -> set[int]`: on a personal project `{owner}`; else the user ids of every
  `ProjectMembership` row (any role). Enabled is checked by the caller, as for `writers()`.
- `inventor_access` uses the existing `who_can_see` (the same answer as for assignees).

## Service (`services/ideas.py`)
- `NOT_INVENTOR = "this person cannot be the inventor here: only members of the project can"`.
- `_inventor(db, project_id, user_id) -> User`: enabled and in `readers()`, else `Invalid(NOT_INVENTOR)`.
- `resolve_inventor(db, principal, ref)`: `""` → None, `"me"` → caller, username → id; unknown → same `Invalid`.
- `create_idea`: `inventor_id` in `data.model_fields_set` → that value (checked when not null); else the
  principal's user. The `created` payload stays `{"title"}`; when there is an inventor, one
  `inventor_changed` row follows, so the history of an idea always starts with who invented it.
- `update_idea`: pops `inventor_id`; on a real change sets `inventor_user` and records
  `inventor_changed {"inventor": username|None}` (in addition to the usual `updated` row when other
  fields change; an inventor-only change records only `inventor_changed`).
- `_annotate(db, ideas)`: sets `inventor_access` via `permissions.who_can_see`; used by list, detail, create
  and update responses (returned as `IdeaOut`).
- `inventors(db, principal, idea_id) -> list[CandidateOut]`: `get_idea` (read), then enabled readers by
  username. Route `GET /api/ideas/{idea_id}/inventors`; MCP coverage entry "members view" (as assignees).

## MCP (`mcp_server.py`)
- `add_idea(..., inventor: str | None = None)`: None → default (the caller); else `resolve_inventor`.
- `update_idea(..., inventor: str | None = None)`: None → unchanged; `""` clears.

## Frontend
- `Idea.inventor_id | inventor | inventor_access`; `api.ideaInventors(id)`, `useIdeaInventors(id)`;
  `updateIdea` accepts `inventor_id`.
- `IdeaDialog`: `Fact label="Inventor"` with `PickBadge` (`label="Inventor"`, options "No inventor" plus
  candidates, plus the current one marked "(no access)" when not a candidate) and a "no access" badge,
  as `AssigneePicker`.
- `Ideas.tsx`: in each row's facts line, `Idea by <username>` (struck through with "(no access)" in its
  title when access is lost).
- `lib/sse.ts`: `member` events also refresh `inventors`.

## Rejected alternatives
- Application auditors as candidates: they are observers of every project; listing them would show their names in every project.
- Inventor by username in REST: the picker has ids; usernames only at the MCP edge (as TT-041).
- Writing the inventor into the `created` payload instead of its own row: then the history of changes would need two readers.
- Clearing the inventor when access is lost: kept, as the assignee (D2).
- Backfill from `created_at` and memberships: guesses; the activity row names the actor.
