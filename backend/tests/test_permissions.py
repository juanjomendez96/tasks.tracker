"""Slice 4: project and board roles, checked in the services (TT-007)."""

import asyncio
import inspect
import json

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.models import ProjectMembership, Task
from tests.conftest import PASSWORD


@pytest.fixture
async def team(client, make_user, as_user, db):
    """One project with a member of every role, and people who are not members.

    `client` is the application admin (no membership). `c[name]` is a signed-in client.
    """
    names = {
        "pa": "admin",
        "editor": "editor",
        "reviewer": "reviewer",
        "auditor": "auditor",
    }
    c = {}
    for name in [*names, "outsider"]:
        user = await make_user(f"the.{name}", "user")
        c[name] = await as_user(user)
        c[f"{name}_user"] = user
    c["app_auditor"] = await as_user(await make_user("app.auditor", "auditor"))
    project = (
        await client.post("/api/projects", json={"name": "Alpha", "first_admin_username": "the.pa"})
    ).json()
    for name, role in list(names.items())[1:]:
        r = await c["pa"].post(
            f"/api/projects/{project['id']}/members", json={"username": f"the.{name}", "role": role}
        )
        assert r.status_code == 201, r.text
    boards = (await c["pa"].get(f"/api/projects/{project['id']}/boards")).json()
    board = (await c["pa"].get(f"/api/projects/{project['id']}/boards/board")).json()
    c["project"], c["board"], c["board_id"] = project, board, boards[0]["id"]
    c["column"] = board["columns"][0]["id"]
    c["other_column"] = board["columns"][1]["id"]
    return c


async def a_task(team, title="work", who="editor"):
    r = await team[who].post(
        "/api/tasks", json={"project_id": team["project"]["id"], "title": title}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def test_only_admins_create_projects_and_name_the_first_admin(team, client):
    """TEST-TT-007-28 verifies REQ-TT-007-28: 403 for others; an unknown first admin is 422, and
    no first admin is allowed (TT-026, REQ-TT-026-05)."""
    refused = await team["editor"].post("/api/projects", json={"name": "Nope"})
    assert refused.status_code == 403
    assert (await team["outsider"].post("/api/projects", json={"name": "Nope"})).status_code == 403
    bare = await client.post("/api/projects", json={"name": "Gamma", "first_admin_username": ""})
    assert bare.status_code == 201  # no members (TT-026)
    ghost = await client.post(
        "/api/projects", json={"name": "Beta", "first_admin_username": "nobody"}
    )
    assert ghost.status_code == 422
    assert (await client.get("/api/projects")).json() == []  # an admin is no member of anything
    made = await client.post(
        "/api/projects", json={"name": "Beta", "first_admin_username": "the.pa"}
    )
    assert made.status_code == 201
    assert (await team["pa"].get("/api/projects/beta")).json()["my_role"] == "admin"


async def test_only_project_admins_manage_members(team, db):
    """TEST-TT-007-31 verifies REQ-TT-007-31: one row per user and project; admins only."""
    pid = team["project"]["id"]
    for who in ("editor", "reviewer", "auditor", "outsider"):
        r = await team[who].post(f"/api/projects/{pid}/members", json={"username": "the.outsider"})
        assert r.status_code in (403, 404), (who, r.status_code)
    assert (
        await team["editor"].patch(f"/api/projects/{pid}/members/1", json={"role": "admin"})
    ).status_code == 403
    listed = (await team["editor"].get(f"/api/projects/{pid}/members")).json()
    assert {m["username"] for m in listed} == {
        "the.pa",
        "the.editor",
        "the.reviewer",
        "the.auditor",
    }
    again = await team["pa"].post(f"/api/projects/{pid}/members", json={"username": "the.editor"})
    assert again.status_code == 422
    db.add(ProjectMembership(project_id=pid, user_id=team["editor_user"].id, role="admin"))
    with pytest.raises(IntegrityError):  # the database refuses a second row for the same pair
        await db.commit()
    await db.rollback()


async def test_project_admins_administer_and_editors_do_not(team):
    """TEST-TT-007-32 verifies REQ-TT-007-32: structure and settings are for project admins."""
    pid, col, other = team["project"]["id"], team["column"], team["other_column"]
    t = await a_task(team)
    await team["editor"].post(f"/api/tasks/{t['id']}/move", json={"column_id": col})
    assert (await team["editor"].delete(f"/api/columns/{col}?move_to={other}")).status_code == 403
    assert (
        await team["editor"].patch(f"/api/projects/{pid}", json={"name": "Hacked"})
    ).status_code == 403
    assert (
        await team["editor"].post(
            f"/api/projects/{pid}/fields", json={"label": "X", "type": "text"}
        )
    ).status_code == 403
    assert (
        await team["editor"].post(f"/api/projects/{pid}/boards", json={"name": "B2"})
    ).status_code == 403
    assert (
        await team["pa"].post(f"/api/projects/{pid}/fields", json={"label": "X", "type": "text"})
    ).status_code == 201
    assert (
        await team["pa"].patch(f"/api/projects/{pid}", json={"description": "d"})
    ).status_code == 200
    assert (await team["pa"].delete(f"/api/columns/{col}?move_to={other}")).status_code == 204
    assert (
        await team["pa"].post(f"/api/projects/{pid}/boards", json={"name": "B2"})
    ).status_code == 201


async def test_editors_change_content(team):
    """TEST-TT-007-33 verifies REQ-TT-007-33: tasks, ideas, subtasks, links, comments, PRs."""
    e, pid = team["editor"], team["project"]["id"]
    t1, t2 = await a_task(team, "one"), await a_task(team, "two")
    assert (await e.patch(f"/api/tasks/{t1['id']}", json={"title": "uno"})).status_code == 200
    pr = {"pull_requests": ["https://github.com/a/b/pull/1"]}
    assert (await e.patch(f"/api/tasks/{t1['id']}", json=pr)).status_code == 200
    moved = await e.post(f"/api/tasks/{t1['id']}/move", json={"column_id": team["other_column"]})
    assert moved.status_code == 200
    sub = await e.post("/api/tasks", json={"project_id": pid, "title": "s", "parent_id": t1["id"]})
    assert sub.status_code == 201
    link = await e.post(
        f"/api/tasks/{t1['id']}/links", json={"other_id": t2["id"], "kind": "blocks"}
    )
    assert link.status_code == 201
    assert (await e.post(f"/api/tasks/{t1['id']}/comments", json={"body": "hi"})).status_code == 201
    idea = await e.post("/api/ideas", json={"project_id": pid, "title": "idea"})
    assert idea.status_code == 201
    assert (await e.delete(f"/api/links/{link.json()['id']}")).status_code == 204
    assert (await e.delete(f"/api/tasks/{t2['id']}")).status_code == 204


async def test_reviewers_read_and_comment_only(team, db):
    """TEST-TT-007-34 verifies REQ-TT-007-34: comments yes, anything else no, nothing changes."""
    r, pid = team["reviewer"], team["project"]["id"]
    t = await a_task(team)
    assert (
        await r.post(f"/api/tasks/{t['id']}/comments", json={"body": "looks good"})
    ).status_code == 201
    before = await db.scalar(select(func.count()).select_from(Task))
    refused = [
        await r.post("/api/tasks", json={"project_id": pid, "title": "x"}),
        await r.patch(f"/api/tasks/{t['id']}", json={"title": "x"}),
        await r.post(f"/api/tasks/{t['id']}/move", json={"column_id": team["other_column"]}),
        await r.delete(f"/api/tasks/{t['id']}"),
    ]
    assert [x.status_code for x in refused] == [403] * 4
    assert await db.scalar(select(func.count()).select_from(Task)) == before
    assert (await r.get(f"/api/tasks/{t['id']}")).json()["title"] == "work"


async def test_auditors_only_read(team):
    """TEST-TT-007-35 verifies REQ-TT-007-35: history readable; every write, comments too, 403."""
    a = team["auditor"]
    t = await a_task(team)
    assert (await a.get(f"/api/tasks/{t['id']}/activity")).status_code == 200
    assert (await a.post(f"/api/tasks/{t['id']}/comments", json={"body": "x"})).status_code == 403
    assert (await a.patch(f"/api/tasks/{t['id']}", json={"title": "x"})).status_code == 403
    assert (await a.get(f"/api/tasks/{t['id']}")).json()["title"] == "work"


async def test_application_auditors_see_every_project(team, client, as_user, db):
    """TEST-TT-007-36 verifies REQ-TT-007-36: automatic auditor, no row; ends with the role."""
    aa = team["app_auditor"]
    later = (
        await client.post("/api/projects", json={"name": "Later", "first_admin_username": "the.pa"})
    ).json()
    assert (await aa.get(f"/api/projects/{later['id']}")).status_code == 200
    assert (await aa.get(f"/api/projects/{later['id']}")).json()["my_role"] == "auditor"
    assert {p["name"] for p in (await aa.get("/api/projects")).json()} == {"Alpha", "Later"}
    assert (
        await aa.post("/api/tasks", json={"project_id": later["id"], "title": "x"})
    ).status_code == 403
    assert (
        await db.scalar(select(func.count()).select_from(ProjectMembership))
    ) == 5  # none of them for the application auditor
    users = {u["username"]: u for u in (await client.get("/api/users")).json()}
    r = await client.patch(f"/api/users/{users['app.auditor']['id']}", json={"app_role": "user"})
    assert r.status_code == 200
    assert (await aa.get(f"/api/projects/{later['id']}")).status_code == 404


async def test_board_roles_override_on_one_board_only(team):
    """TEST-TT-007-37 verifies REQ-TT-007-37: a board role replaces the project role there."""
    pid = team["project"]["id"]
    second = (await team["pa"].post(f"/api/projects/{pid}/boards", json={"name": "Second"})).json()
    col2 = (await team["pa"].get(f"/api/projects/{pid}/boards/second")).json()["columns"][0]["id"]
    reviewer_id = team["reviewer_user"].id
    put = await team["pa"].put(
        f"/api/boards/{second['id']}/members/{reviewer_id}", json={"role": "editor"}
    )
    assert put.status_code == 204
    here = await team["reviewer"].post(
        "/api/tasks", json={"project_id": pid, "title": "x", "column_id": col2}
    )
    assert here.status_code == 201
    there = await team["reviewer"].post("/api/tasks", json={"project_id": pid, "title": "y"})
    assert there.status_code == 403
    admin_role = await team["pa"].put(
        f"/api/boards/{second['id']}/members/{reviewer_id}", json={"role": "admin"}
    )
    assert admin_role.status_code == 422
    outsider = await team["pa"].put(
        f"/api/boards/{second['id']}/members/{team['outsider_user'].id}", json={"role": "editor"}
    )
    assert outsider.status_code == 404
    members = (await team["pa"].get(f"/api/projects/{pid}/members")).json()
    assert [m["boards"] for m in members if m["username"] == "the.reviewer"] == [
        [{"board_id": second["id"], "role": "editor"}]
    ]


async def test_a_project_keeps_one_admin(team):
    """TEST-TT-007-38 verifies REQ-TT-007-38, superseded by REQ-TT-026-03: the last project admin
    may now be demoted or leave."""
    pid, pa_id = team["project"]["id"], (await team["pa"].get("/api/auth/me")).json()["id"]
    assert (
        await team["pa"].patch(f"/api/projects/{pid}/members/{pa_id}", json={"role": "editor"})
    ).status_code == 204
    assert (await team["editor"].get(f"/api/projects/{pid}")).json()["my_role"] == "editor"


async def test_invisible_projects_do_not_exist_even_for_app_admins(team, client):
    """TEST-TT-007-39 verifies REQ-TT-007-39: 404 with the same body as a missing id."""
    pid = team["project"]["id"]
    t = await a_task(team)
    for path in (
        f"/api/projects/{pid}",
        f"/api/projects/{pid}/boards",
        f"/api/projects/{pid}/boards/board",
        f"/api/tasks/{t['id']}",
        f"/api/tasks?project={pid}",
    ):
        r = await client.get(path)
        assert r.status_code == 404, path
        missing = await client.get(path.replace(str(pid), "9999").replace(str(t["id"]), "9999"))
        assert missing.json() == {
            "detail": r.json()["detail"].replace(str(pid), "9999").replace(str(t["id"]), "9999")
        }
    assert (await client.get("/api/tasks")).json() == []  # search shows nothing of it
    assert (await client.get("/api/projects")).json() == []
    assert (await team["outsider"].get(f"/api/projects/{pid}")).status_code == 404


async def test_live_events_reach_only_people_who_see_the_project(team):
    """TEST-TT-007-40 verifies REQ-TT-007-40: delivery is checked per event, at that moment."""
    from app.api.events import _stream
    from app.services import events
    from app.services.principal import Principal

    pid = team["project"]["id"]

    def principal(user):
        return Principal(user.id, user.username, user.app_role, "ui")

    member, outsider = (
        _stream(principal(team["editor_user"])),
        _stream(principal(team["outsider_user"])),
    )
    for gen in (member, outsider):
        assert await anext(gen) == ": connected\n\n"

    async def next_event(gen, wait=0.3):
        """What the stream sends next, or None when nothing arrives (the stream stays open)."""
        task = asyncio.create_task(anext(gen))
        await asyncio.sleep(0.05)  # let it subscribe
        events.publish(*published)
        done, _ = await asyncio.wait({task}, timeout=wait)
        return task.result() if done else None, task

    published = ("task.updated", {"id": 1, "project_id": pid}, pid)
    heard, _ = await next_event(member)
    assert heard and "task.updated" in heard
    nothing, pending = await next_event(outsider)
    assert nothing is None
    published = ("session.updated", {"id": 1}, None)  # not about a project: everyone hears it
    events.publish(*published)
    assert "session.updated" in await asyncio.wait_for(pending, 1)
    while "session.updated" not in await asyncio.wait_for(anext(member), 1):
        pass  # (the member's queue also holds the task event published for the outsider's turn)
    await team["pa"].delete(f"/api/projects/{pid}/members/{team['editor_user'].id}")
    published = ("task.updated", {"id": 1, "project_id": pid}, pid)
    gone, pending = await next_event(member)
    assert gone is None  # no longer a member: no more events
    pending.cancel()
    await asyncio.gather(pending, return_exceptions=True)
    await member.aclose()
    await outsider.aclose()


def _as_principal(user):
    from app.services.principal import Principal

    return Principal(user.id, user.username, user.app_role, "ui")


async def _subscribed(user):
    """A live stream for `user`, connected and waiting for its first event."""
    from app.api.events import _stream

    stream = _stream(_as_principal(user))
    assert await anext(stream) == ": connected\n\n"
    first = asyncio.create_task(anext(stream))
    await asyncio.sleep(0.05)  # let it subscribe
    return stream, first


async def _take(stream, first, n):
    """The next `n` frames of a stream, the first from its pending task."""
    got = [await asyncio.wait_for(first, 5)]
    while len(got) < n:
        got.append(await asyncio.wait_for(anext(stream), 5))
    return got


async def test_a_burst_of_live_events_checks_the_project_once(team):
    """TEST-TT-045-01 verifies REQ-TT-045-01: 50 queued events, one check of their project."""
    from sqlalchemy import event as sa_event

    from app.db import engine
    from app.services import events

    pid = team["project"]["id"]
    stream, first = await _subscribed(team["editor_user"])
    statements = []

    def count(conn, cursor, statement, *rest):
        statements.append(statement)

    sa_event.listen(engine.sync_engine, "before_cursor_execute", count)
    try:
        for i in range(50):
            events.publish("task.created", {"id": i}, pid)
        frames = await _take(stream, first, 50)
    finally:
        sa_event.remove(engine.sync_engine, "before_cursor_execute", count)
    await stream.aclose()
    assert [json.loads(f.split("data: ")[1])["id"] for f in frames] == list(range(50))
    assert len(statements) <= 3, statements


async def test_a_batch_sends_only_what_the_person_sees_at_that_moment(team, client):
    """TEST-TT-045-02 verifies REQ-TT-045-02: in order, the visible project and no-project events;
    after the membership is removed, only the no-project ones."""
    from app.services import events

    pid = team["project"]["id"]
    other = (await client.post("/api/projects", json={"name": "Beta"})).json()["id"]

    def burst(n):
        events.publish("task.created", {"id": n}, pid)
        events.publish("task.created", {"id": n + 1}, other)
        events.publish("project.deleted", {"id": n + 2})
        events.publish("task.updated", {"id": n + 3}, pid)

    def ids(frames):
        return [json.loads(f.split("data: ")[1])["id"] for f in frames]

    stream, first = await _subscribed(team["editor_user"])
    burst(0)
    assert ids(await _take(stream, first, 3)) == [0, 2, 3]
    r = await team["pa"].delete(f"/api/projects/{pid}/members/{team['editor_user'].id}")
    assert r.status_code == 204, r.text
    first = asyncio.create_task(anext(stream))
    await asyncio.sleep(0.05)
    burst(10)
    events.publish("session.updated", {"id": 14})
    assert ids(await _take(stream, first, 2)) == [12, 14]
    await stream.aclose()


def test_every_service_that_touches_project_data_takes_a_principal():
    """TEST-TT-007-41 verifies REQ-TT-007-41: the access check lives in the services."""
    from app.services import (
        boards,
        comments,
        fields,
        ideas,
        links,
        memberships,
        projects,
        search,
        sessions,
        tags,
        tasks,
        views,
    )

    # Helpers that run only after their caller has checked (or that touch no project data).
    internal = {
        "boards": {"get_board_row", "resolve_column"},
        "fields": {"list_defs", "validate_values", "merge_values", "copyable"},
        "ideas": {"annotate"},  # inventor_access of ideas the caller already read (TT-047)
        "links": {"annotate", "refs", "kind_from", "tasks_key_condition", "remove_between_rows"},
        "projects": {
            "slugify",
            "make_key",
            "default_columns",
            "seed_first_project",
            "annotate_roles",
            "personal_key",  # pure: a key from a username (TT-041)
            "refuse_personal",  # called on a project the caller has already checked
        },
        "sessions": {"status_of", "annotate"},  # status of rows the caller already read
        "tags": {"list_tags"},
        # SQL expressions only; activity_out words history rows the caller already chose (TT-064)
        "tasks": {"key_condition", "user_names", "search_vector", "activity_out"},
        "search": {"prefix_query"},  # pure: query text from what was typed (TT-046)
    }
    missing = []
    for module in (
        boards,
        comments,
        fields,
        ideas,
        links,
        memberships,
        projects,
        search,
        sessions,
        tags,
        tasks,
        views,
    ):
        name = module.__name__.rsplit(".", 1)[1]
        for fname, fn in inspect.getmembers(module, inspect.isfunction):
            if fn.__module__ != module.__name__ or fname.startswith("_"):
                continue
            if fname in internal.get(name, set()):
                continue
            if "principal" not in inspect.signature(fn).parameters:
                missing.append(f"{name}.{fname}")
    assert not missing, missing


async def test_rest_and_mcp_give_the_same_answer_for_the_same_principal(team):
    """TEST-TT-007-41 verifies REQ-TT-007-41: one rule for both doors."""
    from mcp.server.mcpserver.exceptions import ToolError

    from app.mcp_server import current_principal
    from app.services.principal import Principal
    from tests.mcp_helpers import call

    pid = team["project"]["id"]
    for who, allowed in (("reviewer", False), ("editor", True)):
        user = team[f"{who}_user"]
        rest = await team[who].post("/api/tasks", json={"project_id": pid, "title": "same"})
        token = current_principal.set(Principal(user.id, user.username, "user", "claude"))
        try:
            if allowed:
                await call("create_task", project="alpha", title="same")
            else:
                with pytest.raises(ToolError) as refused:
                    await call("create_task", project="alpha", title="same")
                assert rest.json()["detail"] in str(refused.value)
        finally:
            current_principal.reset(token)
        assert (rest.status_code == 201) is allowed
    assert PASSWORD


def open_api_routes(app, public) -> tuple[set[tuple[str, str]], list[tuple[str, str]]]:
    """Every /api (method, path) the app serves, and those off `public` with no login.

    FastAPI keeps an included router as one node in `app.routes` (TT-032), so walk the routes the
    way its OpenAPI does: `iter_route_contexts` gives each route's path and its effective dependant,
    with the dependencies of the routers it is included in.
    """
    from fastapi.routing import APIRoute, iter_route_contexts

    from app.auth import current_principal, session_principal

    def depends_on_login(dependant) -> bool:
        return dependant.call in (current_principal, session_principal) or any(
            depends_on_login(d) for d in dependant.dependencies
        )

    checked, open_routes = set(), []
    for route in iter_route_contexts(app.routes):
        if not isinstance(route.original_route, APIRoute) or not route.path.startswith("/api"):
            continue
        for method in route.methods:
            checked.add((method, route.path))
            if (method, route.path) not in public and not depends_on_login(route.dependant):
                open_routes.append((method, route.path))
    return checked, open_routes


def test_the_login_check_reports_an_open_route():
    """TEST-TT-032-03 verifies REQ-TT-032-03: the check catches a route without a login and
    counts a dependency added by an including router as a login."""
    from fastapi import APIRouter, Depends, FastAPI

    from app.auth import current_principal

    def endpoint() -> None:
        pass

    protected = APIRouter(dependencies=[Depends(current_principal)])
    protected.get("/closed")(endpoint)
    api = APIRouter(prefix="/api")
    api.get("/open")(endpoint)
    api.include_router(protected)
    app = FastAPI()
    app.include_router(api)

    checked, open_routes = open_api_routes(app, public={})
    assert checked == {("GET", "/api/open"), ("GET", "/api/closed")}
    assert open_routes == [("GET", "/api/open")]


def test_every_api_route_needs_a_login_unless_listed():
    """TEST-TT-007-48 verifies REQ-TT-007-48: default deny, with each exception explained.
    TEST-TT-032-01 verifies REQ-TT-032-01, TEST-TT-032-02 REQ-TT-032-02 (it can never check
    nothing) and TEST-TT-032-04 REQ-TT-032-04 (no stale exception)."""
    from app.main import app

    public = {
        ("POST", "/api/auth/sign-in"): "step 1 of signing in: nobody is signed in yet",
        ("POST", "/api/auth/enrol/start"): "step 2 for new accounts: checked by the pending cookie",
        (
            "POST",
            "/api/auth/enrol/confirm",
        ): "step 2 for new accounts: checked by the pending cookie",
        ("POST", "/api/auth/totp"): "step 2: checked by the pending cookie",
    }

    assert all(public.values()), "every exception needs its reason"
    checked, open_routes = open_api_routes(app, public)

    paths = app.openapi()["paths"]
    documented = {(m.upper(), p) for p, ops in paths.items() if p.startswith("/api") for m in ops}
    assert len(documented) >= 100, f"OpenAPI lists only {len(documented)} /api operations"
    missed = sorted(documented - checked)
    assert not missed, f"{len(missed)} /api operations were not checked: {missed}"

    stale = sorted(public.keys() - checked)
    assert not stale, f"public entries for routes that are not served: {stale}"
    assert not open_routes, open_routes
