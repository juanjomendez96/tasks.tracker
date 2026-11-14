---
title: "Verification: TT-045"
summary: "Which test verified which requirement of TT-045, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-045"]
aliases: ["TT-045"]
related: []
updated: 2026-11-07
---

# Verification: TT-045

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: TEST-TT-045-01 failed on the old `_stream` for the stated reason: 50 events on one project
cost 150 database statements (three per event); with the fix the same burst costs at most 3.
TEST-TT-045-02 passed on the old code as well: it guards the delivery rule (publish order, other
projects filtered out, no-project events to everyone, a removed member cut off at the next batch) that
batching must keep, and it passes unchanged after the change. TEST-TT-007-40 and TEST-TT-041-10 (the
earlier stream tests) pass unchanged; `test_events_published` now reads the first event of a batch.

`make check` on 21097e5: backend 463 passed, ruff and format clean, `alembic check` no changes,
typecheck and build clean, unit tests 124 OK, browser tests 158 passed (live-update specs included).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-045-01 | REQ-TT-045-01 | `make check` (backend 463 passed) | 21097e5 | 2026-11-07 | pass |
| TEST-TT-045-02 | REQ-TT-045-02 | `make check` (backend 463 passed) | 21097e5 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The rule is `who_can_see` (TT-041's many-pairs form): enabled account, owner only on a personal project,
  else a membership or the stored application role auditor. The old `can_see` used `project_role` with the
  principal's role; both read the account fresh. `who_can_see` now loads users with `populate_existing`,
  so a session that already holds the user still sees a disable at once (the old `can_see` refreshed too).
- No state is kept between batches: a removal takes effect at the next batch. Events queued in the same
  batch as the removal may still go out, the same window as before (one event checked just before).
- A batch is at most the queue (100, drop-oldest unchanged), so one batch is one `who_can_see` over at most
  100 project ids.
- `can_see` now has no caller in the app, only TEST-TT-041-10; it stays as the one-project form of the
  same rule.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
