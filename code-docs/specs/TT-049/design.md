---
title: "Design: TT-049"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR (tooling inside ADR-0011)."
type: "spec"
status: "done"
tags: ["spec", "tt-049"]
aliases: ["TT-049"]
related: []
updated: 2026-11-07
---

# Design: TT-049

_Status: G2+G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07). No ADR (tooling inside ADR-0011)._

## Approach
- `e2e/tests/analytics-export.spec.ts:98`: `(await soon.getAttribute("href"))!`.
- `Makefile`:
  ```make
  typecheck:
  	docker compose exec -T web npm run typecheck
  	cd e2e && npm run typecheck
  ```
- `scripts/pre_push.py`: `COMMANDS["typecheck"] = [["make", "typecheck"]]`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| e2e typecheck inside `make typecheck` (D1) | The ticket's target; `make check` and the hook follow. | `typecheck-e2e` target: a second name to remember and to wire into check and the hook. | |
| The hook calls `make typecheck` (D2) | One definition. | Listing both commands in `pre_push.py`: two places to keep in step. | |
| On the host | `e2e/` lives and runs on the host. | In the web container: it does not mount `e2e/`. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `Makefile` `typecheck` | adds the e2e typecheck | `make typecheck`, `make check` | REQ-TT-049-01 |
| `e2e/tests/analytics-export.spec.ts` | type fix | | REQ-TT-049-01 |
| `scripts/pre_push.py` | typecheck step runs make | pre-push hook | REQ-TT-049-02 |

## SOUP changes
None.
