# Log: TT-027

- 2026-11-03: ticket created from the maintainer's report (worktree work not recorded).
- 2026-11-03: decisions by the maintainer: D1 own session under the parent, D2 also a user-level hook, D3 worktree and branch on the Sessions page with agents nested; G1 and G2+G3 approved ("Yes, approve and build"). Worktree `../tasks.tracker-tt-027`, branch `fix/tt-027-worktree-sessions`. Hook inputs checked in the Claude Code hooks reference: SubagentStart has `agent_id`, `agent_type`; SubagentStop adds `agent_transcript_path`, `last_assistant_message`; `cwd` follows Claude into a worktree, `CLAUDE_PROJECT_DIR` does not.
