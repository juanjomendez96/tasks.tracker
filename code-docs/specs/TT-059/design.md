---
title: "Design: TT-059"
summary: "Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). ADR-0015 (notifications: one table, per-user live events)."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Design: TT-059

_Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). ADR-0015
(notifications: one table, per-user live events)._

## Data (migration `0022_notifications`, down_revision `0021`)
`notifications`:

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | newest first = highest id |
| `user_id` | FK `users.id`, not null | the recipient |
| `kind` | varchar(20), not null | `mention` (more kinds later, no check constraint) |
| `actor` | varchar(10), not null | `user` or `claude` (`Principal.actor`) |
| `actor_user_id` | FK `users.id`, nullable | who acted |
| `task_id` | FK `tasks.id` `ON DELETE CASCADE`, nullable | |
| `comment_id` | FK `comments.id` `ON DELETE CASCADE`, nullable | |
| `created_at` | timestamptz, not null | set from `clock.now()` |
| `read_at` | timestamptz, nullable | |

Index `ix_notifications_user_id_id (user_id, id)` for the list and the unread count. Nullable task and
comment so later kinds need no migration of these columns. No backfill.

## Service (`services/notifications.py`)
- `MENTION = re.compile(r"(?<![\w@.])@([A-Za-z0-9._-]{3,40})")`; `mentioned(text) -> set[str]`: each match
  lower-cased, plus the same name without trailing `.`, `-`, `_` (so "@alice." finds alice).
- `notify_mentions(db, principal, task, comment) -> list[int]`: no names → []; else the enabled users whose
  username is mentioned, who are in `permissions.readers(task.project_id)` and are not `principal.user_id`;
  one `Notification(kind="mention")` each; returns the recipients. Caller commits.
- `announce(recipients)`: `events.publish("notification.created", {}, user_id=r)` after the commit.
- `mentionable(db, principal, task_id) -> list[User]`: `tasks.get_task` (read), then enabled readers by username.
- `list_mine(db, principal, limit=20, before=None, unread_only=False) -> NotificationsOut`: own rows by id
  desc; tasks of the page loaded once (with board slug); `permissions.visible_projects` once for the page's
  projects; an invisible task gives `task=None, access=False`. `unread` counted over all own rows.
- `mark_read(db, principal, ids | all) -> int`: `UPDATE ... WHERE user_id = me AND read_at IS NULL [AND id IN ids]`;
  commits; publishes `notification.read` for the caller; returns the unread count.
- `prune(db) -> int`: delete rows with `created_at < clock.now() - 90 days`; commits.

## Hooks into existing code
- `comments.add_comment`: after the flush, `recipients = await notifications.notify_mentions(...)`; after the
  commit, `notifications.announce(recipients)`. MCP `add_comment` calls the same service.
- `events.publish(event, data, project_id=None, user_id=None)`: the queued item carries `user_id`.
  `api/events._stream`: an item with a `user_id` goes only to that principal's user (no project check);
  the project set of the batch leaves it out.
- `scheduler.tick()`: `await notifications.prune(db)` at the start of each tick.

## REST (`api/me.py`, `api/comments.py`)
- `GET /api/me/notifications?limit=&before=` → `NotificationsOut {items, unread}`.
- `POST /api/me/notifications/read` body `{ids: [int]}` or `{all: true}` (neither → 422) → `{unread}`.
- `GET /api/tasks/{task_id}/mentionable` → `list[CandidateOut]`.
- `NotificationOut`: `id, kind, actor, actor_username, created_at, read_at, access, task: {id, key, title,
  project_slug, board_slug} | null, comment_id`. `comment_id` is null when access is lost too.
- MCP coverage: `/me/notifications` → `list_notifications`; the read route and `mentionable` excluded with
  reasons (marking read stays in the UI, D5; the picker's list, Claude writes usernames and the server checks).

## MCP
`list_notifications(unread_only: bool = False, limit: int = 20)` → `{"unread": n, "notifications": [... each
with "unread": bool]}`. Read only.

## Frontend
- `lib/types.ts` `AppNotification`, `NotificationsPage`; `api.notifications()`, `api.markNotificationsRead()`,
  `api.mentionable(taskId)`; `useNotifications()` (`["notifications"]`), `useMentionable(taskId)` (`["mentionable", id]`).
- `lib/sse.ts`: `notification.created`, `notification.read` → `["notifications"]`; `member` also refreshes `mentionable`.
- `features/projects/Notifications.tsx` `NotificationBell({ collapsed, placement })` on `dropdown-menu.tsx`:
  trigger `Notifications` (`aria-label` "Notifications, N unread"), count badge; content header with
  "Mark all as read"; items `<actor> mentioned you in <KEY> <title>` / "a task you can no longer see", relative
  time, unread dot; selecting an item marks it read and `navigate("/p/<slug>/b/<board>?task=<id>", { state:
  { dialog: "task" } })`, so the dialog's Close goes back (TT-057 `useDialogParam`).
- `Sidebar.tsx`: a footer wrapper (`mt-auto`) holds the account menu and the bell (a column in the rail);
  the phone top bar puts the bell before the account menu (44px).
- `TaskComments.tsx`: `CommentThread` takes optional `people` (candidates); with it, the textarea becomes a
  combobox: `@query` before the caret opens a `listbox` "Mention someone" (up to 6, by username or display
  name); ArrowUp/Down, Enter or Tab inserts `@username `, Escape closes. `TaskComments` passes
  `useMentionable(taskId)`; canvas notes pass nothing (D4).
- `MarkdownBlock.tsx` takes optional `mentions` (usernames) and a tiny remark plugin that splits text nodes
  (not code or links) into `span.mention` chips (`data-mention`) for names in that list; others stay text.

## Rejected alternatives
- Notifications as activity log rows read per person: the log is append-only, so read state and pruning would need a second table anyway.
- Refusing a comment that mentions an outsider: reveals who exists (G1a).
- Broadcasting with `project_id=None` and filtering in the browser: every person would receive everyone's events (RISK-TT-059-04).
- Pruning on read: a person who never opens the bell would keep rows forever.
- A stored list of mentioned user ids on the comment: chips can be decided from the candidates, and nothing else needs it (YAGNI).
- A new rich-text editor or mention library for the picker: a listbox under the textarea is enough.
