---
title: "Requirements: TT-034"
summary: "Requirements of TT-034: Today's ports by default; Host ports follow the variables, bind addresses do not; A new .env follows the chosen ports and 3 more."
type: "spec"
status: "done"
tags: ["spec", "tt-034"]
aliases: ["TT-034"]
related: []
updated: 2026-11-06
---

# Requirements: TT-034

_EARS wording. Status: G2 approved (relayed, 2026-11-06). Total: 6 requirements._

### REQ-TT-034-01: Today's ports by default
- **Statement:** WHERE none of `WEB_PORT`, `API_PORT`, `DB_PORT` and `WEB_PROD_PORT` is set, the compose files shall publish db on `127.0.0.1:5432`, api on `127.0.0.1:8000`, web on `${BIND_ADDRESS}:5173` and the production web on `${BIND_ADDRESS}:8080`.
- **Type:** functional
- **Source:** ticket, acceptance criterion 1
- **Acceptance criteria:**
  - `docker compose config` of the dev and prod stacks, with no port variable set, shows exactly those host ports and host IPs.

### REQ-TT-034-02: Host ports follow the variables, bind addresses do not
- **Statement:** WHEN `WEB_PORT`, `API_PORT`, `DB_PORT` or `WEB_PROD_PORT` is set, the compose files shall publish that service on the given host port, keeping the container port and keeping api and db on `127.0.0.1`.
- **Type:** functional / security
- **Source:** ticket, acceptance criteria 2 and 3
- **Acceptance criteria:**
  - With `WEB_PORT=6173 API_PORT=9000 DB_PORT=6432 WEB_PROD_PORT=9080 BIND_ADDRESS=0.0.0.0`, `docker compose config` shows web `0.0.0.0:6173->5173` (prod `0.0.0.0:9080->80`), api `127.0.0.1:9000->8000`, db `127.0.0.1:6432->5432`.
  - Every published port in `docker-compose*.yml` uses its variable (no literal host port left).

### REQ-TT-034-03: A new .env follows the chosen ports
- **Statement:** WHEN `scripts/init_env.py` creates `.env` and any of `WEB_PORT`, `API_PORT`, `DB_PORT`, `WEB_PROD_PORT` or `COMPOSE_PROJECT_NAME` is set in the environment, it shall write those values into the new `.env` and set `CORS_ORIGINS` to `["http://localhost:<WEB_PORT>"]` and `TRACKER_PUBLIC_URL` to `http://localhost:<WEB_PORT>`.
- **Type:** functional
- **Source:** ticket, "CORS and links"
- **Acceptance criteria:**
  - With `WEB_PORT=6173 COMPOSE_PROJECT_NAME=tt-x` the new `.env` has `WEB_PORT=6173`, `COMPOSE_PROJECT_NAME=tt-x`, `CORS_ORIGINS=["http://localhost:6173"]`, `TRACKER_PUBLIC_URL=http://localhost:6173`.
  - With nothing set, the new `.env` equals today's (apart from the generated secrets).
  - `.env.example` lists the four port variables with today's values.

### REQ-TT-034-04: make targets use the stack's ports
- **Statement:** The `e2e` and `evidence` targets shall run Playwright with `E2E_BASE_URL=http://localhost:<WEB_PORT>` and `E2E_API_URL=http://localhost:<API_PORT>`, and `lan-url` shall print `<WEB_PORT>` and `<WEB_PROD_PORT>`, taking each port from the environment, else from `.env`, else its default.
- **Type:** functional
- **Source:** ticket, "Makefile"
- **Acceptance criteria:**
  - `make -n e2e` with a `.env` holding `WEB_PORT=6173` and `API_PORT=9000` prints both URLs with those ports; with no `.env` and no variables, 5173 and 8000.
  - A variable in the environment wins over `.env` (as in docker compose).

### REQ-TT-034-05: Claude follows the API port
- **Statement:** The repository's `.mcp.json` shall address the MCP endpoint as `${TRACKER_API_URL:-http://localhost:8000}/mcp`.
- **Type:** functional
- **Source:** ticket, "Claude"
- **Acceptance criteria:**
  - The `url` in `.mcp.json` is exactly that string; the header still sends `Bearer ${TRACKER_API_TOKEN}`.
  - With `TRACKER_API_URL=http://localhost:9000`, Claude Code's `/mcp` connects to the second stack (manual check).

### REQ-TT-034-06: Two stacks side by side
- **Statement:** WHILE the default stack runs, a second stack started with its own `COMPOSE_PROJECT_NAME`, `WEB_PORT`, `API_PORT` and `DB_PORT` shall start, serve its UI with sign-in and live updates, answer `make doctor` with `TRACKER_API_URL` set, and pass `make e2e`.
- **Type:** functional
- **Source:** ticket, acceptance criterion 2
- **Acceptance criteria:**
  - Stack `tt-033-035` on 6173/9000/6432 (and 9080 for prod) runs next to the maintainer's; `make e2e` passes against it (recorded in verification.md).
