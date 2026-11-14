---
title: "Scope: TT-034 Host ports from environment variables"
summary: "Change type: improvement (released as fix:, patch). Ticket: TT-034. Status: G1 approved (relayed, 2026-11-06). Shares one branch (fix/tt-033-036-copy-ports-ci-analytics) and one PR with TT-033, TT-035 and TT-036, at the."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Scope: TT-034 Host ports from environment variables

_Change type: improvement (released as `fix:`, patch). Ticket: TT-034. Status: G1 approved (relayed, 2026-11-06)._
_Shares one branch (`fix/tt-033-036-copy-ports-ci-analytics`) and one PR with TT-033, TT-035 and TT-036, at the
maintainer's request, to save GitHub Actions minutes. Built first, so the branch can run its own stack._

## Goal
A second stack (a worktree's) runs next to the default one by setting a few variables instead of
editing the compose files; with nothing set, everything stays on 5173, 8000, 5432 and 8080.

## In scope
- `docker-compose.yml`: host side of each published port from `DB_PORT` (default 5432), `API_PORT`
  (8000), `WEB_PORT` (5173); `docker-compose.prod.yml`: `WEB_PROD_PORT` (8080). Container ports and
  bind addresses unchanged (api and db on `127.0.0.1`, the UI on `BIND_ADDRESS`).
- `.env.example`: the four variables with today's values.
- `scripts/init_env.py` (`make up`, only when it creates `.env`): copies `WEB_PORT`, `API_PORT`,
  `DB_PORT`, `WEB_PROD_PORT` and `COMPOSE_PROJECT_NAME` from the environment into the new `.env`, and
  derives `CORS_ORIGINS` and `TRACKER_PUBLIC_URL` from `WEB_PORT`. An existing `.env` is never touched.
- `Makefile`: `e2e` (and so `evidence`) pass `E2E_BASE_URL` and `E2E_API_URL` from the ports; `lan-url`
  prints the real ports. Ports are read from the environment, else from `.env`, else the default.
- `.mcp.json`: `"url": "${TRACKER_API_URL:-http://localhost:8000}/mcp"` (Claude Code expands
  `${VAR:-default}` inside a larger string in `url`; documented at code.claude.com/docs/en/mcp).
- Docs: README (URLs, LAN, production build, Connect Claude Code), CLAUDE.md (Commands, Conventions),
  AGENTS.md (how a worktree starts its own stack), `docs/architecture.md` port table.

## Out of scope
- Ports inside the containers; finding a free port automatically (ticket).
- Rewriting an existing `.env` (the maintainer's keeps working: compose falls back to the defaults).
- Generating `TRACKER_ADMIN_TOTP_SECRET` in `init_env.py` for worktree stacks (e2e needs it; set by hand
  as today, or a follow-up idea).
- The hard-coded `localhost:8000` default inside `scripts/doctor.py` and the session hook: they already
  read `TRACKER_API_URL`, which is the documented override.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Deployment (`docker-compose*.yml`, `.env.example`, `Makefile`, `scripts/init_env.py`, `.mcp.json`) | A | Host ports become variables. |
| Backend, frontend, database | A | None (internal ports unchanged). |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | no | |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | Network exposure: published ports change number only; api and db must stay on `127.0.0.1` (RISK-TT-034-01). |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | |
| Does it add or update third-party software (SOUP)? (IEC 62304) | no | |
| Does it change user-facing behavior, labeling or instructions for use? | yes | README and CLAUDE.md document the variables. |

## Safety impact
None.
