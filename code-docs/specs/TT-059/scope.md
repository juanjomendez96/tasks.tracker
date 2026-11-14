---
title: "Scope: TT-059 @mentions in task comments, with in-app notifications"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-059 (from idea #470). Status: G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Scope: TT-059 @mentions in task comments, with in-app notifications

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-059
(from idea #470). Status: G1 approved by the main session on the maintainer's behalf (delegation,
2026-11-07); see log.md._

## Goal
Typing `@` in a task comment suggests the people who can read the task's project. Each person mentioned
gets a notification in the app: a bell with an unread count lists who mentioned them, on which task and
when, and opens the task from there. The notification store is one table and one service, so later kinds
("assigned to you", ...) can be added without a new design.

## Decisions (taken by the main session for the maintainer; binding)
| # | Question | Decision |
|---|---|---|
| D1 | Delivery beyond the app | In-app only. No email, no browser push. |
| D2 | Kinds in the first version | Only `mention`. The table (`kind` column) and the service take more kinds later. |
| D3 | Preferences | None per kind. |
| D4 | Where mentions work | Task comments only. Canvas note comments come later (follow-up idea). |
| D5 | MCP | `list_notifications`: read only, the caller's own notifications, each with an `unread` flag. Marking read stays in the UI and REST. |
| G1a | Mentioning someone who cannot see the task | The `@username` stays plain text and nobody is notified; the comment is not refused, so a refusal cannot reveal who exists. The picker offers only `permissions.readers` (on a personal project only its owner). |
| G1b | Retention | 90 days, pruned by the existing scheduler loop (`scheduler.tick`). Tests use the frozen clock. |

Further decisions taken by the building agent (within the ones above):

| # | Question | Decision |
|---|---|---|
| D6 | Self-mention | Nothing is sent when the recipient is the principal's own user, Claude acting with that person's token included. |
| D7 | Who can be notified | Enabled people in `permissions.readers(project)` at the time of the comment (members of any role; on a personal project the owner). Application auditors without a membership are not notified (as TT-047). |
| D8 | A mention repeated in one comment | One notification per person per comment. |
| D9 | The task or the comment is deleted | Its notifications go with it (`ON DELETE CASCADE` on both), as a task's comments do. |
| D10 | Lost access | The notification stays; the API gives no task key, title or link, and the UI says "a task you can no longer see". |
| D11 | Chips | A mention renders as a chip when the person is one of the task's current mention candidates; anyone else stays plain text. |

## In scope
- `notifications` table (migration 0022) and `Notification` model.
- `services/notifications.py`: parse mentions, create rows in the comment's transaction, list, mark read, prune.
- Per-user live events on the existing `/api/events` stream (`events.publish(..., user_id=)`).
- REST: `GET /api/me/notifications`, `POST /api/me/notifications/read`, `GET /api/tasks/{id}/mentionable`.
- MCP: `list_notifications`; `add_comment` notifies like REST.
- UI: bell with unread count (sidebar footer next to the account menu, phone top bar, icon only in the rail),
  list with "Mark all as read", click opens `?task=` on the task's board and marks it read; `@` picker in
  the comment box; mention chips in comments.
- Docs: CLAUDE.md, README, docs/data-model.md, docs/mcp-tools.md, ADR-0015.

## Out of scope
Email or browser push; kinds other than `mention`; per-kind preferences; mentions in task descriptions,
idea comments or canvas note comments; marking read over MCP; scrolling the dialog to the comment;
deleting single notifications; a notifications page of its own; a live update of the bell when a deleted
comment takes its notification with it (the next refresh shows it); editing comments (there is none).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/notifications.py`, `comments.py`, `events.py`, `scheduler.py`, `api/me.py`, `api/comments.py`, `api/events.py`, `schemas.py`, `models.py`) | A | New service, routes and per-user events. |
| MCP server | A | New `list_notifications`. |
| Frontend (`features/projects/Sidebar.tsx`, new `Notifications.tsx`, `features/board/TaskComments.tsx`, `MarkdownBlock.tsx`, `lib/*`) | A | Bell, picker, chips. |
| Database | A | Migration 0022: one new table, no backfill. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Who mentioned whom is stored for 90 days and then deleted. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Notifications are private to their recipient; live events are filtered per user. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | The activity log is unchanged (a comment is still one `commented` row). |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Bell, picker and chips; docs updated. |

## Safety impact
None (class A).
