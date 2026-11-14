---
title: "Scope: TT-021 Analytics (e): Forecasting"
summary: "Change type: feature (released as fix:, patch). Ticket: TT-021, slice e of TT-016. Milestone v1.0.0. Status: draft for gate G1."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Scope: TT-021 Analytics (e): Forecasting

_Change type: feature (released as `fix:`, patch). Ticket: TT-021, slice e of TT-016. Milestone v1.0.0. Status: draft for gate G1._

## Goal
Tell a project admin when open work is likely to be done — a set of tasks, or a milestone such as v1.0.0 —
with honest confidence levels, from the project's own recent throughput, and how many tasks are likely done
by a chosen date.

## Problem report
N/A (feature).

## Decisions
Taken in TT-016 and applied here: D1 one PR per slice, D3 no cross-project view, D5 calendar days, D9 all in
v1.0.0. Proposed for this slice:

| # | Question | Proposal |
|---|---|---|
| F1 | History used | The last **42 calendar days** (6 weeks) before today, independent of the page period; today is excluded because it is not over. |
| F2 | Filters for a milestone forecast | A milestone spans boards, so its forecast uses the **whole project** (board and tag filters ignored, said on screen). The "open tasks" forecast uses the page filters for both the remaining tasks and the history. |
| F3 | Same numbers on reload | The random source is seeded from (project, today, target), so a reload shows the same dates all day; tests inject their own seed. |
| F4 | Runs | 10,000 runs, lowered when needed to stay within the cost bound (REQ-TT-021-10), never below 1,000; the response says how many ran. |

## Dependencies
| Ticket | Kind | Effect |
|---|---|---|
| TT-017 (slice a) | **Blocking** | Owns the tab infrastructure (Overview and Dates tabs, `tab=`, shared filters) and the milestone progress rows; this slice adds a Forecast card to the Dates tab and a forecast column to those rows. |
| TT-022 (slice f) | Related | Will export the forecast card's numbers; nothing needed here. |

## In scope
- Monte Carlo forecast of the completion date of a target set of open tasks: 50 %, 85 % and 95 % dates.
- Targets: the open tasks the page filters let through, or one milestone's open tasks.
- Per milestone (rows from TT-017): the 85 % date against the target date, flagged **late** when after it.
- "How many by a date": tasks done by a chosen future date with 85 % confidence.
- The history used (window, done tasks, average per day) shown, and drill-downs for the remaining tasks and the history tasks.
- "Too little history" when there is not enough to forecast.
- New read-only endpoint; project admins only.

## Out of scope
- Forecasts per person, per column or per priority; effort or story points; working days (D5).
- Storing forecasts or their history (computed on read).
- Forecasts on other pages (board, roadmap) and export (TT-022).

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/analytics.py` or a new `services/forecast.py`, `api/analytics.py`) | A | New read-only computation and route. |
| Frontend (`features/analytics`) | A | Forecast card on the Dates tab, forecast column on milestone rows. |
| MCP server, Database | A | None (no migration). |

## Regulatory impact screen
Not a medical device. Class A.

| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | Task counts only. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes (low) | New route, same project-admin rule as Analytics. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | Read only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | Python standard library `random` only. |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README Analytics section updated. |

## Safety impact
None. The main risk is a forecast read as a promise (RISK-TT-021-01).
