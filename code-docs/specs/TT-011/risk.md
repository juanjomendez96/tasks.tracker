---
title: "Risk analysis: TT-011"
summary: "Risk of TT-011: Unauthorised reading or changing of a canvas; Two people overwrite each other's change; Slow canvas with many notes and 10 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-011"]
aliases: ["TT-011"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-011

_Status: draft for gate G2 (pending maintainer approval). Class A, so this is a screen with the controls
written as requirements. Scales used: severity minor / moderate / serious; probability low / medium.
"Not acceptable before control" means the risk must have a control before build. There is no project
risk management plan in the repository; the scale above is the one used here._

### RISK-TT-011-01: Unauthorised reading or changing of a canvas
- **Category:** security (ISO 27001)
- **Hazard / threat:** A user outside the project, or a reviewer or auditor, reads or changes notes.
- **Sequence of events:** A canvas endpoint or MCP tool checks only that the user is logged in, or the UI hides a button but the API still accepts the call.
- **Harm:** Team text is read or changed by someone who should not see it or change it.
- **Severity:** serious  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-011-21, REQ-TT-011-22, REQ-TT-011-23, REQ-TT-011-31
- **Residual risk:** acceptable. Checks are in the service layer and tested per role (TEST-TT-011-16, TEST-TT-011-17).

### RISK-TT-011-02: Two people overwrite each other's change
- **Category:** data integrity (GxP screen, ALCOA+)
- **Hazard / threat:** Two members change the same field at the same time, and one change is lost without anyone noticing.
- **Sequence of events:** Two PATCH requests arrive for the same field; the second one replaces the first.
- **Harm:** A note has a position or text that the user did not expect. No safety harm.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-25 (last move wins, both screens show the result), REQ-TT-011-12 (live update)
- **Residual risk:** acceptable. Each change is a patch of one field, so changes to different fields do not collide. The loser of a same-field race sees the winning value within a second.

### RISK-TT-011-03: Slow canvas with many notes
- **Category:** usability (performance)
- **Hazard / threat:** With a few hundred notes the page is slow to open or drag, and people stop using it.
- **Sequence of events:** All notes are rendered as DOM elements on every change; each drag re-renders the whole canvas.
- **Harm:** Frustration; the feature is not used. No safety harm.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-28
- **Residual risk:** acceptable at a few hundred notes. Above that, virtualised rendering is a follow-up.

### RISK-TT-011-04: Script stored in note text
- **Category:** security (ISO 27001)
- **Hazard / threat:** A note holds HTML or script that runs in another user's browser (stored cross-site scripting).
- **Sequence of events:** Note text is rendered as raw HTML.
- **Harm:** Session or token theft in the browser of a team member.
- **Severity:** serious  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-011-30
- **Residual risk:** acceptable. Markdown renders with raw HTML off and links limited to http and https (TEST-TT-011-33).

### RISK-TT-011-05: Comment migration loses or mislinks existing comments
- **Category:** data integrity (GxP screen, ALCOA+)
- **Hazard / threat:** Making `task_id` nullable and adding `note_id` moves or drops existing comments, or a comment ends up with both or neither target.
- **Sequence of events:** Migration rewrites rows, or the new check constraint is added before existing data is checked.
- **Harm:** Task history is lost. No safety harm.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-011-19 (check constraint), REQ-TT-011-20 (task comments keep working), REQ-TT-011-32 (migration rehearsed on a restored copy, row counts checked)
- **Residual risk:** acceptable.

### RISK-TT-011-06: Free text kept longer than needed
- **Category:** privacy (GDPR)
- **Hazard / threat:** Team text, including personal data someone typed, stays in the database after a note is deleted.
- **Sequence of events:** Deleting a note or a project does not remove its comments or its notes.
- **Harm:** A data subject cannot have their text removed. Low impact for a single local user.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-05 (deletion removes the note and its comments); project deletion cascades to notes and groups (foreign keys with ON DELETE CASCADE).
- **Residual risk:** acceptable.

### RISK-TT-011-07: Conversion creates an item in the wrong place or with too much text
- **Category:** data integrity
- **Hazard / threat:** "Make idea" or "Make task" creates the item in another project, or the title is longer than the field allows.
- **Sequence of events:** A board or project id from another project is used; the title is copied without a cut.
- **Harm:** Items in the wrong project; a failed save. No safety harm.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-14 (title cut to the idea title limit), REQ-TT-011-15 (board must belong to the project), REQ-TT-011-31
- **Residual risk:** acceptable.

### RISK-TT-011-08: Canvas stays stale after a dropped connection
- **Category:** data integrity
- **Hazard / threat:** A user works on a canvas that no longer matches the server after the live connection drops.
- **Sequence of events:** SSE events are missed while the connection is down.
- **Harm:** A user acts on old positions. Minor.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-12 (reload the canvas once after a reconnect)
- **Residual risk:** acceptable.

### RISK-TT-011-09: Claude's notes mistaken for a person's
- **Category:** data integrity (ALCOA+ attributable)
- **Hazard / threat:** A note written by Claude is shown as written by a team member, or the reverse.
- **Sequence of events:** Author is not stored, or the MCP tools store `user`.
- **Harm:** Wrong attribution of an idea. Minor.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-17
- **Residual risk:** acceptable.

### RISK-TT-011-10: Invalid coordinates or sizes break the layout
- **Category:** data integrity
- **Hazard / threat:** A note has `NaN`, a huge position or a zero size and cannot be found or dragged again.
- **Sequence of events:** A client sends a value the server does not check.
- **Harm:** A note is lost on the canvas until deleted. Minor.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-02, REQ-TT-011-04
- **Residual risk:** acceptable.

### RISK-TT-011-11: A group move leaves some notes behind
- **Category:** data integrity
- **Hazard / threat:** Moving a group moves some of its notes but not all, because the move is done one note at a time.
- **Sequence of events:** One request fails half-way.
- **Harm:** Group layout is broken. Minor.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-011-07 (one transaction)
- **Residual risk:** acceptable.

### RISK-TT-011-12: Keyboard-only users cannot move notes
- **Category:** usability (accessibility)
- **Hazard / threat:** Moving and grouping need a pointer, so a keyboard-only user cannot rearrange the canvas.
- **Sequence of events:** Notes are moved by dragging only in the first version.
- **Harm:** A user is excluded from rearranging notes. They can still read, edit, comment and convert.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** none (accepted: keyboard moving is out of scope for the first version, see scope.md; the rest of the canvas can be used from the keyboard; a follow-up is needed)
- **Residual risk:** acceptable, to be reviewed when a keyboard user needs it.

### RISK-TT-011-13: Claude's MCP identity has more rights than a person's role
- **Category:** security (ISO 27001)
- **Hazard / threat:** The MCP service identity can write notes in every project, even where its role would not allow it.
- **Sequence of events:** MCP tools skip the role check, or the identity is given the editor role everywhere.
- **Harm:** Claude changes a project it should only read. Moderate.
- **Severity:** moderate  **Probability:** low  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-011-26 (MCP tools call the same service checks as the API and refuse without the write role). Assumption A-1 in scope.md is to be confirmed at G1.
- **Residual risk:** acceptable once A-1 is confirmed.

## Privacy screen (GDPR)
- **Personal data processed:** note text and group titles typed by the team (free text, may contain personal data someone types); the author label (`user` or `claude`); comment text on notes; activity log rows for note changes.
- **Lawful basis / special-category condition:** N/A. Single-user local app as configured in config.md; no health data is intended. If a note holds health data, that is a use outside the intended purpose, and the user is told so in the UI help text.
- **DPIA needed or updated:** no. No large-scale processing, no new processor, no transfer outside the local stack.
