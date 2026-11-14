---
title: "Risk analysis: TT-009"
summary: "Risk of TT-009: Someone who is not a project admin sees analytics or calls.; Slow answers on a large project make the page unusable; Wrong numbers from data edge cases shown as correct and 7 more."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Risk analysis: TT-009

_One heading per risk. Every risk has a control that links a requirement, or `none (accepted: <reason>)`.
Tasks Tracker is not a medical device and has no risk management plan with numeric scales (see
`docs/samd/config.md`). Severity and probability below use a plain Low / Medium / High scale, and "risk before
control" is judged on the same scale. The screen is for information, not for a clinical decision._

_Status: drafted, awaiting G2 (maintainer)._

### RISK-TT-009-01: Someone who is not a project admin sees analytics or calls the API or tool
- **Category:** security (ISO 27001)
- **Hazard / threat:** An editor, reviewer, auditor or application admin who is not a project admin reads the KPIs or the drill-down task lists of a project, through the page, the API or the `get_kpis` tool. Project-level work data leaks to people the project owner did not choose.
- **Sequence of events:** The endpoint checks only that the user is logged in, or the page hides the tab but the API does not check the role. A direct request then returns the data.
- **Harm:** Confidentiality of project work data. Not a clinical harm.
- **Severity:** Medium  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-12 (service-level check, API and tab), REQ-TT-009-13 (same check in the MCP tool)
- **Residual risk:** acceptable. The check is in the service layer, and tests cover each role, including application admin and anonymous.

### RISK-TT-009-02: Slow answers on a large project make the page unusable
- **Category:** data integrity (availability of the view). Not a patient or data-safety risk.
- **Hazard / threat:** Several queries over `activity_log` (10,000+ rows) and `tasks` make the page slow, so people stop using it or the Claude tool times out.
- **Sequence of events:** Lead, cycle and changes queries join `activity_log` to `tasks` and `columns` and scan by time. Without the right filters, each request does a full scan.
- **Harm:** Users see no numbers; Claude's report in a session fails. No harm to data.
- **Severity:** Low  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-16 (measured limit on 1,000 tasks and 10,000 activity rows, tested in backend and in e2e). If the test fails, an index is added in its own migration and logged as a design change (no schema change is planned now).
- **Residual risk:** acceptable. The limit is checked before the change is merged.

### RISK-TT-009-03: Wrong numbers from data edge cases shown as correct
- **Category:** data integrity (GxP-style accuracy; not a GxP record, but numbers may guide decisions about the project)
- **Hazard / threat:** A reopened task, a deleted task, a deleted column, a task created in a done column or a task moved across boards is counted wrongly, so a KPI shows a value that does not match its definition.
- **Sequence of events:** The activity log has no creation column and no done flag for deleted columns. A naive query counts the wrong rows or drops the task.
- **Harm:** A project owner plans on a wrong throughput or lead time. No clinical or personal harm.
- **Severity:** Low  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-17 (data rules, one test per rule), and REQ-TT-009-01 to -09 (each KPI's exact definition with its own acceptance tests)
- **Residual risk:** acceptable. Known gaps (flags of deleted columns are not kept; flags are read as they are now) are written down in `requirements.md` and in the scope's open points.

### RISK-TT-009-04: Weeks and "overdue" use the wrong day
- **Category:** data integrity
- **Hazard / threat:** Weeks are cut in UTC, or "today" is the server's date, so a task finished late on Sunday in the user's time zone counts in the next week, or a task due today is shown overdue.
- **Sequence of events:** The server runs in UTC while the user is in another time zone.
- **Harm:** A misleading weekly chart. No clinical or personal harm.
- **Severity:** Low  **Probability:** High  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-14 (time zone sent by the page, weeks on Monday, UTC returned, test with a fixed Sunday-late example)
- **Residual risk:** acceptable.

### RISK-TT-009-05: The page computes its own numbers and differs from the API and tool
- **Category:** data integrity
- **Hazard / threat:** A KPI formula is written in the browser as well as in the service, and the two drift apart. The page then shows a different number from Claude's `get_kpis`.
- **Sequence of events:** A formula is copied into a component, and a later service change does not update it.
- **Harm:** Conflicting numbers in the same project. No clinical harm.
- **Severity:** Low  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-18 (page shows the API values; a Playwright test compares them) and REQ-TT-009-13 (the tool returns the same numbers)
- **Residual risk:** acceptable.

### RISK-TT-009-06: Animations that ignore reduced motion
- **Category:** usability (accessibility)
- **Hazard / threat:** Chart animation makes people with vestibular sensitivity uncomfortable, if the reduced-motion preference is ignored.
- **Sequence of events:** ECharts animates by default; a chart created without checking the preference animates anyway.
- **Harm:** Discomfort for the user. No clinical harm.
- **Severity:** Low  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-15 (animation off when reduced motion is requested; Playwright test with reduced-motion emulation)
- **Residual risk:** acceptable.

### RISK-TT-009-07: Third-party chart library (SOUP) brings licence, security or size problems
- **Category:** security (ISO 27001, SOUP under IEC 62304 practice)
- **Hazard / threat:** ECharts has a known vulnerability, a licence that does not fit, or a bundle size that slows the app for every page, because the full library is imported.
- **Sequence of events:** A version range pulls in a new release with a problem; the full entry point is imported by mistake.
- **Harm:** Supply-chain exposure in a local tool; slower app. No clinical harm.
- **Severity:** Low  **Probability:** Low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-009-19 (exact pinned version at least two weeks old; only the listed modules are imported; licence and SOUP entry recorded in the ADR)
- **Residual risk:** acceptable. Dependency audit (`npm audit`) is run as part of the frontend checks before the PR; recorded in `verification.md`.

### RISK-TT-009-08: Drill-down lists a different set of tasks from the number shown
- **Category:** data integrity
- **Hazard / threat:** The list behind a number is built with other rules than the number, so a user checks a number and finds other tasks.
- **Sequence of events:** Two queries are written separately for the count and for the list.
- **Harm:** The user loses trust in every number. No clinical harm.
- **Severity:** Low  **Probability:** Medium  **Risk before mitigation:** not acceptable
- **Control:** REQ-TT-009-11 (drill-down uses the same KPI key and filters; list length equals the count for count KPIs; tested for each KPI)
- **Residual risk:** acceptable.

### RISK-TT-009-09: Dependency on TT-007 is not ready
- **Category:** data integrity of the schedule (not a product risk)
- **Hazard / threat:** The access rule needs the project-admin role, which TT-007 delivers. Building TT-009 first would mean either shipping without an access check or inventing a temporary role that must be removed later.
- **Sequence of events:** TT-009 starts before TT-007 is merged.
- **Harm:** Access weakness (see RISK-TT-009-01) or rework. No clinical harm.
- **Severity:** Medium  **Probability:** Low (the order is written in the ticket)  **Risk before mitigation:** acceptable
- **Control:** none (accepted: schedule risk, handled by process. TT-009 is not started until TT-007 is merged, as written in the ticket and in `tasks.md`).
- **Residual risk:** acceptable.

### RISK-TT-009-10: Activity rows about a person's actions are visible to project admins
- **Category:** privacy (GDPR screen)
- **Hazard / threat:** The KPIs show who (user or Claude) changed tasks. The data is the local user's own action log, so this adds no new personal data, but in a multi-user setup (after TT-007) a project admin can see the activity of other users at the level of "user" or "claude" counts.
- **Sequence of events:** Changes and creations are counted per actor and per week.
- **Harm:** Low visibility of a team member's activity to a project admin. No health data.
- **Severity:** Low  **Probability:** Low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-009-12 (only project admins see the numbers). The numbers are counts by actor type (`user` or `claude`), not per named person.
- **Residual risk:** acceptable. Flagged for the DPO only if TT-007 adds per-person activity reports (not in this change).

## Privacy screen (GDPR)
- **Personal data processed:** none new. The KPIs read existing task, column, idea and activity rows, which hold the local user's own work data. No name, e-mail or health data is read or stored.
- **Lawful basis / special-category condition:** N/A (no health data; no new processing).
- **DPIA needed or updated:** no. No new collection, no new processor, no transfer, no systematic monitoring of a person. Re-check if TT-007 adds per-person activity.
