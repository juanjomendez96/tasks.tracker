---
title: "Activity log: TT-070"
summary: "Append-only record of the phases, gates and agent work of TT-070."
type: "spec"
status: "done"
tags: ["spec", "tt-070"]
aliases: ["TT-070"]
related: []
updated: 2026-11-13
---

# Activity log: TT-070

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T08:00Z | 0 | main session | Asked a background agent to build TT-070 on branch `fix/tt-070-idea-fields` | conversation |
| 2026-11-13T08:05Z | 1 | maintainer, relayed by the main session | G1 approved with the task's proposed decisions: D1 one set of definitions with an applies-to setting, D2 promotion copies values whose definition applies to both, D3 no idea filtering by field | scope.md |
| 2026-11-13T08:20Z | 2-3 | claude (claude-sonnet-5-5, background agent) | Spec drafted: scope (D1-D6), 9 requirements, 5 risks, design, 6 tasks, ADR-0016 (Proposed); waiting for G2+G3 | specs/TT-070/, docs/adr/0016-idea-fields-share-field-definitions.md |
| 2026-11-13T09:00Z | 2-3 | maintainer, relayed by the main session | G2+G3 approved with the design as written; D4-D6 accepted, one `updated` history row is enough, a rule naming a field that becomes ideas-only is ignored like a deleted field; migration 0023 and ADR-0016 kept for this change; ADR-0016 set to Accepted | requirements.md, risk.md, design.md, docs/adr/0016-idea-fields-share-field-definitions.md |
| 2026-11-13T09:40Z | 4 | claude (claude-sonnet-5-5, background agent) | Tasks 1-4: backend tests seen failing, then model, migration 0023, services, schemas, MCP; pytest 544 | backend/, docs/mcp-tools.md |
| 2026-11-13T10:10Z | 4 | claude (claude-sonnet-5-5, background agent) | Task 5: Settings "Applies to", idea dialog Details, shared InlineField (now focuses its input); e2e test and evidence `idea-fields-settings`, `idea-fields-dialog` looked at | frontend/, e2e/ |
| 2026-11-13T10:30Z | 5 | claude (claude-sonnet-5-5, background agent) | Task 6: docs; `make check` on 521144c: pytest 544, unit 138, Playwright 251, ruff/alembic/tsc/build clean; matrix regenerated; waiting for G4 | verification.md, docs/samd/traceability.md |
| 2026-11-13T11:00Z | 4 | claude (claude-sonnet-5-5, background agent) | G4 not given: review gaps closed. Added tests for an ideas-only key on task create/update, `list_fields` of a hidden project (404), a stale select value on a single promotion, a split promotion of three tasks, and show_on_card reset when narrowed to ideas (seen failing first); then the reset in `fields.update_field` and `create_field`. pytest 549, `idea-fields` and `ideas` e2e pass | backend/tests/test_idea_fields.py, backend/app/services/fields.py |
| 2026-11-13T11:30Z | 6 | maintainer, relayed by the main session | G4 approved (after the review gaps were closed in 2ef0cc8); push and PR may go ahead | verification.md |
