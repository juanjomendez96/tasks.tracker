---
title: "Verification: TT-038"
summary: "Which test verified which requirement of TT-038, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-038"]
aliases: ["TT-038"]
related: []
updated: 2026-11-07
---

# Verification: TT-038

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first, by mutation (the bug is latent through the router, see scope.md): on the base code
`e2e/tests/ideas-scope.spec.ts` passes 3/3, because `ProjectLayout` mounts the `Ideas` outlet only once
the project is found. With a temporary mutation of `ProjectLayout` (outlet mounted while the projects load
and under the not-found message; never committed) and the old `Ideas`, TEST-TT-038-01 failed (an
`/api/ideas` request without `project`) and TEST-TT-038-02 failed (ideas shown under not found);
TEST-TT-038-03 passed. With the fix (90b18ec) the same mutation gave 3/3 green, so `Ideas` holds the
guarantee on its own. The mutation was then reverted and the spec plus `ideas.spec.ts` gave 9/9.

Full suite on 90b18ec (2026-11-07, plus the CLAUDE.md line committed after it): `make check` on stack
`tt-038` (pytest 430 passed; ruff clean; alembic check: no new upgrade operations; typecheck and build;
unittest 105 OK; Playwright 148 passed).

Evidence, looked at: `e2e/evidence/ideas-project-scoped.png` (project A's Ideas page after the projects
were held back 1.5 s: only "Idea of project A"), `e2e/evidence/ideas-project-not-found.png`
(`/p/does-not-exist-tt-038/ideas`: "There is no project called …", no ideas).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-038-01 | REQ-TT-038-01 | `make e2e` inside `make check` (148 passed, ports 6173/9000) | 90b18ec | 2026-11-07 | pass |
| TEST-TT-038-02 | REQ-TT-038-02 | `make e2e` inside `make check` | 90b18ec | 2026-11-07 | pass |
| TEST-TT-038-03 | REQ-TT-038-03 | `make e2e` inside `make check` (+ `ideas.spec.ts` unchanged) | 90b18ec | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The reported flash and fallback do not happen through the router today: `ProjectLayout` already
  guards both. The change makes `Ideas` hold the guarantee itself; the tests lock both in.
- A disabled TanStack query reports `isLoading` false, so the empty message is also gated on `ready`;
  otherwise a waiting page would say "No open ideas".
- `/ideas` (no slug) is always `ready`, so its picker and list behave as before (TEST-TT-038-03,
  `ideas.spec.ts`).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>