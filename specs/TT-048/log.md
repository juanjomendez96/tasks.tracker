# Activity log: TT-048

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T09:40Z | 0 | claude (claude-opus-5-5, background agent) | Started TT-048 in worktree branch `fix/tt-048-user-menu`, own stack `tt-048` (ports 6177/9004/6436/9084). The ticket's menu proposal is taken as decided (main session) | conversation |
| 2026-11-07T09:50Z | 0 | claude (claude-opus-5-5, background agent) | Investigation: a Playwright probe through the menu, its items, theme, back and reload saw no 401; overwriting the host's `tt_session` cookie (what any other stack on localhost does at sign-in) showed the sign-in page on the next data load. Root cause in scope.md | scope.md |
| 2026-11-07T09:55Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D6), 6 requirements, 3 risks, design, 4 tasks; no ADR | specs/TT-048/ |
| 2026-11-07T09:55Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T09:55Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
