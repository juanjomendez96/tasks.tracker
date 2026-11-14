---
title: "Requirements: TT-045"
summary: "Requirements of TT-045: A burst is checked once per batch; Delivery is still decided at that moment."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Requirements: TT-045

_EARS wording. Status: approved at G2 (see log.md). Total: 2 requirements._

### REQ-TT-045-01: A burst is checked once per batch
- **Statement:** WHEN several events are queued for an open live stream, the stream shall take them as one batch and check the person's access to the batch's distinct projects with a fixed number of database queries, whatever the number of events.
- **Type:** performance
- **Source:** ticket, Expected outcome
- **Acceptance criteria:**
  - 50 events on one project published at once reach a member's stream, in order, with at most 3 database statements in all (before: 150).

### REQ-TT-045-02: Delivery is still decided at that moment
- **Statement:** WHEN a stream sends a batch, it shall send, in publish order, only the events about projects the person can see at the time of that batch's check, and every event that names no project.
- **Type:** functional (security)
- **Source:** ticket; CLAUDE.md ("a deleted project is still told to every page"); REQ-TT-007-40
- **Acceptance criteria:**
  - One batch with events on a project the person is a member of, on one they are not, and with no project: the member's stream sends the first and the last kind, in order, and not the other project's.
  - After the person's membership is removed, the next batch does not send that project's events but still sends an event with no project.
