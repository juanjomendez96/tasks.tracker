---
title: "Architecture"
summary: "Three containers and one database: how the API, the MCP server and the UI fit together, how a change reaches the screen over SSE, how authentication and sessions work, and the analytics, roadmap and canvas read paths."
type: "guide"
tags: ["architecture", "backend", "auth", "sse"]
aliases: ["architecture", "Architecture"]
related: ["[[data-model]]", "[[mcp-tools]]", "[[rest]]", "[[svc-events]]", "[[svc-permissions]]", "[[features/running-the-stack]]"]
updated: 2026-11-14
---

# Architecture

Tasks Tracker is three containers and one database. The API owns the data, the MCP server and the REST
routes are two doors into the same code, and the UI learns about changes over Server-Sent Events (SSE).
Every caller signs in as a person, and every service checks that person's role before it acts.

## Containers and ports

The people and tools that reach the stack, and what runs inside it.

```dot
digraph containers {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  person [label="Person" shape=oval];
  claude [label="Claude Code" shape=oval];

  subgraph cluster_stack {
    label="docker compose"; labeljust=l; fontcolor="#475569";
    style="rounded,filled"; fillcolor="#EEF2F7"; color="#CBD5E1";
    web    [label="web\nReact UI"];
    api    [label="api\nREST + MCP + SSE" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
    db     [label="db\nPostgreSQL 17" shape=cylinder];
    images [label="images volume" shape=cylinder];
  }

  person -> web [label="browser"];
  web -> api [label="/api"];
  claude -> api [label="/mcp"];
  api -> web [label="SSE events" style=dashed constraint=false];
  api -> db;
  api -> images;
}
```

Defined in [`docker-compose.yml`](../docker-compose.yml). `make up` builds and starts them all.

| Container | What it runs | Port (host, default) |
|---|---|---|
| `db` | PostgreSQL 17 (`postgres:17-alpine`), data in the `pgdata` volume | `DB_PORT` (5432) |
| `api` | FastAPI app served by uvicorn with `--reload`; runs `alembic upgrade head` before it starts; image files in the `images` volume at `/data/images` (TT-071, ADR-0018) | `API_PORT` (8000) |
| `web` | Vite dev server for the React UI; proxies `/api` to the `api` container | `WEB_PORT` (5173) |

Only the host side follows the variables (TT-034); inside the compose network the containers always use
`db:5432` and `api:8000`, and the UI listens on 5173.

The `api` container waits for `db` to report healthy. Its `DATABASE_URL` points at the `db` service.

The production-like file [`docker-compose.prod.yml`](../docker-compose.prod.yml) builds the UI once and
serves it with nginx on port 8080 (`WEB_PROD_PORT`). It also runs uvicorn without `--reload` and without the source mounts,
but keeps the `images` volume; nginx accepts request bodies up to 11 MB on the two image upload routes only (every other route keeps its 1 MB
default), so uploads reach the api, which refuses anything over 10 MB itself; nginx's own 413 is JSON, not its HTML page.

A backup is the database **and** the `images` volume: a database restored without the volume shows
broken images (their URLs answer 404), and files restored without their rows are never served.

## Backend layering

The backend lives in [`backend/app`](../backend/app). It has three layers:

- **Entry points, thin**: the REST routers in `app/api` and the MCP tools in
  [`app/mcp_server.py`](../backend/app/mcp_server.py). They parse input, pass the principal to a service
  and shape the output. They hold no business rules and no role checks.
- **Services**: `app/services/*.py` hold the logic (tasks, boards, links, ideas, sessions, memberships and
  so on). A service takes an `AsyncSession`, then the principal as its second argument, checks the
  principal's role in `app/services/permissions.py`, commits, writes an activity row and publishes an SSE
  event. `permissions.py` is the only place that decides access.
- **Data**: [`app/models.py`](../backend/app/models.py) (SQLAlchemy models) and `app/db.py` (engine and
  sessions). Schema changes are Alembic migrations in `backend/alembic`.

Errors from services are `Unauthenticated` (HTTP 401), `Forbidden` (403), `NotFound` (404) and `Invalid`
(422), all in `app/services/errors.py`. A project the person cannot see gives the same 404 as a project
that does not exist. The REST layer maps the errors to HTTP responses in `app/main.py`. The MCP layer
turns them into `ToolError`s, so Claude sees the real message.

On start-up, `app/main.py` checks `TRACKER_SECRET_KEY`, creates a first project called **Inbox** when the
database has no projects, and creates the first application admin from `TRACKER_ADMIN_*` when no admin
exists yet. The admin then becomes project admin of every project that already exists.

## How a change reaches the screen

Every write goes through the same path, whether it comes from the UI or from Claude:

1. A router (`app/api`) or an MCP tool (`app/mcp_server.py`) receives the request and its principal.
2. It calls a service function in `app/services`.
3. The service checks the role, changes the rows and calls `events.record(..., principal, ...)`, which
   adds an `ActivityLog` row (the history shown in the task dialog) with the acting user. The service
   then commits.
4. After the commit, the service calls `events.publish(event, data, project_id)` with an event name such
   as `task.updated`.
5. `app/services/events.py` puts the event on the queue of every connected subscriber.
6. The `/api/events` endpoint streams the queue to the browser as SSE. It takes whatever is queued as one
   batch and, before sending it, checks once which of the batch's projects the subscriber may still see
   (`permissions.visible_projects`, a fixed number of queries per batch, TT-045), so a personal project's
   events reach its owner only (TT-041) and a burst of writes costs one check, not one per event. Events
   without a project (such as `project.deleted`) go to every subscriber. An event published with a
   `user_id` (`notification.created`, `notification.read`; TT-059, ADR-0015) goes only to that person's
   streams, with no project check.
7. [`frontend/src/lib/sse.ts`](../frontend/src/lib/sse.ts) listens for the named events. It maps the
   prefix of each event (`task` in `task.updated`) to TanStack Query keys, and invalidates them.
8. TanStack Query refetches those queries, and the UI redraws.

```dot
digraph change_flow {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  caller [label="UI request\nor Claude tool" shape=oval];
  entry  [label="Router or MCP tool\n(thin)"];
  svc    [label="Service\ncheck role, change rows" color="#4F46E5" fillcolor="#E0E7FF" penwidth=1.6];
  commit [label="commit\n+ ActivityLog row"];
  pub    [label="events.publish\nqueue per subscriber"];
  sse    [label="GET /api/events\nper-project check"];
  ui     [label="sse.ts invalidates\nTanStack queries, UI redraws"];

  caller -> entry -> svc -> commit -> pub -> sse -> ui;
}
```

The event names come from the services and are listed in `sse.ts`. Three details matter when you add a
new event:

- Publish after the commit. A subscriber that refetches must see the new rows.
- Pass the project id. `events.publish(event, data, project_id)` lets the stream decide who may receive
  the event. A subscriber who loses access to a project stops receiving its events at once.
- Name the event with its family (`task.created`, `comment.deleted`). `sse.ts` reads the family before
  the dot to choose which query keys to refresh, so an unknown family refreshes nothing.

The subscriber queue holds 100 events. A slow consumer drops its oldest event rather than blocking writers.
The queue lives in one API process, so the API must run as a single process. `project.deleted` carries
only the id and goes to every signed-in subscriber, because nobody can see a deleted project any more.

## Authentication

Every caller becomes a **principal** (user id, application role and channel `ui`, `api` or `claude`)
before any service runs. Two kinds of credential produce one:

- **The browser** holds a session cookie, obtained by signing in.
- **Scripts and Claude Code** send a personal API token in the `Authorization: Bearer` header.

Every route under `/api` depends on `current_principal` in [`app/auth.py`](../backend/app/auth.py), except
the sign-in steps, which work with the pending cookie instead. A test lists the routes and fails when one
of them lacks the check, so a new route is closed until it is checked. It walks the routes with FastAPI's
`iter_route_contexts` (an included router is one node in `app.routes`), fails if it checked fewer routes than
the OpenAPI schema lists, and a second test proves it reports a route without a login (TT-032). `GET /health` is the only open route. It runs
`SELECT 1` against the database.

### Sign-in

Signing in has two steps, with a short pending state in between:

1. **Password.** `POST /api/auth/sign-in` checks the username and the Argon2id hash. A correct password
   creates a row in `pending_logins` (valid for five minutes, used once) and sets the `tt_pending_<tag>` cookie,
   which is sent only to `/api/auth`. If the account has no confirmed authenticator, the next step is
   enrolment: the server returns a QR code as SVG, the person confirms a code, and the server returns ten
   recovery codes, shown once.
2. **Code.** `POST /api/auth/totp` takes a six-digit TOTP code (RFC 6238, one step of drift allowed) or
   one recovery code. A TOTP code works once: the last accepted step is stored, and a repeat is refused.
   A recovery code works once.

Five failed steps lock the account for 15 minutes. An unknown username gets the same answer as a wrong
password, and a locked account gets the same answer too, so the responses do not reveal which accounts
exist. Disabled accounts cannot sign in. Disabling ends every session and pending sign-in and revokes
the personal tokens; removing a disabled account (`POST /api/users/{id}/remove`) also deletes its project
and board memberships, in the same transaction, and records one `user.removed` security event.

```dot
digraph sign_in_flow {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];

  form  [label="Sign-in page\nusername + password"];
  pw    [label="POST /api/auth/sign-in\npassword step"];
  pend  [label="pending_logins row, 5 min\ntt_pending cookie"];
  enrol [label="no confirmed authenticator:\nQR code, confirm code,\n10 recovery codes"];
  code  [label="POST /api/auth/totp\nTOTP or recovery code"];
  sess  [label="sessions row, 12 h\ntt_session cookie", color="#16A34A" fillcolor="#DCFCE7"];
  me    [label="GET /api/auth/me\nCSRF value for the page"];
  write [label="cookie writes send\nX-CSRF-Token", color="#DC2626" fillcolor="#FEE2E2"];

  form -> pw    [label="submit"];
  pw -> pend    [label="password ok"];
  pend -> enrol [label="no confirmed TOTP"];
  pend -> code  [label="confirmed TOTP"];
  enrol -> sess [label="valid code"];
  code -> sess  [label="valid, unused code"];
  sess -> me;
  me -> write;
}
```

### Sessions and CSRF

A session is a row in `sessions`, valid for 12 hours. The browser holds the random value in the `tt_session_<tag>`
cookie. `<tag>` is 8 hex characters of an HMAC-SHA256 of `TRACKER_SECRET_KEY` (`stack_tag` in
`app/auth.py`, TT-048): browsers keep cookies per host, not per port, so every stack on `localhost`
would otherwise share one cookie, and signing in to one would end the session of the others. The cookie is `HttpOnly`, `SameSite=Lax` and `Path=/`, and it is `Secure` only when the request
came over HTTPS. The database stores only a SHA-256 hash of the value.

Sign-out deletes the session. So do disabling an account, resetting its authenticator and the session's
expiry. A password change or an admin's password reset ends the user's other sessions.

Every session has a CSRF value. `GET /api/auth/me` returns it to the page, and the page sends it as the
`X-CSRF-Token` header on each write it makes with the cookie. The server compares the two values in
constant time. A bearer token needs no CSRF value, because a browser does not add that header by itself.

### Personal API tokens

A signed-in person creates a token on the **Security** page (`/settings/security`). The value starts with
`tt_`, carries 32 random bytes, and is shown once. The database stores its SHA-256 hash. Lists show the
first eight characters, the name, the dates and when it was last used. A token has no scopes: it has the
rights of its owner. Creating or revoking a token needs a session, so a token cannot make another token.
A revoked token stops working at once.

### MCP

The `BearerAuth` wrapper in `app/mcp_server.py` resolves the bearer token into a principal and stores it
in a context variable. Each MCP tool then runs with that principal, so Claude acts as the token's owner and
is limited by that person's roles. Requests without a valid token get HTTP 401.

### Secrets

- `TRACKER_SECRET_KEY` is 32 random bytes, base64-encoded, in `.env`. It keys AES-GCM encryption of the
  TOTP secrets in the database. The API refuses to start without a real key, so the placeholder in
  `.env.example` does not run.
- Passwords are hashed with Argon2id. Recovery codes and tokens are random values stored as SHA-256 hashes.
- `TRACKER_ADMIN_*` set the first admin. They are read only while no application admin exists.
- The structured log never includes request bodies for `/api/auth/*`. Security events are written to the
  activity log with ids and action names only, never with a password, code or token.

CORS is limited to `CORS_ORIGINS` (default `http://localhost:5173`; it follows `WEB_PORT` when `make up` creates `.env`).

### Roles

The application role and the project roles are described in [data-model.md](data-model.md#roles). Each
service checks them in `services/permissions.py`, and the API and MCP share that check. A personal project
(TT-041) is the one exception to "application auditors read every project": `project_role`,
`visible_clause` and `can_see` give it to its owner only
([ADR-0012](adr/0012-personal-projects-are-visible-only-to-their-owner.md)).

## The MCP mount

The MCP server is built with the `mcp` SDK (`MCPServer` in `app/mcp_server.py`). `build_app()` returns its
streamable HTTP app at `/mcp`, in stateless mode, wrapped by `BearerAuth`.

In `app/main.py` the MCP app is mounted at `/` after the API router, so `/api` and `/health` match first
and `/mcp` falls through to MCP. The FastAPI lifespan starts the MCP session manager, because the lifespan
of a mounted sub-app does not run on its own.

Claude Code reaches it at `${TRACKER_API_URL:-http://localhost:8000}/mcp` with a personal token in `TRACKER_API_TOKEN`. The
repository's [`.mcp.json`](../.mcp.json) sends that token. Tool and resource definitions, and the role each
one needs, are listed in [mcp-tools.md](mcp-tools.md).

## Analytics

Analytics is a read path. `app/services/analytics.py` computes every KPI on the server from `activity_log`,
`tasks`, `columns`, `boards`, `ideas` and `task_links`. It stores nothing: no table, no column, no activity
row and no SSE event. The REST routes in `app/api/analytics.py` and the `get_kpis` MCP tool both call that
service, so the page and Claude get the same numbers. The service checks that the caller is a project admin.
On the frontend, `features/analytics` only lays out what the API returns. Every chart goes through one wrapper,
`Chart.tsx`, which draws with Apache ECharts. Only `features/analytics/echarts.ts` imports ECharts, and only the
tree-shaken modules it lists. ECharts loads with the Analytics page, and the wrapper turns animation off when
reduced motion is requested. The decision is in [ADR-0006](adr/0006-use-apache-echarts-for-charts.md).

Scheduled reports are the one part of Analytics that stores something. A loop inside the api process
(`app/services/scheduler.py`, started and cancelled by the lifespan in `main.py`) ticks every minute. Each
tick claims due rows of `report_schedules` with `SELECT … FOR UPDATE SKIP LOCKED`, moves their next due time
on, commits, and then makes the run through `app/services/reports.py` as the schedule's creator: the same
`analytics.kpis` and CSV builder as the page, stored in `report_runs` (JSONB snapshot and CSV text). Several api
processes are safe: a claimed row is skipped by the others, and `report_runs` is unique per schedule and due
time. Webhooks go out with `httpx` (5 s, no redirects) only to https URLs on public addresses. The decision is
in [ADR-0008](adr/0008-run-scheduled-reports-inside-the-api.md).

```dot
digraph report_runner {
  graph [fontname="Helvetica,Arial,sans-serif" fontsize=12 bgcolor="transparent" pad=0.3 nodesep=0.5 ranksep=0.6 rankdir=LR];
  node  [fontname="Helvetica,Arial,sans-serif" fontsize=11 shape=box style="rounded,filled" fillcolor="#F5F7FA" color="#94A3B8" fontcolor="#1F2937" penwidth=1.2 margin="0.2,0.1"];
  edge  [fontname="Helvetica,Arial,sans-serif" fontsize=10 color="#64748B" fontcolor="#475569" arrowsize=0.7 penwidth=1.1];
  loop [label="scheduler loop\n(api lifespan)"];
  svc [label="services/reports.py"];
  kpi [label="analytics.kpis\nexport.build_csv"];
  db [label="report_schedules\nreport_runs", shape=cylinder];
  hook [label="webhook\n(https, public)", style="rounded,dashed" fillcolor="#FFFFFF"];
  loop -> db [label="claim (SKIP LOCKED)"];
  loop -> svc [label="make_run"];
  svc -> kpi;
  svc -> db [label="snapshot + CSV"];
  svc -> hook [label="summary + link"];
}
```

## Roadmap

The roadmap is a read path, like analytics. `app/services/roadmap.py` builds the plan for both the REST route
and the `get_roadmap` MCP tool, with a fixed number of queries. Milestones are written by
`app/services/milestones.py`, which checks project admin on every call. The page in `features/roadmap` draws
the timeline with Apache ECharts as one custom series, so the bars, the today line, the dependency arrows and
the milestone marks share one canvas. That series is registered in `features/analytics/echarts.ts`, the only
file that imports ECharts, and the page loads only when its tab opens. Dragging is handled on the chart
itself. The labels, the panels and the keyboard controls are ordinary DOM.

## Canvas

The canvas (one per project, with notes and groups) is a service like the others. `app/services/canvas.py`
checks the role on every call, writes the rows, records history with the entity types `note` and `note_group`,
and publishes `note.created|updated|deleted` and `note_group.created|updated|deleted` with the project id.
Comments on a note use `app/services/comments.py` and publish `comment.*` with a `note_id`. A group move
changes the group and its member notes in one transaction, and publishes one `note_group.updated`.

Two writes to the same field follow last-move-wins: each patch is stored as it arrives, with no version check,
so the later one stays. The page reloads the canvas on every canvas event, and once more after a dropped
connection. Pan and zoom are client state and are never sent to the server. A note that someone else moves
glides to its new place with a CSS transition, which reduced motion turns off.

## Running the API

The API command in `docker-compose.yml` runs `alembic upgrade head`, then uvicorn with `--reload` and
`--timeout-graceful-shutdown 2`. The graceful timeout matters: an open SSE tab would otherwise keep a
reload waiting forever.

Tests run against a real Postgres, the compose `db` service, through `make test`.

See also [data-model.md](data-model.md) for the entities that the services work on.
