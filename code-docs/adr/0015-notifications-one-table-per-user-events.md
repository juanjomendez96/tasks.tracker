---
title: "ADR-0015: Notifications are one table, delivered as per-user live events"
summary: "We will store notifications in one notifications table (recipient, kind, actor and channel, optional task and comment, created and read times), written by one service, services/notifications.py, inside the transaction of the."
type: "adr"
status: "Accepted"
tags: ["adr", "decision"]
aliases: ["ADR-0015", "TT-059"]
related: []
updated: 2026-11-07
---

# ADR-0015: Notifications are one table, delivered as per-user live events

- **Status:** Accepted
- **Date:** 2026-11-07
- **Change:** TT-059
- **Requirements:** REQ-TT-059-01, REQ-TT-059-04, REQ-TT-059-07, REQ-TT-059-08, REQ-TT-059-13
- **Risks:** RISK-TT-059-03, RISK-TT-059-04, RISK-TT-059-05
- **Software items:** backend API (`services/notifications.py`, `services/events.py`, `api/events.py`, `services/scheduler.py`), database, frontend; class A (Tasks Tracker is not a medical device; see `docs/samd/config.md`)
- **Supersedes:** N/A

_Save as `docs/adr/<NNNN>-<slug>.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
TT-059 adds @mentions in task comments and the app's first notifications. Later features ("assigned to
you", "moved to Done") should reuse the same store. Until now every live event belonged to a project (or
to everyone signed in), and the stream checked project access per batch (TT-045). A notification belongs
to one person, must reach that person's open pages at once, and is personal data about who mentioned whom.

## Decision
We will store notifications in one `notifications` table (recipient, `kind`, actor and channel, optional
task and comment, created and read times), written by one service, `services/notifications.py`, inside the
transaction of the change that causes them. We will add `user_id` to `events.publish`: an event with a
user goes only to that user's streams, and is never checked against projects. Access to the task is
checked when the list is read, not when the row is written. Rows older than 90 days are deleted by the
existing scheduler loop.

## Alternatives considered
- Reading the activity log per person: it is append-only, so read state and retention need a table anyway.
- A separate stream endpoint for notifications: a second connection per tab for one kind of event.
- Publishing with no project and filtering in the browser: every person would receive everyone's events.
- Pruning when the list is read: rows of people who never open the bell would stay forever.

## Consequences
- New kinds are a new `kind` value, a sentence in the UI and a call to the service; no migration for the columns already there.
- Live per-user events are available to later features (`events.publish(..., user_id=)`).
- Pruning pauses while `TRACKER_SCHEDULER=off`, as the scheduled reports do.
- A notification for a task the person can no longer see stays, without its title or key.
