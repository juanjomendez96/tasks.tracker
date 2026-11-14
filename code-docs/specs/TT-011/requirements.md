---
title: "Requirements: TT-011"
summary: "Requirements of TT-011: Create a note; Validate note and group fields; Edit text and colour in place and 29 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-011"]
aliases: ["TT-011"]
related: []
updated: 2026-11-03
---

# Requirements: TT-011

_One heading per requirement. Ids are `REQ-TT-011-NN` and never reused. EARS wording ("shall").
Status: draft for gate G2 (pending maintainer approval). Total: 32 requirements._

Roles used below (TT-007): **admin** and **editor** write; **reviewer** reads and comments; **auditor** reads
only; **member** means any of the four. A user with no membership of the project is a **non-member**.

### REQ-TT-011-01: Create a note
- **Statement:** WHEN an admin or editor creates a note in a project, the system shall store its text, colour, x, y, width and height, and return the note with its id, author and timestamps.
- **Type:** functional
- **Source:** scope.md, In scope (notes); D5
- **Acceptance criteria:**
  - A created note is returned with `id`, `project_id`, `text`, `color`, `x`, `y`, `width`, `height`, `group_id` (null by default), `author`, `comment_count` (0) and `became_idea_id` / `became_task_id` (null).
  - The note is stored under the project given in the URL and appears in that project's canvas.

### REQ-TT-011-02: Validate note and group fields
- **Statement:** IF a note or group field is outside its rule, THEN the system shall refuse the request with HTTP 422 and store nothing.
- **Type:** data integrity
- **Source:** RISK-TT-011-10 control
- **Acceptance criteria:**
  - Note text is 1 to 500 characters after trimming. Empty text is refused.
  - `color` is one of the palette values: `yellow`, `blue`, `green`, `pink`, `grey`.
  - `x` and `y` are finite numbers between -100000 and 100000. `NaN` and infinity are refused.
  - Note `width` is 120 to 480 and `height` is 80 to 400 (integers).
  - Group `title` is 0 to 80 characters. Group `width` is 160 to 2000 and `height` is 120 to 2000 (integers).

### REQ-TT-011-03: Edit text and colour in place
- **Statement:** WHEN an admin or editor patches only the text or the colour of a note, the system shall change only that field and record one activity row.
- **Type:** functional
- **Source:** scope.md (edited in place, same pattern as the task dialog)
- **Acceptance criteria:**
  - Other fields of the note are unchanged after the patch.
  - The response is the full updated note.

### REQ-TT-011-04: Move and resize a note
- **Statement:** WHEN an admin or editor patches the x, y, width or height of a note, the system shall store the new values after applying the rules of REQ-TT-011-02.
- **Type:** functional
- **Source:** scope.md (move, resize)
- **Acceptance criteria:**
  - A patch of only `x` and `y` leaves width and height unchanged, and the reverse.
  - A value outside the rule is refused with 422 and the note keeps its old position.

### REQ-TT-011-05: Delete a note
- **Statement:** WHEN an admin or editor deletes a note, the system shall remove the note and its comments, and shall leave any idea or task it became untouched.
- **Type:** functional
- **Source:** scope.md (deleted with a confirmation); RISK-TT-011-06 control
- **Acceptance criteria:**
  - After deletion, `GET` of the canvas no longer lists the note and its comments are gone.
  - The idea or task the note was converted into still exists and still has its own history.
  - The UI asks for confirmation before the request is sent.

### REQ-TT-011-06: Create, rename and recolour a group
- **Statement:** WHEN an admin or editor creates, renames, recolours, moves or resizes a group, the system shall store the new values under the rules of REQ-TT-011-02.
- **Type:** functional
- **Source:** scope.md (groups)
- **Acceptance criteria:**
  - A group is returned with `id`, `project_id`, `title`, `color`, `x`, `y`, `width`, `height`.
  - Only the changed fields differ after a patch.

### REQ-TT-011-07: Moving a group moves the notes inside it
- **Statement:** WHEN a group is moved, the system shall move every note whose `group_id` is that group by the same horizontal and vertical distance, in one database transaction.
- **Type:** functional
- **Source:** ticket (drag a group to move all notes inside it); RISK-TT-011-11 control
- **Acceptance criteria:**
  - Each note in the group has the same relative position after the move.
  - A note that is not in the group does not move.
  - If any part of the move fails, no note and no group position changes.

### REQ-TT-011-08: A note belongs to the group it sits in
- **Statement:** WHEN an admin or editor drops a note, the client shall send the id of the group the note's centre sits in, or null, and the system shall store it.
- **Type:** functional
- **Source:** ticket (a note dragged out of a group leaves it)
- **Acceptance criteria:**
  - A note dropped inside a group's area has that group's `group_id` after the drop.
  - A note dropped outside every group has `group_id` null.
  - A `group_id` of another project is refused with 422 (see REQ-TT-011-31).

### REQ-TT-011-09: Deleting a group keeps its notes
- **Statement:** WHEN an admin or editor deletes a group, the system shall keep its notes on the canvas and set their `group_id` to null.
- **Type:** functional
- **Source:** Decision made by this spec, pending maintainer confirmation (log.md)
- **Acceptance criteria:**
  - Every note of the deleted group still exists, at the same position, with `group_id` null.
  - No note is deleted by a group deletion.

### REQ-TT-011-10: Pan and zoom the canvas
- **Statement:** WHEN a user drags the empty background, the canvas shall pan; WHEN a user scrolls the wheel or presses the zoom buttons, the canvas shall zoom between 25 % and 200 %; WHEN a user presses "fit all", the canvas shall zoom and pan so that every note and group is visible.
- **Type:** usability
- **Source:** ticket (canvas navigation)
- **Acceptance criteria:**
  - Zoom never goes below 25 % or above 200 %.
  - After "fit all", every note and group of the project is inside the visible area.
  - Panning and zooming do not send any request to the server.

### REQ-TT-011-11: Create a note on the canvas
- **Statement:** WHEN a user with the write role double-clicks an empty place on the canvas, or presses "New note", the system shall create a note at that place (or the centre of the view for the button) and open its text for editing.
- **Type:** usability
- **Source:** ticket (double-click or "New note" button)
- **Acceptance criteria:**
  - The new note appears where the double-click happened, with the text editor open.
  - A reviewer or auditor sees neither the double-click action nor the button.

### REQ-TT-011-12: Live updates reach every open canvas
- **Statement:** WHEN a note or group is created, changed, moved, resized, deleted, or a note comment is added or deleted, the system shall publish an SSE event with the project id, and every open canvas of that project shall show the change within 1 second without a page reload.
- **Type:** functional
- **Source:** ticket (live through the existing SSE channel); RISK-TT-011-08 control
- **Acceptance criteria:**
  - Events are named `note.created`, `note.updated`, `note.deleted`, `note_group.created`, `note_group.updated`, `note_group.deleted`, and the existing `comment.created` and `comment.deleted`.
  - After an SSE reconnect the canvas reloads its data once.

### REQ-TT-011-13: Remote moves glide
- **Statement:** WHEN a note changes position because of a change from another user, the canvas shall animate the move with the `animate` motion token of `theme.css`.
- **Type:** usability
- **Source:** ticket (a moved note glides to its new place)
- **Acceptance criteria:**
  - A note moved by someone else transitions over the token duration, not instantly.
  - The user's own drag does not add a delay to the pointer.

### REQ-TT-011-14: Make an idea from a note
- **Statement:** WHEN an admin or editor calls "Make idea" for a note, the system shall create an idea in the note's project with the title and problem taken from the note, and shall store the new idea id on the note.
- **Type:** functional
- **Source:** ticket (Make idea, pre-filled with the note's text)
- **Acceptance criteria:**
  - The default title is the first line of the note text, cut to the idea title limit. The default problem is the full note text.
  - The request body may replace title or problem; the UI uses this to let the user edit the pre-filled text.
  - The idea appears in the project's Ideas list with status `new`.

### REQ-TT-011-15: Make a task from a note
- **Statement:** WHEN an admin or editor calls "Make task" for a note with a board id, the system shall create a task on that board, in its first column unless a column is given, with the title from the first line of the note and the description from the full note text, and shall store the new task id on the note.
- **Type:** functional
- **Source:** ticket (Make task, on a chosen board)
- **Acceptance criteria:**
  - The task appears on the chosen board with the key of its project.
  - A board that belongs to another project is refused with 422.
  - The UI and the response show the task key, for example `TT-012`.

### REQ-TT-011-16: A converted note shows what it became
- **Statement:** WHEN a note has been converted, the system shall return its `became_idea_id` and `became_task_id`, and IF a note is converted again to the same kind, THEN the system shall replace only that kind's link.
- **Type:** functional
- **Source:** ticket (the note stays on the canvas, marked with a link to what it became)
- **Acceptance criteria:**
  - The note card shows "Idea #n" or the task key.
  - Deleting the idea or task clears that link (the link is set to null), and the note stays.

### REQ-TT-011-17: Each note shows its author
- **Statement:** The system shall store the author of every note as `user` or `claude`, and the canvas shall show the author on each note, with Claude's notes marked as Claude's.
- **Type:** functional
- **Source:** ticket (author on each note); RISK-TT-011-09 control
- **Acceptance criteria:**
  - A note created in the UI has author `user`. A note created by an MCP tool has author `claude`.
  - Claude's notes show a "Claude" badge that a user note does not show.

### REQ-TT-011-18: Comments on a note
- **Statement:** WHEN a member with the comment right (admin, editor or reviewer) adds a comment to a note, the system shall store it with the note id and show it in that note's thread only.
- **Type:** functional
- **Source:** ticket (discussion reuses comments); decision D2
- **Acceptance criteria:**
  - The note's `comment_count` increases by one, and the note card shows the count.
  - The comment does not appear in any task's comment list.
  - The comment is recorded in the activity log of the note.

### REQ-TT-011-19: A comment belongs to exactly one target
- **Statement:** The database shall refuse any comment row that has both `task_id` and `note_id` set, or neither.
- **Type:** data integrity
- **Source:** decision D2; RISK-TT-011-05 control
- **Acceptance criteria:**
  - A raw insert with both set, and one with neither set, fails with a check constraint violation.
  - The constraint has the name `ck_comments_one_target`.

### REQ-TT-011-20: Task comments keep working
- **Statement:** The system shall keep every existing task comment, with its `task_id`, and shall keep the task comment endpoints and their responses unchanged.
- **Type:** functional (regression)
- **Source:** RISK-TT-011-05 control
- **Acceptance criteria:**
  - All existing comment tests pass without change to their assertions.
  - After the migration, the number of comment rows is the same as before, and each still has its `task_id`.

### REQ-TT-011-21: Write roles
- **Statement:** IF a user is a reviewer or an auditor, THEN the system shall refuse every request that creates, edits, moves, resizes, groups, deletes or converts a note or group, with HTTP 403. IF a user is an auditor, THEN the system shall also refuse comments with HTTP 403. Deleting a note comment requires admin or editor.
- **Type:** security
- **Source:** ticket (TT-007 roles); RISK-TT-011-01 control
- **Acceptance criteria:**
  - A reviewer can add a comment to a note and cannot change a note.
  - An auditor can read the canvas and cannot change or comment.
  - The check is made in the service layer, not only in the UI.

### REQ-TT-011-22: Non-members see nothing
- **Statement:** IF a user is not a member of the project, THEN the system shall answer every canvas request for that project with HTTP 404, and the UI shall not show the Canvas tab.
- **Type:** security
- **Source:** ticket (non-members see nothing); RISK-TT-011-01 control
- **Acceptance criteria:**
  - Every canvas endpoint, and the four MCP tools for a project the caller cannot access, return 404 or a tool error saying the project was not found.
  - The Canvas tab does not appear in the project navigation for a non-member.

### REQ-TT-011-23: Every member reads the canvas
- **Statement:** WHEN a member of the project in any role requests the canvas, the system shall return all of that project's notes and groups, including each note's author, comment count and conversion links.
- **Type:** functional
- **Source:** decision D3
- **Acceptance criteria:**
  - One request `GET /api/projects/{id}/canvas` returns `{notes, groups}`.
  - An auditor receives the same data as an editor.

### REQ-TT-011-24: One canvas per project
- **Statement:** The system shall keep notes and groups under their project only, with no separate canvas entity, so that a project shows exactly one canvas.
- **Type:** functional
- **Source:** decision D5
- **Acceptance criteria:**
  - The canvas response of project A never contains a note or group of project B.
  - There is no endpoint or table for a second canvas.

### REQ-TT-011-25: Last move wins
- **Statement:** WHEN two members save a change to the same field of the same note, the system shall keep the last saved value and shall not return a conflict error.
- **Type:** data integrity
- **Source:** decision D4; RISK-TT-011-02 control
- **Acceptance criteria:**
  - Two patches of the same field both return 200, and the stored value equals the second one.
  - Patches of different fields by two users are both kept.

### REQ-TT-011-26: MCP tools for the canvas
- **Statement:** The MCP server shall provide `list_notes(project)`, `add_note(project, text, color?, group?)`, `update_note(note, text?, color?, group?, x?, y?, width?, height?)` and `note_to_idea(note)`, each calling the canvas service, raising `ToolError` on failure, and writing author `claude`.
- **Type:** functional
- **Source:** ticket (Claude captures or sorts a brainstorm in a session); RISK-TT-011-13 control
- **Acceptance criteria:**
  - `list_notes` returns the same notes as `GET /api/projects/{id}/canvas`.
  - `add_note` and `update_note` refuse a caller without the write role, with a `ToolError` that Claude can read.
  - `note_to_idea` returns the new idea id.

### REQ-TT-011-27: Changes are recorded
- **Statement:** WHEN a note, group or note comment is created, changed, moved or deleted, the system shall add an activity log row with the entity type `note` or `note_group`, the action, the actor and the changed field names.
- **Type:** data integrity
- **Source:** conventions (CLAUDE.md, services write ActivityLog); GxP screen (attributable)
- **Acceptance criteria:**
  - Each change writes exactly one activity row per request.
  - The actor is `user` or `claude`.
  - A group move is recorded once on the group, with the number of notes moved in its payload. A note's own move is recorded as a change of `x` and `y` only.

### REQ-TT-011-28: The canvas stays usable with 300 notes
- **Statement:** WHEN a project has 300 notes, the canvas shall show them all within 2 seconds of the page opening on the development stack, and a drag shall start within 100 ms of the pointer press.
- **Type:** usability (performance)
- **Source:** ticket (smooth with 300 notes); RISK-TT-011-03 control
- **Acceptance criteria:**
  - The Playwright test measures the time to the last note being visible, and the time from pointer down to the drag starting.

### REQ-TT-011-29: Reduced motion turns animation off
- **Statement:** WHERE the user's system asks for reduced motion, the canvas shall not animate any note, group, zoom or pan.
- **Type:** usability
- **Source:** ticket (respecting reduced motion); CLAUDE.md (reduce block in `theme.css`)
- **Acceptance criteria:**
  - With `prefers-reduced-motion: reduce`, the computed `transition-duration` and `animation-duration` of note and group elements are 0s.
  - A remote move (REQ-TT-011-13) jumps to its place.

### REQ-TT-011-30: Note text is safe to show
- **Statement:** The canvas shall render note text as markdown with raw HTML disabled, so that script or markup in a note's text is shown as text and never runs.
- **Type:** security
- **Source:** RISK-TT-011-04 control
- **Acceptance criteria:**
  - A note containing `<script>` or `<img onerror=...>` shows that text and runs no script.
  - Links in a note open only `http` or `https` URLs.

### REQ-TT-011-31: References stay inside the project
- **Statement:** IF a request names a note, group, board, idea or task that belongs to another project, THEN the system shall refuse it with HTTP 422 (for a body reference) or 404 (for the path item).
- **Type:** security
- **Source:** RISK-TT-011-01 and RISK-TT-011-07 controls
- **Acceptance criteria:**
  - A `group_id` of another project in a note patch is refused with 422.
  - A `board` of another project in "Make task" is refused with 422.
  - A note id of another project in a path is answered with 404.

### REQ-TT-011-32: Migration is safe and checked
- **Statement:** The migration shall upgrade a database that has comment rows and keep every row, shall refuse to downgrade while note comments exist, and `alembic check` shall report no drift after it is applied.
- **Type:** data integrity
- **Source:** RISK-TT-011-05 control; CLAUDE.md (alembic check runs in CI)
- **Acceptance criteria:**
  - Upgrade on a seeded database keeps the comment count and the task ids. Downgrade with no note comments keeps every task comment; downgrade with a note comment present stops with a clear error and changes nothing.
  - `alembic check` is clean.
  - A `pg_dump` is taken and the migration is rehearsed on a restored copy before it is applied to the dev database.
