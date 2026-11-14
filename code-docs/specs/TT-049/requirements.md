---
title: "Requirements: TT-049"
summary: "Requirements of TT-049: make typecheck covers the e2e package, and it is clean; the pre-push hook typechecks with make typecheck."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Requirements: TT-049

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). Total: 2 requirements._

### REQ-TT-049-01: make typecheck covers the e2e package, and it is clean
- **Statement:** `make typecheck` shall typecheck `frontend/` and then `e2e/` (`cd e2e && npm run typecheck`), and so shall `make check`; the e2e package shall typecheck without errors.
- **Type:** functional
- **Source:** ticket, Expected outcome
- **Acceptance criteria:**
  - `make -n typecheck` names the frontend's `npm run typecheck` and then `cd e2e && npm run typecheck`.
  - `make -n check` still runs its steps in order, with the e2e typecheck before the build.
  - `make typecheck` passes on the branch (it failed on main at `analytics-export.spec.ts:98`).

### REQ-TT-049-02: the pre-push hook typechecks with make typecheck
- **Statement:** WHEN the pre-push hook runs its typecheck step, it shall run `make typecheck`.
- **Type:** functional
- **Source:** ticket, Expected outcome ("so the hook")
- **Acceptance criteria:**
  - The hook's run of every step calls `make typecheck`; `plan()`'s steps are unchanged.
