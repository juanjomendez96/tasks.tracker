---
title: "Design: TT-076"
summary: "Status: G3 approved 2026-11-13. No ADR (a fix inside ADR-0011's tooling)."
type: "spec"
status: "done"
tags: ["spec", "tt-076"]
aliases: ["TT-076"]
related: []
updated: 2026-11-13
---

# Design: TT-076

_Status: G3 approved 2026-11-13. No ADR (a fix inside ADR-0011's tooling)._

## Approach
In `scripts/publish_evidence.py`:
- `prepare_worktree`: `ls-remote` code 0 = fetch path, 2 = orphan path, else `sys.exit("can't reach GitHub (git ls-remote exited N)")` before the temp directory is made. The rest runs in `try/except BaseException`: `cleanup(root, path)` then re-raise (`run` exits with `SystemExit`).
- Orphan: `git checkout --orphan pr-evidence-first-run` (a throwaway name) instead of `pr-evidence`; the push already uses `HEAD:refs/heads/pr-evidence`. `cleanup` = `git worktree remove --force` + `git branch -D pr-evidence-first-run` (check=False) + `shutil.rmtree(path, ignore_errors=True)`. `main` calls it in `finally`.
- `sweep(root)`, first thing in `main`: `git worktree prune` (check=False); read `git worktree list --porcelain` for `branch refs/heads/<name>` lines; each of `pr-evidence-first-run` and `pr-evidence` that exists locally and is not checked out is reported in one stderr line and removed with `git branch -D` (check=False). Local refs only, never the remote.

## Decisions
| Decision | Rationale | Rejected alternatives |
|---|---|---|
| Throwaway orphan branch, deleted in cleanup | Smallest change; the commit and push code stay identical. | `git commit-tree` plumbing: rewrites the commit step for no gain. |

## Software items and interfaces
| Item | Change | Requirements |
|---|---|---|
| `scripts/publish_evidence.py` | `prepare_worktree`, new `cleanup` and `sweep`, `main` | REQ-TT-076-01..04 |

## SOUP changes
None.
