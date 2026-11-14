---
title: "Risk analysis: TT-064"
summary: "Risk of TT-064: Home shows work from a project the person cannot see; Analytics numbers reach people who are not project admins; Home and Analytics disagree and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-064

_Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Class A screen._

### RISK-TT-064-01: Home shows work from a project the person cannot see
- **Category:** security (access rights)
- **Hazard / threat:** a page that gathers every project lists a task, change or card from a project the person left, or from someone else's personal project.
- **Sequence of events:** a query of the home service without `permissions.visible_clause`, or a membership read without the visibility rule.
- **Harm:** confidential titles and activity leak.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-064-01, REQ-TT-064-04, REQ-TT-064-07, REQ-TT-064-08
- **Residual risk:** acceptable.

### RISK-TT-064-02: Analytics numbers reach people who are not project admins
- **Category:** security (access rights)
- **Hazard / threat:** a project card shows throughput, overdue or WIP to an editor or reviewer, although Analytics is admin-only (TT-036).
- **Sequence of events:** the card computes numbers without the admin check.
- **Harm:** information the maintainer decided to keep to admins is shown.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-064-05
- **Residual risk:** acceptable.

### RISK-TT-064-03: Home and Analytics disagree
- **Category:** data integrity
- **Hazard / threat:** a card's number differs from the Analytics page for the same project.
- **Sequence of events:** Home counts with its own queries.
- **Harm:** people stop trusting the numbers.
- **Severity:** minor  **Probability:** medium  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-064-05 (the same lists, compared in the test)
- **Residual risk:** acceptable.

### RISK-TT-064-04: Recording visits loses or falsifies other preferences
- **Category:** data integrity
- **Hazard / threat:** writing `last_seen` overwrites the theme, or Claude reading a board marks the project as seen.
- **Sequence of events:** a read-modify-write of the whole preferences object; visits recorded on every channel.
- **Harm:** the theme resets; "changed since my last visit" hides changes the person never saw.
- **Severity:** minor  **Probability:** low  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-064-06 (one SQL merge of one key; `ui` channel only), REQ-TT-064-09 (MCP records no visit)
- **Residual risk:** acceptable (a theme change landing in the same instant as a board load may drop that one visit; the next board load records it again).

### RISK-TT-064-05: Old My work links break
- **Category:** usability
- **Hazard / threat:** bookmarks and links to `/me?task=` stop opening the task once My work is gone.
- **Sequence of events:** the route is deleted without a redirect.
- **Harm:** a link in a comment or a chat opens nothing.
- **Severity:** negligible  **Probability:** high  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-064-12
- **Residual risk:** acceptable.
