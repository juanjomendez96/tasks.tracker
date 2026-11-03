# Scope: TT-011 Canvas with notes for teams to share new ideas

_Change type: feature. Ticket: TT-011. Status: draft for gate G1 (pending maintainer approval)._

## Goal
Give each project one shared **Canvas**: a large free-form space where team members and Claude put short
sticky notes, move, resize and group them, discuss them in a small thread, and turn a note into an idea or
a task with one click. Everyone who can see the canvas sees changes live. This is for the messy early part
of planning, before anything is typed into the Ideas list or the board.

## Problem report
N/A (feature).

## Decisions adopted for this spec
The ticket listed five open decisions, each with a proposal. The maintainer asked for the backlog to be
built without intervention, so each proposal is adopted as the decision below. Every adoption is recorded in
`log.md` as **adopted proposal, pending maintainer confirmation at review**.

| # | Question | Adopted decision |
|---|---|---|
| D1 | Canvas technology | Absolutely positioned notes inside a pannable, zoomable area. Dragging uses dnd-kit, which the board already uses. No new third-party dependency, so no library ADR. |
| D2 | Comments on notes | Generalise comments: a comment has an optional `note_id` next to `task_id`. Exactly one of the two is set, enforced by a database check constraint. The change is recorded in ADR-0003. |
| D3 | Who sees the canvas | Every member of the project, in any role. Non-members see nothing. |
| D4 | Simultaneous moves | Last move wins. Other open canvases update live. No locking. |
| D5 | Canvases per project | One canvas per project. No canvas table. Notes and groups belong to the project. |

Two further choices are made by this spec and are also pending maintainer confirmation:
- **Deleting a group keeps its notes.** The notes stay on the canvas, ungrouped. No note is removed silently.
- **Non-members get 404, members without the right role get 403.** This matches the way "not visible" is
  kept apart from "visible but not allowed" in the other project features.

## Dependencies
| Ticket | Kind | Effect on this change |
|---|---|---|
| TT-007 Login and roles | **Blocking** for the role rules (REQ-TT-011-21 to REQ-TT-011-23) | Needs real users and the project roles admin, editor, reviewer and auditor. Building can start on a branch, but nothing is merged to `main` before TT-007 is merged, because without roles every holder of the token could change every note. |
| TT-008 Home-network access | Soft | Needed only for several devices to share the canvas live. Not needed to build it. |
| TT-010 Roadmap | Related, not blocking | A converted idea later appears in the roadmap "Later" list. Neither ticket needs the other. |

Assumption A-1 (to confirm at G1): MCP calls run as the service identity `claude`, and TT-007 gives that
identity the editor role on each project. Without this the MCP tools cannot write notes.

## In scope
- Notes: create, edit text and colour in place, move, resize, delete (with confirmation). Text is short
  markdown, up to 500 characters. A fixed palette of colours.
- Groups: a titled, coloured area. Dragging a group moves the notes inside it. A note belongs to the group it
  sits in. Groups can be created, renamed, recoloured, moved, resized and deleted.
- Canvas navigation: pan by dragging the background, zoom with the wheel and buttons, "fit all".
- Create a note by double-clicking the canvas or with a "New note" button.
- Convert a note: "Make idea" (new idea in the same project) and "Make task" (task on a chosen board). The note
  keeps a link to what it became.
- Comments on notes: a thread per note, a comment count on the note, reusing the task comment behaviour.
- Live updates over the existing SSE channel for notes, groups and note comments.
- Author on every note: `user` or `claude`. Claude's notes are marked.
- MCP tools: `list_notes`, `add_note`, `update_note`, `note_to_idea`.
- Roles: admin and editor write; reviewer comments; auditor reads; non-members see nothing.
- A **Canvas** tab on the project, next to its boards, Ideas and Analytics.

## Out of scope (possible follow-ups)
- Free drawing, arrows and connectors, images and files, voting, timers, workshop modes.
- Real-time cursors of other people.
- Several canvases per project, templates, export (PNG, PDF).
- Keeping zoom and position in the URL (a follow-up if sharing a view is wanted).
- Note to task through MCP (`note_to_idea` only, as the ticket lists). YAGNI.
- Keyboard moving of notes. Pointer dragging only in the first version; see RISK-TT-011-12.
- Locking a note while someone drags it (D4 chose last move wins).
- Any change to the task dialog or the board.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`backend/app/api`, `backend/app/services`) | A | New `canvas` service and routes. Comments service and routes extended for notes. |
| MCP server (`backend/app/mcp_server.py`) | A | Four new tools over the canvas service. |
| Frontend (`frontend/`) | A | New `features/canvas/` folder, Canvas tab, SSE invalidation for note events. |
| Database (PostgreSQL 17, `backend/alembic`) | A | Two new tables. `comments.task_id` becomes nullable, `comments.note_id` added, one check constraint. Hand-written migration. |

## Regulatory impact screen
Not a medical device. Class A. Answers below follow the screen in the template.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | No clinical function. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes (low) | Notes hold free text that the team writes, and the author name. Same category as task text (config.md). Analysed in `risk.md`, privacy screen. Not health data. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Role checks on every canvas call and MCP tool (RISK-TT-011-01). Markdown rendering of user text (RISK-TT-011-04). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | yes (low) | Note and group changes are added to the activity log. The project is not a GxP system, so these are not GxP records. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | dnd-kit and the existing markdown renderer are already in use. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | New Canvas tab. User docs (README, data model, MCP tools) updated in the docs task. |

## Safety impact
No patient or clinical safety impact. The main risks are unauthorised access to team text, lost edits when two
people change the same note, slow rendering with many notes, and stored script in note text. Each has a control
in `risk.md`.
