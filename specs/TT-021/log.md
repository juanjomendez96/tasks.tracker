# Activity log: TT-021

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:30Z | 0 | claude (claude-opus-5-5) | Intake: TT-021 is slice e (forecasting) of TT-016, with the decisions D1 to D10 recorded there; milestone v1.0.0; worktree `../tasks.tracker-tt-021`, branch `fix/tt-021-forecasting` | specs/TT-021/ |
| 2026-11-03T17:45Z | 1-3 | claude (claude-opus-5-5) | Spec drafted: 11 requirements, 4 risks, 7 tasks; proposals F1 (42-day history), F2 (milestone forecasts use the whole project), F3 (seed per project, day and target), F4 (10,000 runs within a cost bound); depends on TT-017 for the Dates tab and milestone rows | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T17:45Z | 1 | pending | G1 (scope with F1 to F4) waiting for maintainer approval | scope.md |
| 2026-11-03T17:45Z | 2+3 | pending | G2+G3 waiting for maintainer approval | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Task 1 built test-first (efbdccd); refactor 5e35778 draws simulated days in blocks with `random.choices` (worst case 0.2 s) and uses integer percentile ranks (whole percents) to avoid float rounding of nearest rank | backend/app/services/forecast.py |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Tasks 2, 3 and 4 built in one commit (85192bd): they share the service functions. Deviation from design: milestone forecasts come from their own route `GET /analytics/forecast/milestones` (one call for all rows) instead of one call per milestone | backend/, design.md |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Task 5 (52decd4): Forecast card on the Dates tab and a "Likely by (85 %)" column on the milestone rows; the card reads board, tag, `forecast=` and `by=` from the URL itself, so TT-017's TabProps are unchanged | frontend/src/features/analytics |
| 2026-11-03T20:10Z | 4 | claude (claude-opus-5-5) | Task 6 (4f7e43c): timing guards added after the code (noted in verification.md); task 7 docs (38b46b4) | backend/tests, e2e/tests, README.md, CLAUDE.md |
| 2026-11-03T20:10Z | 5 | claude (claude-opus-5-5) | Verification: pytest 294, unit 35, Playwright 97/97 twice, tsc/ruff/alembic clean; verification.md filled | verification.md |
| 2026-11-03T20:10Z | 6 | pending | G4 waiting for maintainer approval | verification.md |
| 2026-11-03T21:20Z | 6 | maintainer | G4 approved (docs, PR summary and verification); PR may be created and merged | verification.md |
- 2026-11-03: merged main (v0.0.20: TT-017, TT-018, TT-019, TT-022) into the branch. Squash duplicates resolved to main; overlaps merged by hand (drill kinds and `target` next to `review`, the forecast routes beside the export route, README, CLAUDE.md, timing test with the forecast wait before the Flow and Blockers tabs). Added the forecast exports to the Dates tab (`forecast_remaining`, `forecast_history`, with the page's `forecast=` as `target`; backend test written first, seen failing). Backend 322 passed, unit OK, tsc clean, e2e 105/106 (a canvas group drag failed once; it and the analytics specs then passed 72/72 repeated 3 times; this branch does not touch the canvas).
