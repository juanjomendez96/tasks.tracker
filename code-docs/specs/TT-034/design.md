---
title: "Design: TT-034"
summary: "Status: G2+G3 approved (relayed, 2026-11-06). No ADR: no new item, interface or SOUP."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Design: TT-034

_Status: G2+G3 approved (relayed, 2026-11-06). No ADR: no new item, interface or SOUP._

## Approach
- **Compose** (only the host side changes):
  - db: `"127.0.0.1:${DB_PORT:-5432}:5432"`
  - api: `"127.0.0.1:${API_PORT:-8000}:8000"`
  - web: `"${BIND_ADDRESS:-127.0.0.1}:${WEB_PORT:-5173}:5173"`
  - prod web: `"${BIND_ADDRESS:-127.0.0.1}:${WEB_PROD_PORT:-8080}:80"`
  Containers keep talking on `api:8000` and `db:5432`, so `DATABASE_URL`, `API_URL`, the Vite proxy and
  nginx do not change. Vite's HMR client connects to the page's own port, so a moved `WEB_PORT` needs no
  Vite setting (checked on the second stack, REQ-TT-034-06).
- **`.env.example`:** a "Ports on this machine" block with `WEB_PORT=5173`, `WEB_PROD_PORT=8080`,
  `API_PORT=8000`, `DB_PORT=5432`, and a comment that `CORS_ORIGINS` and `TRACKER_PUBLIC_URL` must follow
  `WEB_PORT` (done for you when `make up` creates `.env`).
- **`scripts/init_env.py`:** `fill(example, environ)` also replaces the lines of `WEB_PORT`, `API_PORT`,
  `DB_PORT`, `WEB_PROD_PORT` with values from `environ`, appends `COMPOSE_PROJECT_NAME=<value>` when set
  (compose reads it from `.env`), and when `WEB_PORT` is set rewrites `CORS_ORIGINS` and
  `TRACKER_PUBLIC_URL`. Only digits are accepted for a port (anything else: exit with a message).
  Python 3.9 compatible (host interpreter).
- **Makefile:** one helper reads a single key from `.env` without loading the file (it holds secrets):
  `port = $(or $($(1)),$(shell sed -n 's/^$(1)=//p' .env 2>/dev/null),$(2))`, then
  `WEB := $(call port,WEB_PORT,5173)` and likewise `API`, `WEB_PROD`. `e2e` runs
  `E2E_BASE_URL=http://localhost:$(WEB) E2E_API_URL=http://localhost:$(API) npx playwright test`;
  `lan-url` prints `$(WEB)` and `$(WEB_PROD)`.
- **`.mcp.json`:** `"url": "${TRACKER_API_URL:-http://localhost:8000}/mcp"`. Claude Code documents
  `${VAR:-default}` in `url` and inside a larger string; an unset variable falls back to the default, so
  nothing changes for anyone who does not set it.
- **Worktree recipe (AGENTS.md, README):**
  `COMPOSE_PROJECT_NAME=tt-033-035 WEB_PORT=6173 API_PORT=9000 DB_PORT=6432 WEB_PROD_PORT=9080 make up`
  writes them into the worktree's own `.env`; later `make` and `docker compose` calls there pick them up;
  Claude and `make doctor` use `TRACKER_API_URL=http://localhost:9000`.

## Decisions
| Decision | Rationale | Rejected alternatives (one line each) | ADR |
|---|---|---|---|
| `${VAR:-default}` in compose | Defaults keep an old `.env` working. | `${VAR}` with values only in `.env`: breaks every existing `.env`. | |
| `init_env.py` writes the ports into the new `.env` | One command per worktree; later commands need no exported variables. | Only document "export them in every shell": easy to forget, then the wrong stack answers (RISK-TT-034-03). | |
| Makefile reads one key from `.env` with `sed` | No secrets loaded into make. | `include .env`: loads every secret into make's variables and breaks on unusual values. | |
| `.mcp.json` uses `${TRACKER_API_URL:-…}` | Same variable as the hook and doctor; documented by Claude Code. | A separate `.mcp.local.json` / `claude mcp add` per worktree: more steps, not versioned. | |
| Port test reads `docker compose config` | Tests what compose really publishes (extends `tests/test_lan_access.py`). | Regex over the YAML: misses interpolation mistakes. | |

## Software items and interfaces
| Item | Change | Interface / contract | Requirements |
|---|---|---|---|
| `docker-compose.yml`, `docker-compose.prod.yml` | host ports from variables | env vars `WEB_PORT`, `API_PORT`, `DB_PORT`, `WEB_PROD_PORT` | REQ-TT-034-01, 02 |
| `.env.example`, `scripts/init_env.py` | port block; copy and derive | `.env` keys | REQ-TT-034-03 |
| `Makefile` | `e2e`, `evidence`, `lan-url` | `E2E_BASE_URL`, `E2E_API_URL` | REQ-TT-034-04 |
| `.mcp.json` | url expansion | `TRACKER_API_URL` | REQ-TT-034-05 |
| `tests/test_lan_access.py` (renamed or extended as `test_ports.py`), `tests/test_init_env.py`, new `tests/test_makefile_ports.py`, `tests/test_mcp_json.py` | tests | | REQ-TT-034-01 to 05 |

## SOUP changes
None.
