---
title: "Risk analysis: TT-010"
summary: "Risk of TT-010: Non-admin sees or changes the roadmap; Milestone tampering: cross-project assignment, or a.; The roadmap is slow with many tasks and 9 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-010

_One heading per risk. Every risk has a control that links a requirement, or `none (accepted: <reason>)`. Gate G2 pending maintainer approval._

_Scales (provisional: no risk management plan exists in this repository yet). Severity: **minor** (a planning view is wrong for one user, data stays correct), **major** (data of another user or project is exposed or changed), **critical** (not reachable in this product). Probability: **low**, **medium**, **high**, judged for a single-user local install. Risk before mitigation is **acceptable** only when severity is minor and probability is low or medium._

### RISK-TT-010-01: Non-admin sees or changes the roadmap
- **Category:** security (ISO 27001)
- **Hazard / threat:** a project member who is not an admin reads the roadmap, its milestones or the ideas list through the API, MCP or the page.
- **Sequence of events:** the check is missing in one route or tool, or is done only in the UI, so a direct API call returns the data.
- **Harm:** the planning data of a project is seen by someone who should not see it (the user's own task text and dates; in a team setting, other people's plans).
- **Severity:** major  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-23
- **Residual risk:** acceptable. The check is in the service (not the router), and every route and tool has a test that a non-admin gets a refusal (TEST-TT-010-24). Depends on TT-007 providing the admin check (see scope.md).

### RISK-TT-010-02: Milestone tampering: cross-project assignment, or a non-admin sets a milestone
- **Category:** security (ISO 27001), data integrity (GxP-like audit of changes)
- **Hazard / threat:** a task is given a milestone of another project, or a non-admin changes a task's milestone to alter the plan.
- **Sequence of events:** `milestone_id` is accepted without a project check or without an admin check in the task update path.
- **Harm:** a task appears in another project's plan; a plan is changed by a user who may not manage it.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-010-06, REQ-TT-010-08
- **Residual risk:** acceptable. Both checks run in the service and are tested (TEST-TT-010-06, TEST-TT-010-08).

### RISK-TT-010-03: The roadmap is slow with many tasks
- **Category:** usability (a slow view can push the user to re-plan by hand, which is error-prone)
- **Hazard / threat:** the roadmap takes too long to load or drag with hundreds of tasks.
- **Sequence of events:** one query per task or per link; ECharts re-renders every bar on each drag frame.
- **Harm:** the user stops using the view; no data is lost.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-25, REQ-TT-010-29
- **Residual risk:** acceptable. A query-count test and a timed test with 500 tasks (TEST-TT-010-26, TEST-TT-010-30). The drag spike (design task 0) measures frame time before the build.

### RISK-TT-010-04: A drag or edit leaves a task with start after due
- **Category:** data integrity (GxP-like: the plan must be valid)
- **Hazard / threat:** a drag or a dialog edit stores a start date later than the due date, or a drag sends the two dates as two requests that pass through an invalid state.
- **Sequence of events:** the rule is enforced only in the page, or the drag sends two `PATCH` calls, and the first one leaves start after the old due date.
- **Harm:** a bar with a negative length; the plan shows nonsense.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-02, REQ-TT-010-18 (one `PATCH` for a bar move, server check on every write)
- **Residual risk:** acceptable. Enforced on the server for every write, and tested (TEST-TT-010-02, TEST-TT-010-19).

### RISK-TT-010-05: Users who cannot drag (keyboard or assistive technology) cannot change dates
- **Category:** usability (accessibility). Not a safety or data risk.
- **Hazard / threat:** the chart is a canvas, so bars are not reachable by keyboard and drag is the only way to move a bar.
- **Sequence of events:** a keyboard-only user cannot focus or activate a bar.
- **Harm:** the user cannot re-plan without the mouse.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-33 (focus and Enter open the dialog, where dates are edited with the keyboard), REQ-TT-010-03
- **Residual risk:** acceptable. Keyboard drag is out of scope (scope.md). Tested by TEST-TT-010-34.

### RISK-TT-010-06: Off-by-one date from time zones or two clocks
- **Category:** data integrity
- **Hazard / threat:** the creation date, the today line and the overdue flag use different dates near midnight.
- **Sequence of events:** the browser's local date and the server's UTC date disagree, so a task created late in the evening draws a bar from the wrong day, or a task due today is marked overdue.
- **Harm:** a bar or flag shows a wrong day; the user re-plans from a wrong picture.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-32
- **Residual risk:** acceptable. The server computes all three from one clock; tested with a frozen clock (TEST-TT-010-33). The page displays the server's dates without converting them.

### RISK-TT-010-07: The plan on screen misleads (a wrong bar, a missed conflict or a missing task)
- **Category:** data integrity (the view is a record of the plan)
- **Hazard / threat:** the page or MCP shows a different plan from the data: a task missing, a conflict not flagged, or an arrow for a link whose end is hidden.
- **Sequence of events:** page and MCP build the roadmap separately, or the conflict rule is wrong, or a filter hides a blocker without showing it.
- **Harm:** the user schedules work on a wrong basis; the mistake is found late.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-11, REQ-TT-010-15, REQ-TT-010-24
- **Residual risk:** acceptable. One service builds both outputs (REQ-25), a parity test compares them (TEST-TT-010-25), and conflict rules have boundary tests (TEST-TT-010-16).

### RISK-TT-010-08: Two admins change the same task's dates at the same time
- **Category:** data integrity (ALCOA+ attributable and contemporaneous changes)
- **Hazard / threat:** two admins drag the same bar, and one change overwrites the other without a trace.
- **Sequence of events:** last write wins; the other screen still shows its own bar until it refreshes.
- **Harm:** a date is lost silently; the plan is not what either admin intended.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-010-26 (live refresh), REQ-TT-010-27 (every change recorded with its actor and time)
- **Residual risk:** acceptable for a single-user install. Multi-user locking is out of scope (YAGNI). The history keeps both changes, so the loss is visible. Revisit with TT-011 or a team deployment.

### RISK-TT-010-09: The migration changes existing task data or breaks the schema
- **Category:** data integrity
- **Hazard / threat:** the migration adds a column with a default that rewrites rows, or a foreign key that blocks deletes, or the models drift from the migration.
- **Sequence of events:** the new columns are not nullable, or the migration is written with autogenerate and misses the `ON DELETE SET NULL` rule.
- **Harm:** data is changed on upgrade; a milestone delete fails; CI `alembic check` fails.
- **Severity:** major  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-010-31
- **Residual risk:** acceptable. Columns are nullable with no backfill, `pg_dump` is taken first, the migration is rehearsed on a restored copy, and `alembic check` runs in CI (TEST-TT-010-32).

### RISK-TT-010-10: ECharts has a vulnerability or a version change alters the timeline
- **Category:** security (ISO 27001, SOUP)
- **Hazard / threat:** a known vulnerability in ECharts, or an unpinned version that changes the rendering or the custom-series API.
- **Sequence of events:** the dependency range floats; an update changes the custom-series behaviour that the drag depends on.
- **Harm:** the page is affected by a known issue; the timeline or drag stops working.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-010-30 (exact version in `package.json` and the ADR)
- **Residual risk:** acceptable. SOUP entry in the ADR lists the version, its purpose and its maintenance status; the version changes only through a new ADR or an explicit upgrade task. Runs in the existing `npm` audit.

### RISK-TT-010-11: Motion ignores the reduced-motion setting
- **Category:** usability (accessibility)
- **Hazard / threat:** zoom, drag or the initial render animate for a user who asked for less motion.
- **Sequence of events:** ECharts animation is left on.
- **Harm:** discomfort for some users; no data risk.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-010-28
- **Residual risk:** acceptable. Tested with emulated reduced motion (TEST-TT-010-29).

### RISK-TT-010-12: Claude acts as a project admin without an identity
- **Category:** security (ISO 27001)
- **Hazard / threat:** MCP calls (`create_milestone`, `get_roadmap`, `update_task` with a milestone) pass the admin check because the MCP token has no user identity, or are always refused.
- **Sequence of events:** TT-007 does not define an identity for the MCP token, so the check either fails open or blocks all MCP use.
- **Harm:** a non-admin acts through Claude on the plan, or Claude cannot manage milestones at all.
- **Severity:** major  **Probability:** medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-010-23, REQ-TT-010-04
- **Residual risk:** not yet acceptable. Open question 1 in scope.md must be answered at G1, and the MCP path is refused (fail closed) until then. The build of slice 2 waits for the answer.

## Privacy screen (GDPR)
- **Personal data processed:** task titles, dates, milestone names and descriptions, and idea titles, all written by the user. No new personal data fields.
- **Lawful basis / special-category condition:** not applicable. No health data, no third-party personal data.
- **DPIA needed or updated:** no. The project is a single-user local tool and the change adds no new data subject.
