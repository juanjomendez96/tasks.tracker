# Activity log: TT-023

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-03T17:40Z | 0 | claude (claude-opus-5-5) | Intake: TT-023 is slice g of TT-016 (scheduled reports), milestone v1.0.0; decisions D6 (print to PDF only), D7 (in-app list, optional webhook) and D10 (loop inside the api) apply | tracker |
| 2026-11-03T18:00Z | 0-3 | claude (claude-opus-5-5) | Worktree `../tasks.tracker-tt-023`, branch `fix/tt-023-scheduled-reports`; spec drafted (12 requirements, 5 risks, 9 tasks); R1-R5 proposed; ADR-0008 (Proposed) for the scheduler and report tables; depends on TT-022 and TT-017 | specs/TT-023/, docs/adr/0008-run-scheduled-reports-inside-the-api.md |
| 2026-11-03T18:00Z | 1-3 | pending | G1 and G2+G3 waiting for maintainer approval | scope.md, requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T18:30Z | 1 | maintainer | G1 approved (scope with the proposed decisions) | scope.md |
| 2026-11-03T18:30Z | 2+3 | maintainer | G2+G3 approved (Class A, one approval) together with the other TT-016 slices | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-03T21:30Z | 3 | claude (claude-opus-5-5) | ADR-0008 set to Accepted (G2+G3 approved by the maintainer) | docs/adr/0008-run-scheduled-reports-inside-the-api.md |
| 2026-11-03T21:45Z | 4 | claude (claude-opus-5-5) | Task 1: models and hand-written migration 0015_report_schedules (down_revision temporarily 0013; must be switched to 0014 once TT-025's 0014_session_owner_and_fields is on main). Tests seen failing (no tables), then passing; up/down/up and alembic check clean on the tt-023 stack only | backend/app/models.py, backend/alembic/versions/0015_report_schedules.py |
| 2026-11-03T22:05Z | 4 | claude (claude-opus-5-5) | Task 2: schedule CRUD service and routes, admin-only (404/403 in the service), security events (entity report). TEST-01/02 seen failing (no routes), then passing. Deviation (for G4): a 'Run now' route (POST …/schedules/{id}/run) makes a run at once, so the Reports tab and its tests can show a run without waiting for a due time; it is covered by TEST-02. TT-022's CSV builder split into build_csv (no event) and analytics_csv (download, with the event), so scheduled runs do not flood Security events | backend/app/services/reports.py, backend/app/api/reports.py, backend/app/services/export.py |
| 2026-11-03T22:15Z | 4 | claude (claude-opus-5-5) | Task 3: webhook URL check (https only; IP literals and resolved names refused when loopback, private, link-local, multicast, unspecified or reserved; no user:pass), stored with crypto.encrypt, masked as scheme://host/… in answers; messages and events never carry the URL. TEST-11 seen failing (no check), then passing; name lookups faked in tests | backend/app/services/reports.py, backend/app/schemas.py |
