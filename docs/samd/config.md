# SaMD project configuration

_Read by the `sdd` skill at the start of every change. Fill in every field; the skill never guesses a safety class._

## Product
- **Name:** Tasks Tracker
- **Intended use:** Not a medical device. A personal agentic Kanban for one user: projects, boards, tasks, ideas and a log of Claude sessions, run locally with Docker. It has no clinical purpose and no clinical output.
- **Regulatory context:** Not a medical device and not SaMD. No regulatory classification applies. The SDD layout is kept for traceability and consistency; every software item is treated as IEC 62304 Class A. Regulated sections (ISO 14971, GDPR health data, GxP) are marked not applicable.

## Software items
| Item | Path(s) | IEC 62304 safety class | Notes |
|---|---|---|---|
| Backend API | `backend/app/api`, `backend/app/services` | A | FastAPI REST API. Business logic lives in services. No clinical or health function. |
| MCP server | `backend/app/mcp_server.py` | A | Lets Claude read and write the board. Same services as the REST API. |
| Frontend | `frontend/` | A | React 19 + Vite UI. Display and editing only. |
| Database | PostgreSQL 17, Alembic migrations in `backend/alembic` | A | Stores the board data. No clinical or health data. |

## Data categories
| Category | Examples | Personal data (GDPR) | Special category (health) | GxP record |
|---|---|---|---|---|
| Task and idea text | titles, descriptions, output, tags, custom field values, comments | no (only the single local user's own text) | no | no |
| Project and board structure | project names, board and column names, colours, saved views | no | no | no |
| Activity and session logs | task history (`ActivityLog`), Claude session notes | no (only the local user's own actions) | no | no |
| Access secret | `TRACKER_TOKEN` (kept in the local `.env`, never in the repository) | no | no | no |

## Commands
- **Run tests:** `make test` (backend pytest against the real Postgres in Docker). Also `python3 -m unittest discover -s tests` (release tooling, stdlib only) and `make e2e` (Playwright, against the running stack).
- **Lint / static analysis:** backend `ruff check app tests alembic` and `ruff format --check app tests alembic`; frontend `npm run typecheck`; `alembic check` for model changes.
- **Test directories:** `backend/tests/`, `tests/` (release tooling), `e2e/tests/` (browser tests).

## Approver roles
| Gate | What is approved | Role |
|---|---|---|
| G1 | Scope | maintainer |
| G2 | Requirements and risk | maintainer |
| G3 | Design and tasks (for Class A, G2 and G3 can be one approval) | maintainer |
| G4 | Release review (docs, PR summary, verification) before the PR is created | maintainer |
