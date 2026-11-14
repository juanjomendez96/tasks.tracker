---
title: "Requirements: TT-059"
summary: "Requirements of TT-059: A mention in a task comment notifies the person; Mentioning someone who cannot see the task is silent; No notification to yourself and 10 more."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Requirements: TT-059

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 13 requirements._

### REQ-TT-059-01: A mention in a task comment notifies the person
- **Statement:** WHEN a task comment is saved through REST or MCP `add_comment`, the system shall find each `@username` in the saved text and, in the same transaction, create one `mention` notification per mentioned person who has an enabled account and can read the task's project (`permissions.readers`), naming the actor (person and channel), the task and the comment.
- **Type:** functional
- **Source:** ticket "Mentions"; scope D2, D7, D8
- **Acceptance criteria:**
  - `@the.reviewer` and `@The.Reviewer` notify the reviewer once, even when written twice; a trailing full stop is not part of the name; `bob@example.com` mentions nobody.
  - A comment by Claude (MCP) notifies with actor `claude`.

### REQ-TT-059-02: Mentioning someone who cannot see the task is silent
- **Statement:** IF a comment mentions an unknown username, a disabled account, or a person who cannot read the task's project, THEN the system shall save the comment unchanged, create no notification for that name, and answer exactly as for a comment without that mention.
- **Type:** security
- **Source:** scope G1a
- **Acceptance criteria:**
  - Outsider, application auditor without membership, disabled member and an unknown name: 201, no notification; on a personal project only the owner can be notified.

### REQ-TT-059-03: No notification to yourself
- **Statement:** WHEN a comment mentions the principal's own user, the system shall not notify that person.
- **Type:** functional
- **Source:** ticket; scope D6
- **Acceptance criteria:**
  - A person mentioning themselves, and Claude with their token mentioning them, create nothing.

### REQ-TT-059-04: A person lists their own notifications
- **Statement:** WHEN a person asks for `GET /api/me/notifications`, the system shall return only their own notifications, newest first, at most `limit` (default 20, at most 100) older than the `before` id when given, with the number of their unread notifications.
- **Type:** functional, security
- **Source:** ticket "Notifications"
- **Acceptance criteria:**
  - Each item has id, kind, actor, actor username, created and read times, and (when visible) the task's id, key, title, project slug and board slug; another person's notifications never appear.

### REQ-TT-059-05: A task the person can no longer see stays hidden
- **Statement:** WHILE the recipient cannot see the project of a notification's task, the system shall list the notification with `task` empty and `access: false`, without the task's key, title, project or board.
- **Type:** security
- **Source:** ticket "Access"; scope D10
- **Acceptance criteria:**
  - After removal from the project, the item has no title or key in the JSON; it is still counted and can be marked read.

### REQ-TT-059-06: Marking notifications read
- **Statement:** WHEN a person posts to `POST /api/me/notifications/read` with `ids` or with `all: true`, the system shall set the read time of those of their own unread notifications, ignore ids that are not theirs, and return their unread count.
- **Type:** functional, security
- **Source:** ticket "Bell"
- **Acceptance criteria:**
  - Another person's id is left unread; `all` marks every own one; a body with neither is 422.

### REQ-TT-059-07: Live notifications reach only the recipient
- **Statement:** WHEN a notification is created or marked read, the system shall publish one event on the live stream that is delivered only to the open streams of the recipient, whatever projects other people can see.
- **Type:** functional, security
- **Source:** ticket "Live"
- **Acceptance criteria:**
  - The recipient's stream receives `notification.created`; another member's and an outsider's streams do not.

### REQ-TT-059-08: Notifications are kept 90 days
- **Statement:** WHEN the scheduler ticks, the system shall delete every notification created more than 90 days before the current time.
- **Type:** functional (data)
- **Source:** scope G1b
- **Acceptance criteria:**
  - With the frozen clock, a notification 89 days old stays and one 91 days old is gone after `scheduler.tick()`.

### REQ-TT-059-09: Claude reads its person's notifications
- **Statement:** WHEN Claude calls `list_notifications`, the system shall return the token owner's notifications as REQ-TT-059-04 and REQ-TT-059-05 do, each with an `unread` flag, and offer no way to mark them read.
- **Type:** functional
- **Source:** scope D5
- **Acceptance criteria:**
  - `unread_only=true` returns only unread ones; another person's never appear; calling it marks nothing read.

### REQ-TT-059-10: Who can be mentioned
- **Statement:** WHEN a person who can read a task asks for `GET /api/tasks/{id}/mentionable`, the system shall list the enabled people REQ-TT-059-01 would notify, by username, and answer 404 for a task they cannot see.
- **Type:** functional, security
- **Source:** ticket "Mentions"; scope G1a
- **Acceptance criteria:**
  - Members of every role, not outsiders, application auditors or disabled people; on a personal project only the owner.

### REQ-TT-059-11: The bell
- **Statement:** WHILE a person is signed in, the UI shall show a Notifications bell with their unread count in the sidebar footer (icon and count only in the collapsed rail) and in the phone top bar; opening it shall list their notifications newest first with who, which task and when, offer "Mark all as read", and opening an item shall show the task's dialog on its board (`?task=`) and mark it read.
- **Type:** functional (UI)
- **Source:** ticket "Bell"
- **Acceptance criteria:**
  - A new mention raises the count without a reload; clicking it opens the task and lowers the count; "Mark all as read" clears the count; a lost task reads "a task you can no longer see".

### REQ-TT-059-12: The mention picker and chips
- **Statement:** WHEN a person types `@` in a task's comment box, the UI shall offer the task's mention candidates matching what follows, chosen with the arrow keys and Enter (or a click), inserting `@username `; and a saved comment shall show each mention of a current candidate as a chip.
- **Type:** functional (UI)
- **Source:** ticket "Mentions"; scope D11
- **Acceptance criteria:**
  - `@rev` then Enter writes `@<reviewer> `; Escape closes the picker; a mention of a non-candidate stays plain text.

### REQ-TT-059-13: The table
- **Statement:** WHEN migration 0022 runs, the system shall create the `notifications` table matching the model (recipient, kind, actor, actor user, task, comment, created and read times), and drop it on downgrade.
- **Type:** functional (data)
- **Source:** build notes
- **Acceptance criteria:**
  - Upgrade, downgrade and upgrade succeed; `alembic check` is clean.
