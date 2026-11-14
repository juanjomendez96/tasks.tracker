---
title: "Activity log: TT-062"
summary: "Append-only record of the phases, gates and agent work of TT-062."
type: "spec"
status: "done"
tags: ["spec", "tt-062"]
aliases: ["TT-062"]
related: []
updated: 2026-11-07
---

# Activity log: TT-062

_Append-only. Add a row when something happens, not afterwards. Never edit or delete earlier rows; correct with a new row._

| Timestamp (UTC) | Phase | Actor | Action | Artifact |
|---|---|---|---|---|
| 2026-11-07T17:55Z | 0 | claude (claude-opus-5-5, background agent) | Asked by the main session to build TT-062 on the TT-058 branch `fix/tt-058-ideas-status-board` (one PR); same stack `tt-058` | conversation |
| 2026-11-07T18:00Z | 0-3 | claude (claude-opus-5-5, background agent) | Spec drafted: scope (D1-D6), 4 requirements, 2 risks, design, tasks; no ADR | specs/TT-062/ |
| 2026-11-07T18:00Z | 1 | main session (on the maintainer's behalf) | G1 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | scope.md |
| 2026-11-07T18:00Z | 2+3 | main session (on the maintainer's behalf) | G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07; Class A, one approval) | requirements.md, risk.md, design.md, tasks.md |
| 2026-11-07T18:10Z | 4 | claude (claude-opus-5-5, background agent) | Built the logo, copies, links, mounts and `AppLogo`; the tests were written alongside the code and were not seen failing first (a deviation from TDD, recorded here); `app-logo.spec.ts` 3 passed, unit tests 136 OK. Evidence looked at: the 16 px icon (shown enlarged) still reads as cards and a tick | e2e, tests |
| 2026-11-07T18:12Z | 4 | claude (claude-opus-5-5, background agent) | Prod image built (`--target prod`) and run on the stack's network: `/favicon.svg` 200 image/svg+xml, `/favicon.ico` 200 image/x-icon, `/apple-touch-icon.png` 200 image/png | verification.md |
| 2026-11-07T18:45Z | 5 | claude (claude-opus-5-5, background agent) | First `make check`: backend 508, ruff, `alembic check`, typecheck and build clean, but e2e broke after the rebase: the single-file bind mount of `index.html` pointed at the file git had replaced, and Vite answered 500 (ENOENT `/app/index.html`). The mount is dropped (only `public/` is mounted; `make up` rebuilds the image for `index.html`); scope D5, design and CLAUDE.md updated | docker-compose.yml |
| 2026-11-07T19:05Z | 5 | claude (claude-opus-5-5, background agent) | `make check` on 5c9a13e green (pytest 508, unit 136, Playwright 218); verification rows written; matrix regenerated | verification.md |
| 2026-11-07T19:05Z | 6 | main session (on the maintainer's behalf) | G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07) | verification.md |
