---
title: "Comments and mentions"
summary: "A markdown comment thread per task (and per canvas note), written by people or Claude, with @username mentions that notify the person in the app."
type: "feature"
tags: ["feature", "comments", "notifications"]
aliases: ["TT-059", "notifications", "comments"]
related: ["[[features/tasks]]", "[[features/canvas]]", "[[svc-comments]]", "[[svc-notifications]]", "[[ui-board]]", "[[ui-projects]]", "[[0007-comments-attach-to-a-task-or-a-note]]", "[[0015-notifications-one-table-per-user-events]]"]
source: ["backend/app/services/comments.py", "backend/app/services/notifications.py", "backend/app/api/comments.py", "backend/app/api/me.py", "frontend/src/features/board/TaskComments.tsx", "frontend/src/features/board/MarkdownBlock.tsx", "frontend/src/features/projects/Notifications.tsx"]
updated: 2026-11-14
---

# Comments and mentions

## What it does

Each task has a comment thread (markdown, from you or from Claude). It is a good place for what a Claude
session found out or decided, with the session id.

Type `@` in a task's comment box to mention someone: it offers the people who can read the project (arrow
keys and Enter pick one), and a mention shows as a chip. The person gets a notification: the **bell** next
to your account menu (in the top bar on a phone) shows how many are unread, lists who mentioned you, on
which task and when, opens the task, and has **Mark all as read**. Claude's comments mention people the
same way. Mentioning someone who cannot see the task, or yourself, sends nothing. Notifications are kept
for 90 days; one about a task you can no longer see says only that.

## How it works

- **Comments.** [`comments`](../modules/svc-comments.md): a thread per task, author `user` or `claude`, oldest first, deleted with the task. There is no editing. A comment belongs to exactly one target, a task or a canvas note (`ck_comments_one_target`, [ADR-0007](../adr/0007-comments-attach-to-a-task-or-a-note.md)); note comments use the same service through `list_note_comments` and `add_note_comment`. Adding one is recorded in the history.
- **Mentions.** `comments.add_comment` (REST and MCP) calls `notifications.notify_mentions` in the comment's transaction: each `@username` in the saved text (lower-cased, a trailing `.`, `-` or `_` dropped, never inside a word or an e-mail) of an enabled member who can read the project, other than the author, gets one `Notification(kind="mention")`. Anyone else stays plain text, silently: refusing would reveal who exists ([ADR-0015](../adr/0015-notifications-one-table-per-user-events.md)).
- **Live.** After the commit `announce` publishes `notification.created` with `events.publish(..., user_id=)`, which the stream sends to that user only, with no project check.
- **API.** `GET /api/me/notifications` (`limit`, `before`, `unread`), `POST /api/me/notifications/read` (`ids` or `all`; others' ids are ignored) and `GET /api/tasks/{id}/mentionable` (the picker). MCP `list_notifications` is read only. Task access is checked when listing: no visibility means `task: null`, `access: false`. `scheduler.tick` prunes rows older than 90 days.
- **UI.** `CommentThread` takes `people` (canvas notes pass none); `MarkdownBlock` takes `mentions` and chips only current candidates; `NotificationBell` in `features/projects/Notifications.tsx` opens `?task=` with `state: { dialog: "task" }`. A new notification kind is a `kind` value plus a sentence there.
- **Claude.** Claude leaves what a session found out with `add_comment` and reads comments back in `get_task`.

## Source and tests

Source:

- [`backend/app/services/comments.py`](../../backend/app/services/comments.py)
- [`backend/app/services/notifications.py`](../../backend/app/services/notifications.py)
- [`backend/app/api/comments.py`](../../backend/app/api/comments.py)
- [`backend/app/api/me.py`](../../backend/app/api/me.py)
- [`frontend/src/features/board/TaskComments.tsx`](../../frontend/src/features/board/TaskComments.tsx)
- [`frontend/src/features/board/MarkdownBlock.tsx`](../../frontend/src/features/board/MarkdownBlock.tsx)
- [`frontend/src/features/projects/Notifications.tsx`](../../frontend/src/features/projects/Notifications.tsx)

Module pages: [comments](../modules/svc-comments.md), [notifications](../modules/svc-notifications.md), [ui board](../modules/ui-board.md), [ui projects](../modules/ui-projects.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Links and comments* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_comments.py`](../../backend/tests/test_comments.py)
- [`backend/tests/test_notifications.py`](../../backend/tests/test_notifications.py)
- [`e2e/tests/comments.spec.ts`](../../e2e/tests/comments.spec.ts)
- [`e2e/tests/notifications.spec.ts`](../../e2e/tests/notifications.spec.ts)

Decisions: [ADR-0007](../adr/0007-comments-attach-to-a-task-or-a-note.md), [ADR-0015](../adr/0015-notifications-one-table-per-user-events.md).

See also: [tasks](tasks.md), [canvas](canvas.md).
