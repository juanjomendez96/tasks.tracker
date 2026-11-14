---
title: "Scope: TT-049 Typecheck the e2e package (it has an error nobody catches)"
summary: "Change type: bug fix (released as fix:, patch). Ticket: TT-049. Bundled with TT-050 and TT-051 on fix/tt-049-051-tooling (one PR, to save CI minutes). Status: G1 approved by the main session on the maintainer's behalf."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Scope: TT-049 Typecheck the e2e package (it has an error nobody catches)

_Change type: bug fix (released as `fix:`, patch). Ticket: TT-049. Bundled with TT-050 and TT-051 on
`fix/tt-049-051-tooling` (one PR, to save CI minutes). Status: G1 approved by the main session on the
maintainer's behalf (delegation, 2026-11-07)._

## Goal
The browser tests' TypeScript is typechecked wherever the frontend is, and it is clean.

## Problem report
- **Observed (main at 9f8272c):** `cd e2e && npx tsc --noEmit` fails:
  `tests/analytics-export.spec.ts(98,18): error TS2345: Argument of type 'string | null' is not assignable to parameter of type 'string | URL'.`
- **Cause:** `await soon.getAttribute("href")!` puts the `!` on the promise, not on its value. Nothing
  runs `tsc` in `e2e/`: Playwright strips types without checking them, and `make typecheck` (so
  `make check` and the pre-push hook) checks only `frontend/`.
- **Expected:** no type error, and `make typecheck` reports one in `e2e/` next time.
- **Reproduce:** `cd e2e && npx tsc --noEmit` (exit 2).

## Decisions (taken by the building agent inside the ticket; G1 approved by the main session)
| # | Question | Options | Decision |
|---|---|---|---|
| D1 | Where e2e is typechecked | (a) `make typecheck` runs `cd e2e && npm run typecheck` on the host after the frontend's; (b) a new `make typecheck-e2e` target | **(a)**: the ticket asks for `make typecheck`; `make check` gets it for free. On the host because e2e already runs there (`make e2e-install`). |
| D2 | The hook's typecheck step | (a) it runs `make typecheck`; (b) it lists both commands itself | **(a)**: one definition of "typecheck", as `e2e` already does with `make e2e`. |

## In scope
- The type error in `e2e/tests/analytics-export.spec.ts`.
- `Makefile` `typecheck`; `scripts/pre_push.py` typecheck step; their unit tests; README/CLAUDE.md lines.

## Out of scope
- `ci.yml` (the ticket: local only; CI has no e2e `node_modules`).
- Stricter compiler options or linting for `e2e/`.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Developer tooling (`Makefile`, `scripts/pre_push.py`), browser tests | A | Bug fix. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | no | |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | `typescript` was already an e2e dev dependency. |
| Does it change user-facing behavior, labeling or instructions for use? | no | Developer workflow; docs updated. |

## Safety impact
None.
