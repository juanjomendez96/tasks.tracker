---
title: "Activity log: TT-024"
summary: "Append-only record of the phases, gates and agent work of TT-024."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-06
---

# Activity log: TT-024

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:30Z | 0 | claude (claude-opus-5-5) | Intake: TT-024 is slice h (per-person metrics) of TT-016, with the decisions D1 to D10 (D8 privacy) recorded there; milestone v1.0.0; worktree `../tasks.tracker-tt-024`, branch `fix/tt-024-people-metrics` | specs/TT-024/ |
| 2026-11-03T17:55Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 10 requirements, 4 risks, 9 tasks; GDPR privacy screen filled; proposals P1 (members see only their own row on a People-only Analytics), P2 (Claude actions in a Claude row), P3 (review = move out of the review column), P4 (setting on by default), P5 (views not logged); depends on TT-017 (tabs) and TT-018 (review column picker) | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T17:55Z | 1 | pending | G1 (scope with P1 to P5) waiting for maintainer approval | scope.md |
| 2026-11-03T17:55Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T22:40Z | 4 | claude (claude-opus-5-5) | Built test-first: task 1 (962e238), tasks 2–6 in one commit (9b05415: one new service, the tests of each task need the route), task 7 (0796a41), task 8 (352e59c), task 9 docs (5868b49). Deviations: project settings now merge on update (changing priority colours used to reset the whole settings object, which would have switched People back on); Reviews is one column (passed · sent back) whose number is the whole review list, so number and list agree; `PeopleOut` carries the column list for the review picker; TT-009's browser access test now expects the People-only view for editors (P1); the timing check was added after the tab, so it was not seen failing | backend/, frontend/, e2e/, README.md, CLAUDE.md |
| 2026-11-03T22:40Z | 5 | claude (claude-opus-5-5) | Verification: pytest 296 passed (8 new), Playwright 100/100 twice (3 new tests + timing extension), ruff/format/alembic check/tsc/unit tests clean; trace check 0 gaps; matrix regenerated | verification.md, docs/samd/traceability.md |
| 2026-11-03T22:40Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
- 2026-11-03: G4 approved by the maintainer ("approve ... G4 for TT-020, TT-023, TT-024, go ahead").
- 2026-11-03: merged main (v0.0.23: TT-017/018/019/021/022/025/026) into the branch, replaying only TT-024's own diff (built on an early TT-018). Overlaps merged by hand: `tasks_for` keeps main's `drill()` (shared with the CSV export) and adds the `person` branch, both ending in `drill_rows`; People route beside the forecast and export routes; role-based tab list with main's export wiring; README, CLAUDE.md, timing test, types. Deviation: the People tab has no CSV export (per-person lists are personal data); the Export menu shows only on tabs that have exports, and a test checks `export.csv` refuses the person_* kinds. Backend 346 passed, unit OK, tsc clean, e2e 114/114.
- 2026-11-03: merged main again (v0.0.24, TT-020): board table props (`onBoard`) passed through the admin tabs, export tests and the timing-test comment combined; CLAUDE.md forecast line updated to the byte draws. Backend 351 passed, unit OK, tsc clean, e2e 117/117.
| 2026-11-06T21:15Z | 2 | claude (claude-opus-5-5, background agent) | REQ-TT-024-06 marked superseded by REQ-TT-036-01 (TT-036, maintainer's decision relayed at G1 of TT-036); its test now verifies the reversed rule | requirements.md |
