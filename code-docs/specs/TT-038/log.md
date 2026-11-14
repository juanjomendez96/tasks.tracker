---
title: "Activity log: TT-038"
summary: "Append-only record of the phases, gates and agent work of TT-038."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Activity log: TT-038

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T00:20Z | 0 | claude (claude-opus-5-5, background agent) | Picked up TT-038 on branch `fix/tt-038-project-ideas-scope`, own stack `tt-038` (ports 6173/9000/6432/9080) | conversation |
| 2026-11-07T00:35Z | 0 | claude (claude-opus-5-5, background agent) | Reproduction with `GET /api/projects` held back 1.5 s: not reproduced through the router; `ProjectLayout` mounts the outlet only once the project is found (loading and not-found branches). The hazard is latent in `Ideas.tsx` | scope.md |
| 2026-11-07T00:40Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope with problem report, 3 requirements, 2 risks, design (guard in `Ideas`, mutation check for red), 3 tasks | specs/TT-038/ |
| 2026-11-07T00:40Z | 1 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G1 approved (relayed). Scope narrowed by the maintainer: (1) on `/p/:slug/ideas` never query or render ideas without the project's id; (2) an unknown or not visible slug shows not found like the other project pages, no ideas fetched; no `?project=` for `/ideas`, no backend change | scope.md |
| 2026-11-07T00:40Z | 2+3 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G2+G3 approved (relayed) with the decisions above; the agent's decisions inside that scope are in design.md (guard with `enabled`, not found stays in `ProjectLayout`, mutation check as the red step because the bug is latent) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T00:55Z | 4 | claude (claude-opus-5-5, background agent) | Task 1: `e2e/tests/ideas-scope.spec.ts` written. On the base code 3/3 pass (layout guard). Under a temporary `ProjectLayout` mutation (outlet mounted while loading and on not found, never committed): TEST-TT-038-01 fails (an `/api/ideas` request without `project`), TEST-TT-038-02 fails (ideas shown under not found), TEST-TT-038-03 passes | e2e/tests/ideas-scope.spec.ts |
| 2026-11-07T01:05Z | 4 | claude (claude-opus-5-5, background agent) | Task 2: `useIdeas(p, enabled)`; `Ideas` waits for the project id on a project route. 3/3 green under the mutation and, after reverting it, 3/3 plus `ideas.spec.ts` 6/6 green. Evidence `ideas-project-scoped.png` and `ideas-project-not-found.png` looked at | frontend/src/features/ideas/Ideas.tsx, frontend/src/lib/queries.ts |
| 2026-11-07T01:20Z | 5 | claude (claude-opus-5-5, background agent) | `make check` green on 90b18ec (pytest 430, unittest 105, Playwright 148); verification.md filled (self-review); CLAUDE.md Ideas line; trace check clean; matrix regenerated | specs/TT-038/verification.md, docs/samd/traceability.md |
| 2026-11-07T01:20Z | 6 | pending | G4 waiting for approval (relayed by the main session) | verification.md |
| 2026-11-07T01:40Z | 6 | main session (on the maintainer's behalf, delegated overnight 2026-11-07) | G4 approved (relayed); keep the code fix, PR title `fix:` | verification.md |
