---
title: "Requirements: TT-076"
summary: "Requirements of TT-076: only a missing branch starts the orphan; no temporary worktree is leaked; the first-time orphan leaves no local branch and 1 more."
type: "spec"
status: "done"
tags: ["spec", "tt-076"]
aliases: ["TT-076"]
related: []
updated: 2026-11-13
---

# Requirements: TT-076

_EARS wording. Status: G2 approved by the maintainer 2026-11-13 (with REQ-04). Total: 4 requirements._

### REQ-TT-076-01: only a missing branch starts the orphan
- **Statement:** WHEN `git ls-remote --exit-code --heads origin pr-evidence` exits 2, the script shall create the first-time orphan; IF it exits with any other non-zero code, THEN it shall stop with a message naming the code ("can't reach GitHub (git ls-remote exited N)") and create no branch and no worktree.
- **Type:** functional
- **Source:** ticket, Expected outcome
- **Acceptance criteria:**
  - Exit 128: `prepare_worktree` exits with that message; no `git worktree add` or `checkout --orphan` ran.
  - Exit 2: the orphan path runs; exit 0: the fetch path runs.

### REQ-TT-076-02: no temporary worktree is leaked
- **Statement:** IF any step of preparing or pushing the evidence worktree fails, THEN the script shall remove the temporary worktree before exiting.
- **Type:** functional
- **Source:** ticket, Cause
- **Acceptance criteria:**
  - A failing `git fetch` (inside `prepare_worktree`) leaves the temp directory removed and `git worktree remove` called on it.

### REQ-TT-076-03: the first-time orphan leaves no local branch
- **Statement:** WHEN the first-time orphan has been pushed (or has failed), the script shall leave no local branch behind; the push shall go to `refs/heads/pr-evidence`.
- **Type:** functional
- **Source:** ticket, Expected outcome
- **Acceptance criteria:**
  - The orphan is built on a throwaway branch name, not `pr-evidence`; cleanup runs `git branch -D` on it.
  - The push still targets `HEAD:refs/heads/pr-evidence`.

### REQ-TT-076-04: leftovers of earlier failed runs are cleared at the start
- **Statement:** WHEN `main` starts, the script shall run `git worktree prune`, and shall delete a local `pr-evidence-first-run` branch and the legacy local `pr-evidence` branch unless a live worktree has it checked out, printing one line on stderr for each deleted; it shall never touch the remote branch.
- **Type:** functional
- **Source:** maintainer addition at G2, 2026-11-13
- **Acceptance criteria:**
  - Both local branches present, none checked out: both deleted (`git branch -D`), one stderr line each.
  - A branch listed as `branch refs/heads/<name>` in `git worktree list --porcelain`: not deleted.
  - No `git push` or `--delete` on the remote is issued; a missing branch prints nothing.
