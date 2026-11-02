# Architecture

Tasks Tracker is three containers and one database. The API owns the data, the MCP server and the REST
routes are two doors into the same code, and the UI learns about changes over Server-Sent Events (SSE).

## Containers and ports

Defined in [`docker-compose.yml`](../docker-compose.yml). `make up` builds and starts them all.

| Container | What it runs | Port (host) |
|---|---|---|
| `db` | PostgreSQL 17 (`postgres:17-alpine`), data in the `pgdata` volume | 5432 |
| `api` | FastAPI app served by uvicorn with `--reload`; runs `alembic upgrade head` before it starts | 8000 |
| `web` | Vite dev server for the React UI; proxies `/api` to the `api` container | 5173 |

The `api` container waits for `db` to report healthy. Its `DATABASE_URL` points at the `db` service.

The production-like file [`docker-compose.prod.yml`](../docker-compose.prod.yml) builds the UI once and
serves it with nginx on port 8080. It also runs uvicorn without `--reload` and without the source mounts.

## Backend layering

The backend lives in [`backend/app`](../backend/app). It has three layers:

- **Entry points, thin**: the REST routers in `app/api` and the MCP tools in
  [`app/mcp_server.py`](../backend/app/mcp_server.py). They parse input, call a service and shape the
  output. They hold no business rules.
- **Services**: `app/services/*.py` hold the logic (tasks, boards, links, ideas, sessions and so on).
  A service takes an `AsyncSession`, commits, writes an activity row and publishes an SSE event.
- **Data**: [`app/models.py`](../backend/app/models.py) (SQLAlchemy models) and `app/db.py` (engine and
  sessions). Schema changes are Alembic migrations in `backend/alembic`.

Errors from services are `NotFound` (HTTP 404) and `Invalid` (HTTP 422) in `app/services/errors.py`. The
REST layer maps them to HTTP responses in `app/main.py`. The MCP layer turns them into `ToolError`s, so
Claude sees the real message.

`app/main.py` also creates a first project called **Inbox** on startup when the database has no projects.

## How a change reaches the screen

Every write goes through the same path, whether it comes from the UI or from Claude:

1. A router (`app/api`) or an MCP tool (`app/mcp_server.py`) receives the request.
2. It calls a service function in `app/services`.
3. The service changes the rows and calls `events.record(...)`, which adds an `ActivityLog` row (the
   history shown in the task dialog). The service then commits.
4. After the commit, the service calls `events.publish(...)` with an event name such as `task.updated`.
5. `app/services/events.py` puts the event on the queue of every connected subscriber.
6. The `/api/events` endpoint streams the queue to the browser as SSE.
7. [`frontend/src/lib/sse.ts`](../frontend/src/lib/sse.ts) listens for the named events. It maps the
   prefix of each event (`task` in `task.updated`) to TanStack Query keys, and invalidates them.
8. TanStack Query refetches those queries, and the UI redraws.

```dot
digraph change_flow {
  rankdir=LR;
  node [shape=box, style="rounded", fontname="Helvetica", fontsize=11];
  edge [fontname="Helvetica", fontsize=10];

  caller [label="UI request (REST)\nor Claude (MCP tool)"];
  entry  [label="Router in app/api\nor MCP tool in mcp_server.py\n(thin)"];
  svc    [label="Service in app/services\nchanges rows"];
  commit [label="commit\n+ events.record()\n(ActivityLog row)"];
  pub    [label="events.publish()\nin-process queue per subscriber"];
  sse    [label="GET /api/events\n(text/event-stream)"];
  sseTs  [label="frontend/src/lib/sse.ts\nevent prefix -> query keys"];
  query  [label="TanStack Query\ninvalidateQueries"];
  ui     [label="UI refetches\nand redraws"];

  caller -> entry -> svc -> commit -> pub -> sse -> sseTs -> query -> ui;
}
```

The event names come from the services and are listed in `sse.ts`. Two details matter when you add a
new event:

- Publish after the commit. A subscriber that refetches must see the new rows.
- Name the event with its family (`task.created`, `comment.deleted`). `sse.ts` reads the family before
  the dot to choose which query keys to refresh, so an unknown family refreshes nothing.

The subscriber queue holds 100 events. A slow consumer drops its oldest event rather than blocking writers.
The queue lives in one API process, so the API must run as a single process.

## Authentication

There is one shared secret, `TRACKER_TOKEN`, set in `.env`. It protects the REST API and MCP.

- **REST**: every route under `/api` depends on `require_token` in [`app/auth.py`](../backend/app/auth.py).
  It accepts an `Authorization: Bearer <token>` header, or a `token` query parameter. The query parameter
  exists because the browser's `EventSource` cannot set headers. The UI sends the header on normal
  requests (`frontend/src/lib/api.ts`) and the query parameter for the SSE stream (`sse.ts`).
- **MCP**: the `BearerAuth` wrapper in `app/mcp_server.py` checks the header only. Requests without a
  valid bearer token get HTTP 401.
- **Health**: `GET /health` is open. It runs `SELECT 1` against the database.

The UI gets the token at build time from `VITE_TRACKER_TOKEN`, which the compose files set from
`TRACKER_TOKEN`. Anyone who can load the UI can read the token, so the setup is for a single user on
their own machine. Change the default `change-me` before any real use.

CORS is limited to `CORS_ORIGINS` (default `http://localhost:5173`).

## The MCP mount

The MCP server is built with the `mcp` SDK (`MCPServer` in `app/mcp_server.py`). `build_app()` returns its
streamable HTTP app at `/mcp`, in stateless mode, wrapped by `BearerAuth`.

In `app/main.py` the MCP app is mounted at `/` after the API router, so `/api` and `/health` match first
and `/mcp` falls through to MCP. The FastAPI lifespan starts the MCP session manager, because the lifespan
of a mounted sub-app does not run on its own.

Claude Code reaches it at `http://localhost:8000/mcp` with the bearer token. The repository's
[`.mcp.json`](../.mcp.json) holds that configuration. Tool and resource definitions are listed in
[mcp-tools.md](mcp-tools.md).

## Running the API

The API command in `docker-compose.yml` runs `alembic upgrade head`, then uvicorn with `--reload` and
`--timeout-graceful-shutdown 2`. The graceful timeout matters: an open SSE tab would otherwise keep a
reload waiting forever.

Tests run against a real Postgres, the compose `db` service, through `make test`.

See also [data-model.md](data-model.md) for the entities that the services work on.
