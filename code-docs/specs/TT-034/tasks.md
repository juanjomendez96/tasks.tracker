---
title: "Tasks: TT-034"
summary: "The ordered build tasks of TT-034, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Tasks: TT-034

_Ordered; one red-green-refactor cycle each; one commit for the whole task (`fix(TT-034): ...`), as
agreed for this shared branch. Built first. Status: G3 approved (relayed, 2026-11-06)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | unittest: default ports and bind addresses for dev and prod (seen passing today, it pins the baseline); with the four variables and `BIND_ADDRESS=0.0.0.0`, the new host ports and unchanged bind addresses, seen failing. Then the compose files | REQ-TT-034-01, REQ-TT-034-02 | TEST-TT-034-01, TEST-TT-034-02 | done |
| 2 | unittest: `init_env.main` with ports and `COMPOSE_PROJECT_NAME` in the environment writes them and derives CORS and public URL; nothing set = today's text; `.env.example` has the four keys; seen failing. Then `init_env.py` and `.env.example` | REQ-TT-034-03 | TEST-TT-034-03 | done |
| 3 | unittest: `make -n e2e` and `make -n lan-url` from a temp dir with a temp `.env` (and with a variable overriding it); seen failing. Then the Makefile | REQ-TT-034-04 | TEST-TT-034-04 | done |
| 4 | unittest: `.mcp.json` url and header; seen failing. Then `.mcp.json` | REQ-TT-034-05 | TEST-TT-034-05 | done |
| 5 | Start stack `tt-033-035` on 6173/9000/6432 next to the maintainer's; sign in, see a live update, `make doctor` with `TRACKER_API_URL`, `make e2e` | REQ-TT-034-06 | TEST-TT-034-06 (manual run, recorded) | done |
| 6 | Docs: README, CLAUDE.md (Commands, Conventions), AGENTS.md worktree recipe, `docs/architecture.md` | all (documentation) | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-034-01 | `tests/test_lan_access.py` (extended) | REQ-TT-034-01 |
| TEST-TT-034-02 | `tests/test_lan_access.py` (extended) | REQ-TT-034-02 |
| TEST-TT-034-03 | `tests/test_init_env.py` | REQ-TT-034-03 |
| TEST-TT-034-04 | `tests/test_makefile_ports.py` | REQ-TT-034-04 |
| TEST-TT-034-05 | `tests/test_mcp_json.py` | REQ-TT-034-05 |
| TEST-TT-034-06 | manual run on stack `tt-033-035`, recorded in verification.md | REQ-TT-034-06 |
