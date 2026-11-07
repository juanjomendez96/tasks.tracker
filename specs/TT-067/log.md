# Activity log: TT-067

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T18:16Z | 0 | main session (on the maintainer's behalf) | Started a background agent in a worktree for TT-067 on branch `fix/tt-067-rules-save`, with the evidence (flip on board 236, Backlog → In Progress bypass) and the build list | conversation |
| 2026-11-07T18:35Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D9), 11 requirements, 5 risks, design, 4 tasks; no new ADR (ADR-0014 stands) | specs/TT-067/ |
| 2026-11-07T18:35Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation given with the request, 2026-11-07) | scope.md |
| 2026-11-07T18:35Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T18:55Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: TEST-TT-067-05 and -06 seen failing (old short sentence; no route), then the diff, sentence and route; TEST-TT-067-08 passed on the old code: every server path already refuses (no broken path found); TEST-TT-056-02 updated to the new wording | backend |
