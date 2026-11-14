---
title: "Verification: TT-061"
summary: "Which test verified which requirement of TT-061, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-061"]
aliases: ["TT-061"]
related: []
updated: 2026-11-07
---

# Verification: TT-061

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-061-01 | REQ-TT-061-01 | `make check` (e2e `tests/sessions-agents.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-061-02 | REQ-TT-061-02 | `make check` (e2e `tests/sessions-agents.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-061-03 | REQ-TT-061-03 | `make check` (e2e `tests/sessions-agents.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-061-04 | REQ-TT-061-04 | `make check` (e2e `tests/sessions-agents.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-061-05 | REQ-TT-061-05 | `make check` (e2e `tests/sessions-agents.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-061-06 | REQ-TT-061-06 | `make check` (e2e `tests/phone/sessions.spec.ts`) | 1db6193 | 2026-11-07 | pass |

All six were seen failing first, because there was no toggle. TEST-TT-027-07 (`sessions.spec.ts`) now
unfolds the agents before it looks at them, since ended agents start folded. For the run's totals, see
`specs/TT-059/verification.md`.

## Independent review
This is a self-review by the building agent. No separate reviewer agent was used.
- Every `localStorage` access is in `try`. A value that is not an object of booleans reads as no choice (RISK-TT-061-02).
- A running agent unfolds its session unless the person has folded it themselves (RISK-TT-061-01).
- The row button and the toggle are separate buttons, so opening a session never folds it.
- Known and not changed: on a phone, the list is a short box that scrolls inside the page. That predates this change.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
