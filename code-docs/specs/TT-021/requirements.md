---
title: "Requirements: TT-021"
summary: "Requirements of TT-021: Forecast the completion of open tasks; History; Simulation and 8 more."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Requirements: TT-021

_EARS wording. Status: draft for gate G2. Total: 11 requirements._

Terms: a task is **done** when it sits in a done column; its **first done entry** is the earliest move into a
done column (as in TT-009). **Today** is the local date in the caller's time zone.

### REQ-TT-021-01: Forecast the completion of open tasks
- **Statement:** WHEN a project admin asks for a forecast of a target set of open tasks, the system shall return the dates by which all of them are done in 50 %, 85 % and 95 % of the simulated runs.
- **Type:** functional
- **Source:** TT-016 section 7
- **Acceptance criteria:**
  - The response holds `remaining` (number of open tasks in the set), `p50`, `p85`, `p95` (dates) and `runs`.
  - With no open tasks in the set, the dates are absent and `remaining` is 0 ("nothing left").

### REQ-TT-021-02: History
- **Statement:** The system shall build the throughput history from the first done entries of the 42 calendar days before today, one count per local day, including days with zero.
- **Type:** functional
- **Source:** scope.md F1
- **Acceptance criteria:**
  - Exactly 42 day counts; today is not one of them.
  - A task counts once, on the day of its first done entry; re-entries do not count.
  - For the "open tasks" target the history uses the page's board and tag filters; for a milestone target it uses the whole project (F2).

### REQ-TT-021-03: Simulation
- **Statement:** For each run, the system shall walk forward one day at a time from tomorrow, draw one history day uniformly at random with replacement, subtract its count from the tasks left, and record the first day on which none are left; each percentile date is the earliest date reached by at least that share of runs.
- **Type:** functional
- **Source:** TT-016 section 7; scope.md F3
- **Acceptance criteria:**
  - The random source is a parameter; tests pass a seeded `random.Random` and get exact, repeatable dates.
  - Without a test seed, the seed is derived from (project id, today, target), so a reload the same day gives the same dates.
  - A hand-checkable case passes (e.g. history of only 1-per-day days and 5 tasks left → all percentiles = today + 5 days).

### REQ-TT-021-04: Too little history
- **Statement:** IF the history holds fewer than 10 done tasks or no day with a done task, THEN the system shall return no dates, say there is too little history, and still return the history it found.
- **Type:** safety
- **Source:** TT-016 section 7; RISK-TT-021-01 control
- **Acceptance criteria:**
  - `enough_history: false`, no `p50`/`p85`/`p95`, and the done count and window are present.

### REQ-TT-021-05: Horizon
- **Statement:** IF fewer than a percentile's share of runs finish within 730 days, THEN the system shall report that percentile as "not within two years" instead of a date.
- **Type:** safety
- **Source:** RISK-TT-021-01 control; RISK-TT-021-02 control
- **Acceptance criteria:**
  - A run stops at day 730; percentiles that need unfinished runs are `null` with `beyond_horizon: true`.

### REQ-TT-021-06: Milestone forecast
- **Statement:** WHEN a project admin views the milestone rows on the Dates tab, the system shall show, for each milestone with open tasks, its 85 % date and mark it late when that date is after the milestone's target date.
- **Type:** functional
- **Source:** TT-016 sections 4 and 7
- **Acceptance criteria:**
  - The milestone's open tasks are those with that milestone in any board of the project (F2).
  - A milestone with no open tasks shows "done" and no forecast; "too little history" applies as in REQ-TT-021-04.

### REQ-TT-021-07: How many by a date
- **Statement:** WHEN a project admin picks a date after today, the system shall return the number of tasks done by the end of that date in at least 85 % of runs, capped at the tasks left in the target.
- **Type:** functional
- **Source:** TT-016 section 7
- **Acceptance criteria:**
  - A date that is today or earlier is refused with 422.
  - The number is the 15th percentile of the runs' totals up to that date (so 85 % of runs reach at least it).

### REQ-TT-021-08: What the numbers are made of
- **Statement:** WHEN a project admin opens the remaining count or the history of a forecast, the system shall list the tasks behind it, and their number shall equal the count shown.
- **Type:** data integrity
- **Source:** CLAUDE.md analytics rule (number = length of its list)
- **Acceptance criteria:**
  - New drill-down KPIs `forecast_remaining` and `forecast_history` (with the same target parameters).

### REQ-TT-021-09: Only project admins
- **Statement:** WHEN anyone other than a project admin asks for a forecast, the system shall refuse it as the other Analytics endpoints do (404 for non-members, 403 for members without the admin role).
- **Type:** security
- **Source:** CLAUDE.md (access decided in services); RISK-TT-021-03 control
- **Acceptance criteria:**
  - Tested for an editor (403), a non-member (404) and an application auditor without membership (as today's analytics rule).

### REQ-TT-021-10: Cost bound
- **Statement:** The system shall keep runs × simulated days at or below 2,000,000 by lowering the number of runs from 10,000 (never below 1,000), and answer within 1 second on the analytics performance data set (1,000 tasks, 10,000 activity rows).
- **Type:** usability (performance)
- **Source:** CLAUDE.md performance budget; RISK-TT-021-02 control
- **Acceptance criteria:**
  - The response says how many runs were used.
  - The e2e timing test of the Dates tab stays within its budget.
- **Verification note (maintainer, 2026-11-03):** the 1 s budget is evidenced by the browser timing test (TEST-TT-021-10 in `e2e/tests/analytics.spec.ts`); the backend test of the same id is a 3 s regression guard, because shared CI runners sometimes run the backend tests several times slower.

### REQ-TT-021-11: Forecast on the Dates tab
- **Statement:** WHILE the Dates tab is open, the UI shall show a Forecast card with a target picker (open tasks under the filters, or a milestone), the three dates with their confidence, the history used, a "how many by" date field, and the 85 % date with a late mark on each milestone row.
- **Type:** usability
- **Source:** TT-016 page layout
- **Acceptance criteria:**
  - The target and the "by" date live in the URL (`forecast=`, `by=`).
  - Wording says "likely by" and shows the percentage; never a single promised date.
  - "Too little history" and "not within two years" are shown as text, not as dates.
