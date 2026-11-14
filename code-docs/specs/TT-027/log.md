---
title: "Log: TT-027"
summary: "Append-only record of the phases, gates and agent work of TT-027."
type: "spec"
status: "done"
tags: ["spec", "tt-027"]
aliases: ["TT-027"]
related: []
updated: 2026-11-03
---

# Log: TT-027

- 2026-11-03: ticket created from the maintainer's report (worktree work not recorded).
- 2026-11-03: decisions by the maintainer: D1 own session under the parent, D2 also a user-level hook, D3 worktree and branch on the Sessions page with agents nested; G1 and G2+G3 approved ("Yes, approve and build"). Worktree `../tasks.tracker-tt-027`, branch `fix/tt-027-worktree-sessions`. Hook inputs checked in the Claude Code hooks reference: SubagentStart has `agent_id`, `agent_type`; SubagentStop adds `agent_transcript_path`, `last_assistant_message`; `cwd` follows Claude into a worktree, `CLAUDE_PROJECT_DIR` does not.
- 2026-11-03: built, tests first: migration `0016_session_agents`, `parent_session_id`/`agent_type` on start, location on end, hook SubagentStart/SubagentStop, main-repository marker fallback, `--user` mode, `scripts/install_user_hooks.py` + `make install-user-hooks`, doctor (five events, user hook as info), project settings for the two agent events, Sessions page (agents nested, worktree and branch), docs. Backend 370 passed, 56 stdlib tests OK, tsc clean, e2e 120/120. Ready for G4.
- 2026-11-03: G4 approved by the maintainer ("Approve").
