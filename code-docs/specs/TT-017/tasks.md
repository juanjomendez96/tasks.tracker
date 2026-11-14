---
title: "Tasks: TT-017"
summary: "The ordered build tasks of TT-017, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Tasks: TT-017

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Periods 180 and 365 | REQ-TT-017-02 | TEST-TT-017-02 | done |
| 2 | Completion rate, done by board/tag/priority, lead time trend (service, schema, drill kinds) | REQ-TT-017-03, REQ-TT-017-05, REQ-TT-017-06, REQ-TT-017-12 | TEST-TT-017-03, TEST-TT-017-05, TEST-TT-017-06, TEST-TT-017-12 | done |
| 3 | On time vs late, planned vs actual | REQ-TT-017-04, REQ-TT-017-10, REQ-TT-017-12 | TEST-TT-017-04, TEST-TT-017-10, TEST-TT-017-12 | done |
| 4 | Due soon, overdue by age, no due date | REQ-TT-017-07, REQ-TT-017-08, REQ-TT-017-09, REQ-TT-017-12 | TEST-TT-017-07, TEST-TT-017-08, TEST-TT-017-09, TEST-TT-017-12 | done |
| 5 | Milestone progress and at risk | REQ-TT-017-11, REQ-TT-017-12 | TEST-TT-017-11, TEST-TT-017-12 | done |
| 6 | Tabs and URL state | REQ-TT-017-01 | TEST-TT-017-01 | done |
| 7 | Overview and Dates tiles, charts, drill-downs | REQ-TT-017-13 | TEST-TT-017-13 | done |
| 8 | Performance check on 1,000 tasks / 10,000 rows | REQ-TT-017-14 | TEST-TT-017-14 | done |
| 9 | Docs: README Analytics section, CLAUDE.md (tabs owned here) | all (documentation) | none (trace check) | done |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-017-01 | e2e | tabs, `tab=` after reload, filters kept |
| TEST-TT-017-02 | pytest | 180/365 accepted, 60 refused |
| TEST-TT-017-03 | pytest | rate, none without created tasks |
| TEST-TT-017-04 | pytest | on time / late boundaries (due today, due yesterday), no due date excluded, local time zone |
| TEST-TT-017-05 | pytest | board split sums to throughput; multi-tag; No tag; all priorities |
| TEST-TT-017-06 | pytest | weekly p50/p85, empty week none |
| TEST-TT-017-07 | pytest | today..+6 and ..+13, overdue excluded |
| TEST-TT-017-08 | pytest | bucket edges 7/8 and 30/31; sum = overdue |
| TEST-TT-017-09 | pytest | share, none without open tasks |
| TEST-TT-017-10 | pytest | planned/actual days, negative actual, medians |
| TEST-TT-017-11 | pytest | order, at-risk edges (7 days, past, no open tasks), empty milestone, filters |
| TEST-TT-017-12 | pytest | every new number = its drill-down length |
| TEST-TT-017-13 | e2e | tiles/charts present, a click opens the right list; reduced motion |
| TEST-TT-017-14 | e2e | timing on 1,000 tasks / 10,000 rows (extends the TT-009 timing test) |
