---
title: "Risk analysis: TT-038"
summary: "Risk of TT-038: Another project's ideas shown under a project's heading; The all-projects page loses projects."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Risk analysis: TT-038

_Status: approved at G2 (see log.md). Class A screen._

### RISK-TT-038-01: Another project's ideas shown under a project's heading
- **Category:** data integrity (wrong context)
- **Hazard / threat:** The project's Ideas page lists ideas of every visible project for a moment, or for good on an unknown slug.
- **Sequence of events:** `Ideas` is mounted before its project is known (loading, unknown slug, or a future layout change), and asks for `/api/ideas` with no project.
- **Harm:** Someone discards, promotes or edits an idea believing it belongs to this project. Nothing outside what the person may see is exposed (the server still filters by access).
- **Severity:** minor  **Probability:** low (latent today, see scope.md)  **Risk before mitigation:** acceptable
- **Control:** REQ-TT-038-01, REQ-TT-038-02
- **Residual risk:** acceptable.

### RISK-TT-038-02: The all-projects page loses projects
- **Category:** regression
- **Hazard / threat:** Waiting for a project id also stops `/ideas`, which has no project by design.
- **Control:** REQ-TT-038-03 (the wait applies only when the route has a slug)
- **Residual risk:** acceptable.

## Privacy screen (GDPR)
- **Personal data processed:** none.
- **Lawful basis / special-category condition:** N/A
- **DPIA needed or updated:** no.
