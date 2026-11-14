---
title: "Design: TT-043"
summary: "Status: G2+G3 approved by the main session on the maintainer's behalf (2026-11-07). No ADR (a bug fix inside ADR-0011's tooling)."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Design: TT-043

_Status: G2+G3 approved by the main session on the maintainer's behalf (2026-11-07). No ADR (a bug fix
inside ADR-0011's tooling)._

## Approach
- `.githooks/pre-push`:
  ```sh
  script="$(git rev-parse --show-toplevel)/scripts/pre_push.py"
  [ -f "$script" ] || exit 0
  exec python3 "$script" "$@"
  ```
- `scripts/publish_evidence.py`: `fresh(source, since) -> list[str]` (PNG names with `st_mtime >= since`,
  sorted); `main` takes `since` from `git log -1 --format=%ct <sha>` and exits with "Run `make e2e
  evidence`" when the list is empty; `commit_and_push` copies only those files.
- `Makefile`: `evidence:` without the `e2e` prerequisite; `make e2e evidence` runs both in order.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| Wrapper exits 0 without the script | The ticket's fix; works for any such checkout. | `--no-verify` in `publish_evidence.py`: bypasses the hook for every evidence push. | |
| Publish only, chain with make | One target, no new option. | `evidence-publish` target: two names for nearly the same thing. | |
| Fresh PNGs only | No stale evidence once e2e is not rerun. | Clear `e2e/evidence` before each run: changes the test helpers, still racy with `e2e-changed`. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `.githooks/pre-push` | exit 0 without the script | git pre-push hook | REQ-TT-043-01 |
| `scripts/publish_evidence.py`, `Makefile` | `fresh`, publish-only target | `make evidence`, `make e2e evidence` | REQ-TT-043-02 |
| README, CLAUDE.md | evidence workflow | | REQ-TT-043-02 |

## SOUP changes
None.
