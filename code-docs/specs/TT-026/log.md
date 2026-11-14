---
title: "Log: TT-026"
summary: "Append-only record of the phases, gates and agent work of TT-026."
type: "spec"
status: "done"
tags: ["spec", "tt-026"]
aliases: ["TT-026"]
related: []
updated: 2026-11-03
---

# Log: TT-026

- 2026-11-03: ticket created from the maintainer's report (Access view loses projects; one-admin rule; first admin required). Worktree `../tasks.tracker-tt-026`, branch `fix/tt-026-project-access`. Scope drafted with proposed decisions D1-D5 for G1.
- 2026-11-03: G1 approved by the maintainer, with D1-D5 as proposed ("approve D1-D5 as proposed"). Requirements, risk and design to be drafted for G2+G3.
- 2026-11-03: G2+G3 approved by the maintainer ("yes, approve G2+G3 for TT-026, go ahead"). Build starts, tests first.
- 2026-11-03: built. Backend tests first (6 red), then `get_project_for_access`, `GET /projects/access`, no one-admin rule, optional first admin (REST, MCP). Old tests for REQ-TT-007-38, REQ-TT-012-02/-06 rewritten (notes in their specs). Frontend: Users page and panel list every project, "No admin" badge, confirmation with `NoAdminWarning` instead of locks (also Settings -> Members), New project dialog keeps you as the default first admin but allows it empty (then opens the Users page). Deviation: the frontend was written before its e2e tests were run, so they were confirmed red afterwards against main's frontend (3 failed). The worktree's `.env` from `init_env.py` had no TOTP secret; one was generated (never printed) and the stack recreated. Verification recorded; ready for G4.
- 2026-11-03: RISK-TT-026-04's control reworded to the trace tool's form for an accepted risk ("none (accepted: ...)"); same meaning as approved at G3.
- 2026-11-03: G4 approved by the maintainer ("approve it").
