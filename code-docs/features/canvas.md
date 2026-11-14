---
title: "Canvas"
summary: "A shared sticky-note area per project with groups, note comments and one-click turning of a note into an idea or a task."
type: "feature"
tags: ["feature", "canvas"]
aliases: ["TT-011", "canvas"]
related: ["[[features/ideas]]", "[[features/comments-and-mentions]]", "[[svc-canvas]]", "[[svc-comments]]", "[[svc-ideas]]", "[[ui-canvas]]", "[[0007-comments-attach-to-a-task-or-a-note]]"]
source: ["backend/app/services/canvas.py", "backend/app/api/canvas.py", "frontend/src/features/canvas/CanvasPage.tsx", "frontend/src/features/canvas/NoteCard.tsx"]
updated: 2026-11-14
---

# Canvas

## What it does

![The project canvas](../assets/canvas.png)

Each project has one **Canvas** tab: a shared space for the early, messy part of planning, before anything
goes into Ideas or onto a board. Every member of the project sees the same canvas, and changes appear live
on other open screens.

- **Notes** are short sticky notes (up to 500 characters, with markdown) in five colours. Double-click an
  empty spot, or use the button, to add one. Drag a note to move it, use its handle to resize it, and click
  its text to edit it in place.
- **Groups** are labelled areas. Drag a group's header to move it with the notes inside, and drop notes into
  or out of it.
- **Make idea** and **Make task** turn a note into an idea or a task. The note keeps a link to the result.
- **Comments**: each note has its own short thread, like a task.
- Pan by dragging the background, and zoom with the mouse wheel or the buttons. The view is not saved.

Who can do what:

- **Admins and editors** add, change, move, group and delete notes and groups, and make ideas or tasks.
- **Reviewers** read the canvas and comment on notes.
- **Auditors** read the canvas only.
- Non-members do not see the canvas at all.

When two people move the same note at once, the last move wins, and nobody is warned. Notes move with the
pointer only: the keyboard can edit, recolour, comment on and convert a note, but not move or resize it yet.

Claude can do the same through MCP: read the canvas, add, change, delete and convert notes (to an idea
or a task), manage groups, and read and add note comments (see [code-docs/mcp-tools.md](../mcp-tools.md#canvas)).

## How it works

- **Service.** [`canvas`](../modules/svc-canvas.md): one canvas per project, notes and groups; every member reads it, admins and editors change it, reviewers comment. A change is a patch of only the fields sent; a group move shifts its notes on the server in one transaction (last move wins).
- **Conversion.** `to_idea` and `to_task` turn a note into an idea or a task, and keep `became_idea_id` / `became_task_id`.
- **Comments.** A comment may belong to a note instead of a task ([ADR-0007](../adr/0007-comments-attach-to-a-task-or-a-note.md)).
- **UI.** Notes are dragged with pointer events, no extra library. A note's toolbar and resize handle are mounted only while it is hovered, focused or selected (each note is focusable): keep per-note markup small, a canvas holds hundreds. Pan and zoom are a per-person preference (`tt.canvas.<projectId>`).

## Source and tests

Source:

- [`backend/app/services/canvas.py`](../../backend/app/services/canvas.py)
- [`backend/app/api/canvas.py`](../../backend/app/api/canvas.py)
- [`frontend/src/features/canvas/CanvasPage.tsx`](../../frontend/src/features/canvas/CanvasPage.tsx)
- [`frontend/src/features/canvas/NoteCard.tsx`](../../frontend/src/features/canvas/NoteCard.tsx)

Module pages: [canvas](../modules/svc-canvas.md), [comments](../modules/svc-comments.md), [ideas](../modules/svc-ideas.md), [ui canvas](../modules/ui-canvas.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Canvas* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_canvas.py`](../../backend/tests/test_canvas.py)
- [`backend/tests/test_canvas_roles.py`](../../backend/tests/test_canvas_roles.py)
- [`backend/tests/test_mcp_canvas.py`](../../backend/tests/test_mcp_canvas.py)
- [`e2e/tests/canvas.spec.ts`](../../e2e/tests/canvas.spec.ts)

Decisions: [ADR-0007](../adr/0007-comments-attach-to-a-task-or-a-note.md).

See also: [ideas](ideas.md), [comments-and-mentions](comments-and-mentions.md).
