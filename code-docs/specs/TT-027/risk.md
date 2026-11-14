---
title: "Risk: TT-027"
summary: "Risk of TT-027: The user-level hook touches other repositories; The installer damages the user's Claude settings; Sessions recorded twice and 2 more."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Risk: TT-027

_Status: G3 approved by the maintainer on 2026-11-03. Class A: the regulated sections are not applicable._

### RISK-TT-027-01: The user-level hook touches other repositories
- **Hazard:** a hook in `~/.claude/settings.json` runs in every Claude Code session on the machine and could send other repositories' paths to the tracker.
- **Risk before mitigation:** medium (privacy of unrelated work).
- **Control:** REQ-TT-027-04: without `.tasks-tracker.json` (here or in the main repository) the hook makes no request at all.
- **Residual:** low.

### RISK-TT-027-02: The installer damages the user's Claude settings
- **Hazard:** rewriting `~/.claude/settings.json` loses other settings or hooks.
- **Risk before mitigation:** medium.
- **Control:** REQ-TT-027-05: merge only the five entries, keep everything else, write a backup first, idempotent; tested on a copy.
- **Residual:** low.

### RISK-TT-027-03: Sessions recorded twice
- **Hazard:** project and user hooks both fire.
- **Risk before mitigation:** low (start is idempotent, but activity and ends would double).
- **Control:** REQ-TT-027-04: the `--user` copy stays silent where the project hook is configured.
- **Residual:** low.

### RISK-TT-027-04: Agent output stored
- **Hazard:** a subagent's final message holds code or secrets.
- **Risk before mitigation:** medium.
- **Control:** REQ-TT-027-02: only paths and git values are sent; the final message never leaves the hook.
- **Residual:** low.

### RISK-TT-027-05: Task links go to the wrong session
- **Hazard:** while several agents run, a task change on the claude channel links to the most recently active open session of the person, which may be a sibling agent.
- **Risk before mitigation:** low.
- **Control:** none (accepted: the same rule as TT-025 D3; links stay within the person's own sessions and are visible under the parent).
- **Residual:** low.
