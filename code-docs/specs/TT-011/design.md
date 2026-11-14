---
title: "Design: TT-011"
summary: "Status: draft for gate G3 (for Class A, G2 and G3 are one approval; pending maintainer approval). Class A: a few lines per item. ADRs are listed below; ADR-0007 is Proposed until G3 is approved."
type: "spec"
status: "draft"
tags: ["spec", "tt-011"]
aliases: ["TT-011"]
related: []
updated: 2026-11-03
---

# Design: TT-011

_Status: draft for gate G3 (for Class A, G2 and G3 are one approval; pending maintainer approval).
Class A: a few lines per item. ADRs are listed below; ADR-0007 is Proposed until G3 is approved._

## Approach
A canvas is a set of notes and groups that belong to one project. The page draws each note and group as an
absolutely positioned element inside one transform layer. Pan and zoom only change that layer's transform on the
client. Dragging uses dnd-kit, as the board does. The server stores positions, sizes, colours, text, group
membership and conversion links. It moves a group's notes in one transaction, runs every role check in the service
layer, and publishes one SSE event per change. The canvas reloads its data on each event, which is small: 300
notes is one query and one JSON response. Note comments reuse the task comment table, generalised with a second
optional target.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| D1: absolutely positioned elements, dnd-kit, no new dependency | Fits the board's existing tools and the first version's needs | tldraw: a large new dependency for drawing features that are out of scope; React Flow: a graph model that notes do not need; SVG only: harder to lay out wrapped markdown text |  |
| Pan and zoom are client state only | Nothing to share yet; avoids writes on every pan | Store viewport on the server: a feature that is out of scope (YAGNI) |  |
| Note and group positions are floats in canvas units | Matches fractional ordering used elsewhere; no rounding drift | Integer pixels: moves and zoom need rounding on every drag |  |
| Group membership is stored on the note (`group_id`), set by the client on drop | One PATCH, one field, one history row | Server computes membership from geometry: duplicates layout logic in the server |  |
| A group move shifts member notes on the server, in one transaction | No partial moves (RISK-TT-011-11) | Client sends one request per note: N requests and partial failure |  |
| One SSE event per change; clients reload the canvas | Simple and correct; a 300-note reload is small | Patch each note in the client cache: more code, more ways to drift |  |
| Comments generalised: optional `note_id`, check constraint for exactly one target | Reuses the thread, count, endpoints and history of tasks (D2) | Separate `note_comments` table: duplicates the comment code and routes. Recorded in [ADR-0007](../../adr/0007-comments-attach-to-a-task-or-a-note.md) |  |
| Converted links as two nullable FKs on the note (`became_idea_id`, `became_task_id`) | Two kinds, one link each; `SET NULL` on delete | A generic links table: YAGNI for two kinds |  |
| Role checks in the service layer; 404 for non-members, 403 for wrong role | Server enforces what the UI hides; "not visible" is not leaked | Hide in the UI only: not a control; a single 403 for all: leaks that the project exists |  |
| Author stored as `user` or `claude` | Same convention as comments | A user table link: TT-007 identity is not needed for display in the first version |  |
| Deleting a group ungroups its notes | No silent removal of notes (REQ-TT-011-09) | Delete the notes too: loses team text the user did not ask to lose |  |
| Last write wins, no version column | Decision D4; patches are per field | Optimistic version check: a 409 for every race, more UI for the same result |  |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| Database | New tables `note_groups`, `notes`. `comments.task_id` nullable, `comments.note_id` added, check constraint `ck_comments_one_target`. | Alembic revision (hand-written). | REQ-TT-011-19, REQ-TT-011-20, REQ-TT-011-32, REQ-TT-011-02 |
| Backend models (`app/models.py`) | `NoteGroup`, `Note`; `Comment` gains `note_id` and the constraint. | SQLAlchemy 2 mapped classes. | REQ-TT-011-01, REQ-TT-011-06, REQ-TT-011-19 |
| Backend schemas (`app/schemas.py`) | `NoteCreate`, `NotePatch`, `NoteOut`, `NoteGroupCreate`, `NoteGroupPatch`, `NoteGroupOut`, `CanvasOut`, `ConvertIdeaIn`, `ConvertTaskIn`; `CommentOut.task_id` optional, `note_id` added. | Pydantic v2 with the rules of REQ-TT-011-02. | REQ-TT-011-02, REQ-TT-011-04, REQ-TT-011-06 |
| Backend service `app/services/canvas.py` (new) | List canvas, create/patch/delete note, create/patch/delete group (group patch moves members), convert note to idea or task. Calls permission checks from TT-007, `events.record` (entity `note` or `note_group`) and `events.publish`. | Functions take `AsyncSession`, the acting identity and ids; commit; raise `NotFound`, `Invalid`, `Forbidden`. | REQ-TT-011-01 to REQ-TT-011-09, REQ-TT-011-14 to REQ-TT-011-16, REQ-TT-011-21 to REQ-TT-011-25, REQ-TT-011-27, REQ-TT-011-31 |
| Backend service `app/services/comments.py` (extended) | `list_comments` and `add_comment` get a note variant (`list_note_comments`, `add_note_comment`); `delete_comment` checks the target. Events carry `note_id` when set. | Same signatures as today, plus note variants. | REQ-TT-011-18, REQ-TT-011-20, REQ-TT-011-21 |
| Backend routes `app/api/canvas.py` (new), `app/api/comments.py` (existing) | Thin wrappers over the service. | See endpoints below. | all API requirements |
| MCP server `app/mcp_server.py` | Four tools over the canvas service with `ToolError` and author `claude`. | `list_notes`, `add_note`, `update_note`, `note_to_idea`. | REQ-TT-011-26, REQ-TT-011-12 |
| Frontend `features/canvas/` (new) | `CanvasPage.tsx`, `CanvasViewport.tsx` (pan, zoom, fit), `NoteCard.tsx`, `GroupArea.tsx`, `NoteThread.tsx`, `canvasApi.ts` (TanStack Query hooks). | Uses the existing `Inline.tsx` pattern, `InlineMarkdown`, `PickBadge`, the dialog and the comment list where it fits. | REQ-TT-011-03, REQ-TT-011-07, REQ-TT-011-10, REQ-TT-011-11, REQ-TT-011-13, REQ-TT-011-17, REQ-TT-011-18, REQ-TT-011-28, REQ-TT-011-29, REQ-TT-011-30 |
| Frontend project navigation | A **Canvas** tab next to Boards, Ideas and Analytics; hidden when the user's project role is none. | Reads the caller's role from the project response (field from TT-007). | REQ-TT-011-22 |
| Frontend SSE (`src/lib/sse.ts`) | `note.*`, `note_group.*` and `comment.*` events with a `note_id` invalidate `['canvas', projectId]`. On reconnect the same query reloads. | Existing SSE channel. | REQ-TT-011-12 |
| Frontend theme (`src/theme.css`) | Note palette tokens (`--note-yellow`, `--note-blue`, `--note-green`, `--note-pink`, `--note-grey`) in every preset, light and dark. | Tokens only, no hard-coded colours. | REQ-TT-011-29 |

## Endpoints
All paths are under `/api`. Every endpoint is refused with 404 for a non-member and 403 for a role that cannot do it
(REQ-TT-011-21, REQ-TT-011-22).

| Method and path | Body | Response | Role |
|---|---|---|---|
| `GET /projects/{id}/canvas` | none | `{notes: [...], groups: [...]}` | any member |
| `POST /projects/{id}/notes` | `text`, `color`, `x`, `y`, `width`, `height`, `group_id?` | `NoteOut` | admin, editor |
| `PATCH /notes/{id}` | any subset of the note fields | `NoteOut` | admin, editor |
| `DELETE /notes/{id}` | none | 204 | admin, editor |
| `POST /projects/{id}/note-groups` | `title`, `color`, `x`, `y`, `width`, `height` | `NoteGroupOut` | admin, editor |
| `PATCH /note-groups/{id}` | any subset; `x` or `y` moves member notes by the same delta | `NoteGroupOut` | admin, editor |
| `DELETE /note-groups/{id}` | none | 204 (member notes get `group_id` null) | admin, editor |
| `POST /notes/{id}/to-idea` | optional `title`, `problem` | `IdeaOut` (note gets `became_idea_id`) | admin, editor |
| `POST /notes/{id}/to-task` | `board` (required), `column?`, optional `title` | `TaskOut` (note gets `became_task_id`) | admin, editor |
| `GET /notes/{id}/comments` | none | list of comments | any member |
| `POST /notes/{id}/comments` | `body` | comment | admin, editor, reviewer |
| `DELETE /comments/{id}` | none | 204 | admin, editor (task comments keep TT-007 rules) |

`NoteOut` fields: `id`, `project_id`, `group_id`, `text`, `color`, `x`, `y`, `width`, `height`, `author`,
`comment_count`, `became_idea_id`, `became_task_id`, `created_at`, `updated_at`.

## Data model

```dot
digraph data {
  rankdir=LR;
  node [shape=box];
  project [label="projects\n(existing)"];
  ng      [label="note_groups\nid, project_id, title, color,\nx, y, width, height"];
  note    [label="notes\nid, project_id, group_id?, text(500),\ncolor, x, y, width, height, author,\nbecame_idea_id?, became_task_id?"];
  comment [label="comments\nid, task_id? | note_id?\nexactly one set (check)"];
  task    [label="tasks\n(existing)"];
  idea    [label="ideas\n(existing)"];
  project -> ng      [label="cascade"];
  project -> note    [label="cascade"];
  ng -> note         [label="group_id, set null"];
  note -> comment    [label="note_id, cascade"];
  task -> comment    [label="task_id, cascade"];
  note -> idea       [label="became_idea_id, set null"];
  note -> task       [label="became_task_id, set null"];
}
```

Columns, in short:
- `note_groups`: `project_id` (FK, cascade, indexed), `title` varchar(80) default empty, `color` varchar(16), `x`, `y` float, `width`, `height` integer, timestamps.
- `notes`: `project_id` (FK, cascade, indexed), `group_id` (FK `note_groups`, set null, indexed, nullable), `text` varchar(500) not null, `color` varchar(16), `x`, `y` float, `width`, `height` integer, `author` varchar(10), `became_idea_id` (FK `ideas`, set null, nullable), `became_task_id` (FK `tasks`, set null, nullable), timestamps.
- `comments`: `task_id` becomes nullable; `note_id` (FK `notes`, cascade, indexed, nullable). Check `ck_comments_one_target`: `(task_id IS NULL) <> (note_id IS NULL)`.

## Events (SSE)
| Event | Payload | Sent by |
|---|---|---|
| `note.created`, `note.updated`, `note.deleted` | `{project_id, note_id}` | canvas service |
| `note_group.created`, `note_group.updated`, `note_group.deleted` | `{project_id, group_id}` | canvas service |
| `comment.created`, `comment.deleted` (existing) | `{project_id, task_id}` or `{project_id, note_id}` | comments service |

## Activity log
`events.record(db, "note", id, action, actor, payload)` and `"note_group"`. Payload: the changed field names, and
for a group move the number of notes moved. Actor is `user` or `claude`. `ActivityLog.entity_type` is a 30-character
string, so no schema change is needed.

## MCP tools
| Tool | Arguments | Behaviour |
|---|---|---|
| `list_notes(project)` | project key or id | Same data as the canvas endpoint, notes only, with ids for the other tools. |
| `add_note(project, text, color?, group?)` | `group` is a group id | Author `claude`. Default colour `yellow`, default position is the next free slot below the existing notes. |
| `update_note(note, text?, color?, group?, x?, y?, width?, height?)` | note id | Author is not changed. Same rules as REST. |
| `note_to_idea(note)` | note id | Same as `POST /notes/{id}/to-idea` with the default title and problem. Returns the idea id. |

Make task is not an MCP tool (YAGNI; the ticket lists four tools).

## Migration plan
1. Take `pg_dump` of the dev database (`make shell-db` or `pg_dump` in the db container) before anything else.
2. Write the revision by hand: create `note_groups` and `notes`; add `comments.note_id`; make `comments.task_id` nullable; add the check constraint; add indexes.
3. Downgrade: refuses with a clear error while any note comment exists; otherwise drops the constraint, the column, and restores `task_id` NOT NULL. No task comment row is touched.
4. Rehearse upgrade and downgrade on a restored copy of the dev database (rows kept, counts checked), then on the dev database.
5. `alembic check` must be clean.

## Frontend structure notes
- Pan and zoom: a single `transform: translate() scale()` layer. Background pointer drag pans. Wheel zooms around the pointer. Limits 25 % to 200 %.
- Drag: note and group are dnd-kit draggables. Drag deltas are divided by the zoom scale. On drop the client PATCHes the new position and the group id from the centre point.
- Remote moves: the element's `left` and `top` change through a CSS transition using the `animate` token; the reduce block in `theme.css` turns it off (REQ-TT-011-29).
- Text: rendered with the existing markdown component, raw HTML off, links limited to http and https (REQ-TT-011-30).
- Conversion: "Make idea" opens the existing new-idea form pre-filled and calls `to-idea` with the edited values. "Make task" opens a small board picker and calls `to-task`.

## How the canvas is built (decided during the build)
- One `div[role=region]` ("Canvas") holds one transform layer (`translate` then `scale`). Pan is a pointer drag on the
  background, zoom is the wheel (around the pointer) and the buttons (x1.25), clamped to 25 % to 200 %. Fit all computes
  the bounding box of notes and groups. Nothing of this is sent to the server.
- Notes and groups are absolutely positioned (`left`, `top`, `width`, `height`). Groups are drawn first and are
  `pointer-events: none` except their header and resize handle, so a double-click or a drag on an empty part of a group
  still reaches the background.
- A drag sets `transform: translate()` on the element (and on the notes of a dragged group) and, on drop, sends one patch
  and updates the query cache at once. A layout effect clears the transform when the new `x`, `y` arrive.
  Items are `memo`ised and read their actions from one stable context object, so a drag or a selection renders two cards
  and not 300 (a context value that changed on every render made a drag start take 126 ms instead of 25 ms).
- A move made by someone else glides: `.glide` in `theme.css` transitions `left` and `top` with the `--glide` token. The
  page remembers its own moves for 600 ms and leaves the class off for them, so the pointer never lags. The existing
  reduce block in `theme.css` turns transitions off, which makes a remote move jump (REQ-TT-011-29).
- Note text is `react-markdown` with `urlTransform` that keeps only `http(s)` links; raw HTML is shown as text.
- Group membership on a drop: the smallest group whose rectangle holds the note's centre; the client sends `group_id`.
- `sse.ts` maps `note` and `note_group` events to the `canvas` query; `comment` events also refresh `note-comments` and
  the canvas (comment count). After the event source reconnects, the canvas is fetched again once.
- Measured on the dev stack (Vite dev server): 300 notes visible after about 0.7 s; a drag starts about 25 ms after the press.

## Architecture view

```dot
digraph canvas {
  rankdir=LR;
  node [shape=box];
  fe    [label="Frontend features/canvas\nclass A"];
  sse   [label="SSE channel\n(existing) class A"];
  api   [label="Routers app/api/canvas.py\nclass A"];
  mcp   [label="MCP tools\nclass A"];
  canvas [label="services/canvas.py\nclass A"];
  comments [label="services/comments.py\nclass A"];
  ideas [label="ideas and tasks services\n(existing) class A"];
  perm  [label="permission checks (TT-007)\nclass A"];
  db    [label="PostgreSQL\nnotes, note_groups, comments\nclass A"];
  fe -> api [label="REST"];
  mcp -> canvas [label="calls"];
  api -> canvas [label="calls"];
  api -> comments [label="note comments"];
  canvas -> comments [label="note comments"];
  canvas -> ideas [label="to-idea, to-task"];
  canvas -> perm [label="every call"];
  canvas -> db;
  comments -> db;
  canvas -> sse [label="publish note.*"];
  sse -> fe [label="invalidate canvas"];
}
```

## Architecture decision records
| ADR | Title | Status | Why |
|---|---|---|---|
| [ADR-0007](../../adr/0007-comments-attach-to-a-task-or-a-note.md) | Comments attach to a task or a note | Proposed (Accepted at G3 approval) | Changes how comment data is stored (`task_id` nullable, `note_id` added, check constraint). Rule 9 of the sdd skill. |

No ADR for the canvas technology: no new software item and no third-party component is added (D1).

## SOUP changes
None. dnd-kit, the markdown renderer and TanStack Query are already in use. No new package.

## Open technical assumptions (to confirm at G2 or G3)
- A-1: MCP calls run as the identity `claude`, which TT-007 gives the editor role on each project (scope.md).
- A-2: TT-007 supplies the caller's project role in the project response (used to hide the tab) and a permission
  helper in the services layer. Names are to be aligned with TT-007 when it lands.
- A-3: the ideas and tasks services already expose creation functions usable from the canvas service.
