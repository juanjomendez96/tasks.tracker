---
title: "Scope: TT-024 Analytics (h): Per-person metrics"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-024, slice h of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-03
---

# Scope: TT-024 Analytics (h): Per-person metrics

_Change type: feature (released as `fix:`, patch). Ticket: TT-024, slice h of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
Show, per person working in a project (and for Claude), what they finished, created, discussed and reviewed,
so a team can see how work flows through people — with privacy rules that keep it from becoming
surveillance or a ranking.

## Problem report
N/A (feature).

## Decisions
From TT-016: **D8** per-person numbers are visible to project admins and to the person themselves only; a
project setting turns the People tab off; never shown to auditors or reviewers about others; no rankings.
D2 (review column picked on the page, default "Review"), D5 (calendar days), D9 (v1.0.0). Proposed for this slice:

| # | Question | Proposal |
|---|---|---|
| P1 | Where a member who is not a project admin sees their own numbers (Analytics is admin-only today) | They may open Analytics and see **only the People tab, with only their own row**; every other tab stays admin-only. |
| P2 | Actions Claude takes with a person's token | Counted in the **Claude** row, not the person's (the activity log's `actor` is `claude`); the person's row shows "+N via Claude" as a note, not added to their numbers. |
| P3 | What a "review" is | A move **out of the review column** (D2) made by the person: to a later column = **passed**, to an earlier column = **sent back**. Both count as reviews. |
| P4 | Setting default | `people_metrics` is **on** for existing and new projects; a project admin turns it off in project settings. |
| P5 | Audit of who looked | Not logged (analytics stays read-only); revisit if the app is used with employees (see the privacy screen). |

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-017 (slice a) | **Blocking** | Owns the tab infrastructure (`tab=`, shared filters, Overview and Dates tabs); this slice adds a People tab. |
| TT-018 (slice b) | **Blocking for reviews** | Introduces the review-column picker (D2) used by P3. |
| TT-022 (slice f) | Related | Exports the per-person table as CSV; only the rows the viewer may see. |

## In scope
- A **People** tab: one row per person (and one for Claude) with done, created, commented, reviews (passed / sent back), median lead time and median cycle time of the tasks they finished, and open tasks they created.
- Each number opens the list of tasks behind it.
- The privacy rules of D8 as server-side checks, and the project setting `people_metrics`.
- Period, board and tag filters apply.

## Out of scope
- Rankings, "top performer" labels, sorting or charting by a metric, comparisons with team averages.
- Assignees (the data model has none); hours or effort; per-person forecasts.
- Showing per-person numbers anywhere else (board, roadmap, profile).
- Logging who looked (P5), retention rules (nothing is stored).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py` or new `services/people.py`, `api/analytics.py`, `schemas.ProjectSettings`) | A | New read-only computation and route; one new setting in the existing JSONB. |
| Frontend (`features/analytics`, project settings) | A | People tab; setting switch. |
| MCP server | A | None. |
| Database | A | No migration (`projects.settings` is JSONB). |

## Regulatory impact screen
Not a medical device. Class A.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | **yes** | New processing of existing personal data: per-person activity figures derived from the history. Nothing new is stored. See risk.md privacy screen. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | New access rules (admin, self, setting) enforced in the service. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section and project settings documented. |

## Safety impact
No patient safety impact. Privacy is the main concern (RISK-TT-024-01, -02).
