---
title: "ADR-0007: Comments attach to a task or a note"
summary: "We will keep one comments table for both targets. Column taskid becomes nullable, and a new nullable column noteid points at notes.id with ON DELETE CASCADE. A check constraint ckcommentsonetarget ((taskid IS NULL) <> (noteid IS."
type: "adr"
status: "Proposed"
tags: ["adr", "decision"]
aliases: ["ADR-0007", "TT-011"]
related: []
updated: 2026-11-03
---

# ADR-0007: Comments attach to a task or a note

- **Status:** Proposed
- **Date:** 2026-11-03
- **Change:** TT-011
- **Requirements:** REQ-TT-011-18, REQ-TT-011-19, REQ-TT-011-20, REQ-TT-011-32
- **Risks:** RISK-TT-011-05
- **Software items:** Backend API and services (`backend/app/api`, `backend/app/services`), database (PostgreSQL 17, Alembic), class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Comments belong to a task: the `comments` table has `task_id NOT NULL`, and every comment route, count and
history entry works on a task. TT-011 adds notes to a project canvas. A note needs the same thread: a markdown
comment list, a count on the card, the same write roles, and history entries. Without a change, a note would
need its own comment code.

The data change is the risky part. Making `task_id` nullable and adding `note_id` could move, drop or mislink
existing task comments (RISK-TT-011-05). A row must never end up with both targets or with neither.

## Decision
We will keep one `comments` table for both targets. Column `task_id` becomes nullable, and a new nullable column
`note_id` points at `notes.id` with `ON DELETE CASCADE`. A check constraint `ck_comments_one_target`
(`(task_id IS NULL) <> (note_id IS NULL)`) makes exactly one of the two set on every row.

The migration does not rewrite any row. Every existing comment keeps its `task_id` and has `note_id` NULL, so
the check holds from the start. The downgrade refuses to run while any comment has a `note_id`, and it changes
nothing before that check.

Task endpoints keep their paths and their responses. `CommentOut` gains a `note_id` field that is null for task
comments. The services keep their functions and add note variants (`list_note_comments`, `add_note_comment`).

## Alternatives considered
- Separate `note_comments` table: keeps task data untouched, but duplicates the comment model, routes, count and
  history code, and every fix has to be made twice.
- Polymorphic `target_type` and `target_id` pair: one table, but no foreign key, so a comment could point at a
  deleted row and cascade deletes would have to be written in code.

## Consequences
- Easier: one thread code path for tasks and notes. The comment count, the history and the write roles are the
  same for both.
- Harder: `Comment.task_id` is `int | None` in code, so every reader of a comment must check which target it has.
- Data integrity: the database rejects a comment with both targets or with neither. Existing comments are not
  touched, and the migration is rehearsed on a copy of the dev database with row counts checked
  (REQ-TT-011-32).
- Privacy: deleting a note or a task deletes its comments (RISK-TT-011-06).
- Verification: TEST-TT-011 covers the check constraint, task comments after the change, and the downgrade guard.
  `alembic check` must stay clean, because the models and the migration change together.
- SOUP: none. No package is added.

## Architecture view
```dot
digraph decision {
  rankdir=LR;
  node [shape=box];
  api     [label="Comment routes and services\nclass A"];
  table   [label="comments\ntask_id? | note_id?\nck_comments_one_target\nclass A"];
  task    [label="tasks"];
  note    [label="notes"];
  api -> table [label="one target per row"];
  table -> task [label="task_id, cascade"];
  table -> note [label="note_id, cascade"];
}
```
