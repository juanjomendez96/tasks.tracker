---
title: "Requirements: TT-043"
summary: "Requirements of TT-043: A checkout without the hook script is not checked; make evidence publishes without rerunning e2e."
type: "spec"
status: "done"
tags: ["spec", "tt-043"]
aliases: ["TT-043"]
related: []
updated: 2026-11-07
---

# Requirements: TT-043

_EARS wording. Status: G2 approved by the main session on the maintainer's behalf (2026-11-07). Total: 2 requirements._

### REQ-TT-043-01: A checkout without the hook script is not checked
- **Statement:** WHEN `git push` runs the `.githooks/pre-push` wrapper in a checkout that has no `scripts/pre_push.py`, the wrapper shall exit 0 without output; otherwise it shall run that script with the hook's arguments and exit with its code.
- **Type:** functional
- **Source:** ticket, Fix
- **Acceptance criteria:**
  - In a git checkout without the script: exit 0, empty stderr.
  - In a checkout with a script that prints its arguments and exits 3: the arguments are printed and the exit code is 3.

### REQ-TT-043-02: make evidence publishes without rerunning e2e
- **Statement:** `make evidence` shall run only `scripts/publish_evidence.py`, which shall post the PNGs in `e2e/evidence` written at or after the commit time of the evidence commit and, IF there are none, THEN stop and say to run `make e2e evidence`.
- **Type:** functional
- **Source:** ticket, Also; scope.md D2, D3
- **Acceptance criteria:**
  - `make -n evidence` names `publish_evidence.py` and not `playwright test`.
  - `fresh(folder, since)` returns the PNGs with a modification time at or after `since`, sorted, and ignores other files.
