# Activity log: TT-070

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-13T08:00Z | 0 | main session | Asked a background agent to build TT-070 on branch `fix/tt-070-idea-fields` | conversation |
| 2026-11-13T08:05Z | 1 | maintainer, relayed by the main session | G1 approved with the task's proposed decisions: D1 one set of definitions with an applies-to setting, D2 promotion copies values whose definition applies to both, D3 no idea filtering by field | scope.md |
| 2026-11-13T08:20Z | 2-3 | claude (claude-sonnet-5-5, background agent) | Spec drafted: scope (D1-D6), 9 requirements, 5 risks, design, 6 tasks, ADR-0016 (Proposed); waiting for G2+G3 | specs/TT-070/, docs/adr/0016-idea-fields-share-field-definitions.md |
| 2026-11-13T09:00Z | 2-3 | maintainer, relayed by the main session | G2+G3 approved with the design as written; D4-D6 accepted, one `updated` history row is enough, a rule naming a field that becomes ideas-only is ignored like a deleted field; migration 0023 and ADR-0016 kept for this change; ADR-0016 set to Accepted | requirements.md, risk.md, design.md, docs/adr/0016-idea-fields-share-field-definitions.md |
