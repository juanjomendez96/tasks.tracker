---
title: "Tasks: TT-011"
summary: "The ordered build tasks of TT-011, each with its requirements and tests."
type: "spec"
status: "draft"
tags: ["spec", "tt-011"]
aliases: ["TT-011"]
related: []
updated: 2026-11-03
---

# Tasks: TT-011

_Ordered. Each task is one red-green-refactor cycle and one commit (`<type>(TT-011): <what>`). Only what is
listed here gets built. Status: tasks 1 to 12 `done` (built overnight, gates G1 to G3 still pending); task 13 (docs) left to the documentation change. Slices follow the ticket; each slice is its own PR,
`feat:` type. No slice is merged before TT-007 is merged (see scope.md, dependencies)._

| # | Slice | Task | Requirements | Tests | Status |
|---|---|---|---|---|---|
| 1 | 1 notes | Migration and models: `note_groups`, `notes`, comments generalised, check constraint, hand-written revision with downgrade guard | REQ-TT-011-19, REQ-TT-011-20, REQ-TT-011-32 | TEST-TT-011-14, TEST-TT-011-15, TEST-TT-011-22 | done |
| 2 | 1 notes | Canvas service and routes for notes: create, read, patch fields with validation, move, resize, delete; SSE events; activity rows | REQ-TT-011-01, REQ-TT-011-02, REQ-TT-011-03, REQ-TT-011-04, REQ-TT-011-05, REQ-TT-011-12, REQ-TT-011-24, REQ-TT-011-27 | TEST-TT-011-01, TEST-TT-011-02, TEST-TT-011-03, TEST-TT-011-04, TEST-TT-011-05, TEST-TT-011-20 | done |
| 3 | 1 notes | Frontend: `features/canvas` viewport with pan, zoom and fit; note cards with click-to-edit text and colour; delete with confirmation; Canvas tab | REQ-TT-011-03, REQ-TT-011-04, REQ-TT-011-05, REQ-TT-011-10, REQ-TT-011-30 | TEST-TT-011-23, TEST-TT-011-33 | done |
| 4 | 1 notes | Frontend: double-click and "New note"; live refresh on SSE and reconnect; glide on remote moves; reduced motion; 300-note timing | REQ-TT-011-11, REQ-TT-011-12, REQ-TT-011-13, REQ-TT-011-28, REQ-TT-011-29 | TEST-TT-011-24, TEST-TT-011-26, TEST-TT-011-31, TEST-TT-011-32 | done |
| 5 | 2 groups | Service and routes for groups: create, patch (move members by delta in one transaction), delete (ungroup); membership on note patch | REQ-TT-011-06, REQ-TT-011-07, REQ-TT-011-08, REQ-TT-011-09, REQ-TT-011-31 | TEST-TT-011-06, TEST-TT-011-07, TEST-TT-011-08 | done |
| 6 | 2 groups | Frontend: group areas, drag group with its notes, drag a note in or out, group title and colour | REQ-TT-011-06, REQ-TT-011-07, REQ-TT-011-08 | TEST-TT-011-25 | done |
| 7 | 3 convert | Service and routes: `to-idea` and `to-task` with defaults, board check, link rules | REQ-TT-011-14, REQ-TT-011-15, REQ-TT-011-16, REQ-TT-011-31 | TEST-TT-011-09, TEST-TT-011-10, TEST-TT-011-11 | done |
| 8 | 3 convert | Frontend: "Make idea" (pre-filled form), "Make task" (board picker), links shown on the note | REQ-TT-011-14, REQ-TT-011-15, REQ-TT-011-16 | TEST-TT-011-27 | done |
| 9 | 4 comments | Note comments: service variant, routes, thread UI, count on note, author badge and "Claude" marking | REQ-TT-011-17, REQ-TT-011-18 | TEST-TT-011-12, TEST-TT-011-13, TEST-TT-011-28, TEST-TT-011-29 | done |
| 10 | 5 MCP | `list_notes`, `add_note`, `update_note`, `note_to_idea` over the service; ToolError on failure; author `claude` | REQ-TT-011-26, REQ-TT-011-17 | TEST-TT-011-21, TEST-TT-011-12 | done |
| 11 | 6 roles | Role checks in the service for every write, 404 for non-members, 403 for wrong role, comment rule for auditors, Canvas tab hidden for non-members | REQ-TT-011-21, REQ-TT-011-22, REQ-TT-011-23, REQ-TT-011-24, REQ-TT-011-25 | TEST-TT-011-16, TEST-TT-011-17, TEST-TT-011-18, TEST-TT-011-19, TEST-TT-011-30 | done |
| 12 | 6 roles | Sanitised markdown check and the `prefers-reduced-motion` check covered by the UI tests; screenshots for the PR | REQ-TT-011-29, REQ-TT-011-30 | TEST-TT-011-32, TEST-TT-011-33 | done |
| 13 | docs | Phase 6: update `docs/data-model.md`, `docs/mcp-tools.md`, README and CLAUDE.md data-model paragraph; write `docs/adr/0007-comments-attach-to-a-task-or-a-note.md` (Proposed, then Accepted at G3) | all (documentation) | none (trace check) | todo (left to the documentation change) |

Note on the table: slice 6 (roles, tasks 11 and 12) is built last because it needs TT-007. Tasks 1 to 10 may be built
on a branch before TT-007 is merged, but none is merged to `main` before it. Each PR's screenshots come from the UI
tests of its own slice.

## REQ to TEST map

| REQ | Tests |
|---|---|
| REQ-TT-011-01 | TEST-TT-011-01, TEST-TT-011-23 |
| REQ-TT-011-02 | TEST-TT-011-02 |
| REQ-TT-011-03 | TEST-TT-011-03, TEST-TT-011-23 |
| REQ-TT-011-04 | TEST-TT-011-02, TEST-TT-011-04, TEST-TT-011-23 |
| REQ-TT-011-05 | TEST-TT-011-05, TEST-TT-011-23 |
| REQ-TT-011-06 | TEST-TT-011-06, TEST-TT-011-25 |
| REQ-TT-011-07 | TEST-TT-011-07, TEST-TT-011-25 |
| REQ-TT-011-08 | TEST-TT-011-08, TEST-TT-011-25 |
| REQ-TT-011-09 | TEST-TT-011-06 |
| REQ-TT-011-10 | TEST-TT-011-24 |
| REQ-TT-011-11 | TEST-TT-011-24 |
| REQ-TT-011-12 | TEST-TT-011-20, TEST-TT-011-26 |
| REQ-TT-011-13 | TEST-TT-011-26 |
| REQ-TT-011-14 | TEST-TT-011-09, TEST-TT-011-27 |
| REQ-TT-011-15 | TEST-TT-011-10, TEST-TT-011-27 |
| REQ-TT-011-16 | TEST-TT-011-11, TEST-TT-011-27 |
| REQ-TT-011-17 | TEST-TT-011-12, TEST-TT-011-28 |
| REQ-TT-011-18 | TEST-TT-011-13, TEST-TT-011-29 |
| REQ-TT-011-19 | TEST-TT-011-14 |
| REQ-TT-011-20 | TEST-TT-011-15 |
| REQ-TT-011-21 | TEST-TT-011-16, TEST-TT-011-30 |
| REQ-TT-011-22 | TEST-TT-011-17, TEST-TT-011-30 |
| REQ-TT-011-23 | TEST-TT-011-16, TEST-TT-011-18, TEST-TT-011-30 |
| REQ-TT-011-24 | TEST-TT-011-01, TEST-TT-011-18 |
| REQ-TT-011-25 | TEST-TT-011-19 |
| REQ-TT-011-26 | TEST-TT-011-21 |
| REQ-TT-011-27 | TEST-TT-011-03, TEST-TT-011-13 |
| REQ-TT-011-28 | TEST-TT-011-31 |
| REQ-TT-011-29 | TEST-TT-011-32 |
| REQ-TT-011-30 | TEST-TT-011-33 |
| REQ-TT-011-31 | TEST-TT-011-08, TEST-TT-011-10, TEST-TT-011-17 |
| REQ-TT-011-32 | TEST-TT-011-22 |

Every REQ has at least one planned TEST: 32 of 32.

## Planned tests

| Test | Kind | Verifies | What it proves |
|---|---|---|---|
| TEST-TT-011-01 | backend | REQ-TT-011-01, REQ-TT-011-24 | Create and read a note; it appears in its own project only |
| TEST-TT-011-02 | backend | REQ-TT-011-02, REQ-TT-011-04 | Text, colour, coordinate and size rules give 422 with nothing stored |
| TEST-TT-011-03 | backend | REQ-TT-011-03, REQ-TT-011-27 | Patching one field changes only that field; one activity row |
| TEST-TT-011-04 | backend | REQ-TT-011-04 | Move and resize store new values; out-of-range keeps the old position |
| TEST-TT-011-05 | backend | REQ-TT-011-05 | Delete removes the note and its comments; the converted idea or task survives |
| TEST-TT-011-06 | backend | REQ-TT-011-06, REQ-TT-011-09 | Group create, rename, recolour, resize; delete keeps the notes, ungrouped |
| TEST-TT-011-07 | backend | REQ-TT-011-07 | A group move shifts its notes by the same delta; others stay; a failure changes nothing |
| TEST-TT-011-08 | backend | REQ-TT-011-08, REQ-TT-011-31 | Membership set on patch; a group of another project is refused with 422 |
| TEST-TT-011-09 | backend | REQ-TT-011-14 | Make idea: title is the first line cut to the limit, problem is the full text, link stored |
| TEST-TT-011-10 | backend | REQ-TT-011-15, REQ-TT-011-31 | Make task: first column by default, description from note, board of another project refused |
| TEST-TT-011-11 | backend | REQ-TT-011-16 | Converting again replaces that kind's link only; deleting the task clears its link |
| TEST-TT-011-12 | backend | REQ-TT-011-17, REQ-TT-011-26 | UI notes are `user`; MCP-created notes are `claude` |
| TEST-TT-011-13 | backend | REQ-TT-011-18, REQ-TT-011-27 | Note comment stored with `note_id`; count increases; not in any task list; activity row |
| TEST-TT-011-14 | backend (raw SQL) | REQ-TT-011-19 | Rows with both or neither target are refused by `ck_comments_one_target` |
| TEST-TT-011-15 | backend | REQ-TT-011-20 | The existing comment tests pass unchanged; row counts and task ids unchanged after migration |
| TEST-TT-011-16 | backend | REQ-TT-011-21, REQ-TT-011-23 | Role matrix: admin and editor write; reviewer comments only; auditor reads only; all roles read |
| TEST-TT-011-17 | backend | REQ-TT-011-22, REQ-TT-011-31 | Non-member gets 404 on every endpoint and every MCP tool; path id of another project gives 404 |
| TEST-TT-011-18 | backend | REQ-TT-011-23, REQ-TT-011-24 | Canvas of project A never includes project B's notes or groups |
| TEST-TT-011-19 | backend | REQ-TT-011-25 | Two patches of the same field both return 200; the last value is stored; different fields both kept |
| TEST-TT-011-20 | backend | REQ-TT-011-12 | Each change publishes the right `note.*` or `note_group.*` event with `project_id` |
| TEST-TT-011-21 | backend (MCP) | REQ-TT-011-26 | The four tools return the right data; a refused call raises `ToolError` with a readable message |
| TEST-TT-011-22 | migration | REQ-TT-011-32 | Upgrade, downgrade (refuses while note comments exist), seeded comment rows kept; `alembic check` clean |
| TEST-TT-011-23 | e2e | REQ-TT-011-01, REQ-TT-011-03, REQ-TT-011-04, REQ-TT-011-05 | Create a note, edit text and colour in place, move, resize, delete with confirmation. Screenshot `canvas-notes` |
| TEST-TT-011-24 | e2e | REQ-TT-011-10, REQ-TT-011-11 | Double-click creates a note and opens it; pan, zoom limits, fit all; reviewer sees no create control |
| TEST-TT-011-25 | e2e | REQ-TT-011-06, REQ-TT-011-07, REQ-TT-011-08 | Drag a group and its notes move; drag a note out and it leaves the group. Screenshot `canvas-groups` |
| TEST-TT-011-26 | e2e (two pages) | REQ-TT-011-12, REQ-TT-011-13 | A change on one page shows on the other within 1 s; the remote move animates |
| TEST-TT-011-27 | e2e | REQ-TT-011-14, REQ-TT-011-15, REQ-TT-011-16 | Make idea and Make task from the note menu; the link shows on the note. Screenshot `canvas-convert` |
| TEST-TT-011-28 | e2e | REQ-TT-011-17 | Claude's note shows the "Claude" badge; a user note does not |
| TEST-TT-011-29 | e2e | REQ-TT-011-18 | Comment on a note; count shown; the thread shows only that note's comments |
| TEST-TT-011-30 | e2e | REQ-TT-011-21, REQ-TT-011-22, REQ-TT-011-23 | Reviewer and auditor see the right controls; a non-member sees no Canvas tab. Screenshot `canvas-roles` |
| TEST-TT-011-31 | e2e | REQ-TT-011-28 | 300 notes visible within 2 s; drag starts within 100 ms of pointer down |
| TEST-TT-011-32 | e2e (reduced motion) | REQ-TT-011-29 | With reduced motion, computed transition and animation durations are 0s; remote move does not animate |
| TEST-TT-011-33 | backend and e2e | REQ-TT-011-30 | `<script>` and `onerror` text shows as text; non-http links are not rendered as links |

All tests carry their ids in the name or docstring, for example `"""TEST-TT-011-01 verifies REQ-TT-011-01."""`.
The ids in this table are written as `TEST-TT-011-NN` in the test code.
