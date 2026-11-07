"""TT-041: each person's personal project, visible to its owner only (ADR-0012)."""

import asyncio
from datetime import timedelta

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import select

from app.models import Project, ProjectMembership, ReportRun
from app.services import events, permissions, users
from app.services.principal import Principal
from tests.mcp_helpers import acting_as, call, payload


@pytest.fixture
async def people(client, make_user, as_user):
    """The owner of a personal project with some content in it, and three outsiders: the
    application admin (`client`), an application auditor and an editor of a normal project."""
    owner = await make_user("ana.owner", "user")
    auditor = await make_user("app.auditor", "auditor")
    editor = await make_user("ed.itor", "user")
    p = {
        "owner_user": owner,
        "auditor_user": auditor,
        "editor_user": editor,
        "admin_user": client.user,
        "owner": await as_user(owner),
        "auditor": await as_user(auditor),
        "editor": await as_user(editor),
        "admin": client,
    }
    shared = (
        await client.post("/api/projects", json={"name": "Shared", "first_admin_username": None})
    ).json()
    for name in ("ana.owner", "ed.itor"):
        r = await client.post(
            f"/api/projects/{shared['id']}/members", json={"username": name, "role": "editor"}
        )
        assert r.status_code == 201, r.text
    p["shared"] = shared

    me = await p["owner"].get("/api/me/personal")
    assert me.status_code == 200, me.text
    project = me.json()
    pid = project["id"]
    task = await p["owner"].post(
        "/api/tasks", json={"project_id": pid, "title": "renew the certificate"}
    )
    assert task.status_code == 201, task.text
    idea = await p["owner"].post("/api/ideas", json={"project_id": pid, "title": "private idea"})
    assert idea.status_code == 201, idea.text
    note = await p["owner"].post(f"/api/projects/{pid}/notes", json={"text": "private note"})
    assert note.status_code == 201, note.text
    milestone = await p["owner"].post(
        f"/api/projects/{pid}/milestones", json={"name": "1:1", "target_date": "2026-12-01"}
    )
    assert milestone.status_code == 201, milestone.text
    comment = await p["owner"].post(
        f"/api/tasks/{task.json()['id']}/comments", json={"body": "secret"}
    )
    assert comment.status_code == 201, comment.text
    schedule = await p["owner"].post(
        f"/api/projects/{pid}/reports/schedules",
        json={
            "name": "Mine",
            "frequency": "weekly",
            "weekday": 1,
            "hour": 9,
            "timezone": "UTC",
            "tab": "overview",
            "filters": {"period": 30},
        },
    )
    assert schedule.status_code == 201, schedule.text
    session = await p["owner"].post(
        "/api/sessions", json={"external_session_id": "own-session", "project_id": pid}
    )
    assert session.status_code == 201, session.text
    board = (await p["owner"].get(f"/api/projects/{pid}/boards")).json()[0]
    p.update(
        project=project,
        task=task.json(),
        idea=idea.json(),
        note=note.json(),
        milestone=milestone.json(),
        comment=comment.json(),
        schedule=schedule.json(),
        board=board,
    )
    return p


OUTSIDERS = ("admin", "auditor", "editor")


async def test_each_person_gets_one_personal_project(people, make_user, as_user, client):
    """TEST-TT-041-08 verifies REQ-TT-041-08: made once on first use, owned, named after the
    username; `personal` names the caller's own; the word is reserved for normal projects."""
    owner = people["owner"]
    project = people["project"]
    assert project["name"] == "Personal"
    assert project["slug"] == "personal-ana-owner"
    assert project["key"] == "ANAOWNER"
    assert project["personal"] is True
    assert project["my_role"] == "admin"
    again = (await owner.get("/api/me/personal")).json()
    assert again["id"] == project["id"]
    assert (await owner.get("/api/projects/personal")).json()["id"] == project["id"]
    boards = (await owner.get(f"/api/projects/{project['id']}/boards")).json()
    assert len(boards) == 1
    view = (await owner.get(f"/api/projects/personal/boards/{boards[0]['slug']}")).json()
    assert [c["name"] for c in view["columns"]] == [
        "Backlog",
        "Todo",
        "In Progress",
        "Review",
        "Done",
    ]

    # Somebody else gets their own, with a key that does not clash.
    taken = await client.post("/api/projects", json={"name": "Bob", "key": "BOBX"})
    assert taken.status_code == 201
    bob = await as_user(await make_user("bob.x", "user"))
    theirs = (await bob.get("/api/me/personal")).json()
    assert theirs["id"] != project["id"]
    assert theirs["key"] == "BOBX2"
    assert (await bob.get("/api/projects/personal")).json()["id"] == theirs["id"]

    # Normal projects cannot take the reserved address.
    reserved = await client.post("/api/projects", json={"name": "Personal"})
    assert reserved.status_code == 422
    assert "reserved" in reserved.json()["detail"]

    # MCP: `personal` is the caller's own personal project.
    with acting_as(people["owner_user"]):
        board = payload(await call("get_board", project="personal"))
    assert board["project"]["id"] == project["id"]


async def test_the_owner_runs_their_personal_project(people, frozen_clock, db):
    """TEST-TT-041-08 verifies REQ-TT-041-08: the owner is its project admin everywhere, and a
    scheduled report runs as the owner instead of pausing."""
    from datetime import datetime

    from app.services import scheduler

    owner, pid = people["owner"], people["project"]["id"]
    column = await owner.post(
        f"/api/boards/{people['board']['id']}/columns", json={"name": "Waiting"}
    )
    assert column.status_code == 201, column.text
    field = await owner.post(
        f"/api/projects/{pid}/fields", json={"key": "effort", "label": "Effort", "type": "number"}
    )
    assert field.status_code == 201, field.text
    assert (await owner.get(f"/api/projects/{pid}/analytics")).status_code == 200
    assert (await owner.get(f"/api/projects/{pid}/roadmap")).status_code == 200
    assert (await owner.get(f"/api/projects/{pid}/canvas")).status_code == 200

    due = datetime.fromisoformat(people["schedule"]["next_due_at"])
    frozen_clock.value = due + timedelta(seconds=30)
    assert await scheduler.tick() == 1
    run = await db.scalar(select(ReportRun))
    assert run.status == "ok", run.reason


def _paths(p) -> list[str]:
    pid, slug = p["project"]["id"], p["project"]["slug"]
    task, board = p["task"]["id"], p["board"]
    return [
        f"/api/projects/{pid}",
        f"/api/projects/{slug}",
        f"/api/projects/{pid}/boards",
        f"/api/projects/{slug}/boards/{board['slug']}",
        f"/api/boards/{board['id']}/views",
        f"/api/projects/{pid}/fields",
        f"/api/projects/{pid}/tags",
        f"/api/projects/{pid}/task-refs",
        f"/api/projects/{pid}/activity",
        f"/api/projects/{pid}/canvas",
        f"/api/projects/{pid}/roadmap",
        f"/api/projects/{pid}/milestones",
        f"/api/projects/{pid}/analytics",
        f"/api/projects/{pid}/analytics/flow",
        f"/api/projects/{pid}/analytics/blockers",
        f"/api/projects/{pid}/analytics/people",
        f"/api/projects/{pid}/analytics/forecast",
        f"/api/projects/{pid}/analytics/export.csv?kind=lead_time",
        f"/api/projects/{pid}/reports/schedules",
        f"/api/projects/{pid}/reports/runs",
        f"/api/projects/{pid}/members",
        f"/api/projects/{pid}/member-candidates",
        f"/api/tasks/{task}",
        f"/api/tasks/{task}/comments",
        f"/api/tasks/{task}/links",
        f"/api/tasks/{task}/activity",
        f"/api/tasks/{task}/subtasks",
        f"/api/tasks/{task}/sessions",
        f"/api/ideas/{p['idea']['id']}",
        f"/api/notes/{p['note']['id']}/comments",
        "/api/sessions/own-session",
        f"/api/tasks?project={pid}",
        f"/api/ideas?project={pid}",
    ]


@pytest.mark.parametrize("who", OUTSIDERS)
async def test_nobody_else_sees_a_personal_project_over_rest(people, who):
    """TEST-TT-041-09 verifies REQ-TT-041-09: an application admin, an application auditor and
    an editor elsewhere get 404 on every route and never see it in a list."""
    c, pid = people[who], people["project"]["id"]
    for path in _paths(people):
        r = await c.get(path)
        assert r.status_code == 404, (who, path, r.status_code, r.text[:200])

    writes = [
        ("post", "/api/tasks", {"project_id": pid, "title": "sneak"}),
        ("patch", f"/api/tasks/{people['task']['id']}", {"title": "sneak"}),
        ("post", f"/api/tasks/{people['task']['id']}/comments", {"body": "sneak"}),
        ("patch", f"/api/projects/{pid}", {"name": "sneak"}),
        ("post", f"/api/projects/{pid}/notes", {"text": "sneak"}),
        ("patch", f"/api/notes/{people['note']['id']}", {"text": "sneak"}),
        ("patch", f"/api/milestones/{people['milestone']['id']}", {"name": "sneak"}),
        ("patch", f"/api/ideas/{people['idea']['id']}", {"title": "sneak"}),
        ("post", f"/api/projects/{pid}/members", {"username": "ed.itor", "role": "admin"}),
        ("delete", f"/api/comments/{people['comment']['id']}", None),
        ("delete", f"/api/projects/{pid}", None),
    ]
    for method, path, body in writes:
        kwargs = {"json": body} if body is not None else {}
        r = await getattr(c, method)(path, **kwargs)
        assert r.status_code == 404, (who, method, path, r.status_code, r.text[:200])

    title = people["task"]["title"]
    lists = {
        "/api/projects": "id",
        "/api/projects?archived=true": "id",
        "/api/boards": "project_id",
        "/api/ideas": "project_id",
        "/api/sessions": "project_id",
        f"/api/tasks?q={title}": "project_id",
        f"/api/tasks?q={people['task']['key']}": "project_id",
    }
    for path, field in lists.items():
        found = (await c.get(path)).json()
        assert pid not in [row[field] for row in found], (who, path)
    if who == "admin":
        access = (await c.get("/api/projects/access")).json()
        assert pid not in [row["id"] for row in access]
        everyone = (await c.get("/api/users")).json()
        ana = next(u for u in everyone if u["username"] == "ana.owner")
        assert pid not in [x["project_id"] for x in ana["projects"]]


@pytest.mark.parametrize("who", OUTSIDERS)
async def test_nobody_else_sees_a_personal_project_over_mcp(people, who):
    """TEST-TT-041-09 verifies REQ-TT-041-09: the same over MCP, and `personal` never reaches
    someone else's."""
    p = people
    pid, slug, key = p["project"]["id"], p["project"]["slug"], p["task"]["key"]
    with acting_as(p[f"{who}_user"]):
        for tool, args in (
            ("get_board", {"project": slug}),
            ("get_board", {"project": str(pid)}),
            ("get_task", {"task_id": key}),
            ("get_task", {"task_id": p["task"]["id"]}),
            ("update_task", {"task_id": key, "title": "sneak"}),
            ("add_comment", {"task_id": key, "text": "sneak"}),
            ("create_task", {"project": slug, "title": "sneak"}),
            ("list_boards", {"project": slug}),
            ("get_canvas", {"project": slug}),
            ("get_roadmap", {"project": slug}),
            ("get_kpis", {"project": slug}),
            ("export_analytics_csv", {"project": slug, "kind": "lead_time"}),
            ("list_report_schedules", {"project": slug}),
            ("get_project_activity", {"project": slug}),
            ("get_idea", {"idea_id": p["idea"]["id"]}),
            ("get_session", {"session": "own-session"}),
        ):
            with pytest.raises(ToolError, match="not found|no task"):
                await call(tool, **args)
        listed = payload(await call("list_projects", archived=True))
        assert pid not in [x["id"] for x in listed]
        found = payload(await call("search_tasks", query=p["task"]["title"]))
        assert pid not in [t["project_id"] for t in found]
        ideas = payload(await call("list_ideas"))
        assert pid not in [i["project_id"] for i in ideas]
        theirs = payload(await call("get_board", project="personal"))
        assert theirs["project"]["id"] != pid


async def test_live_events_of_a_personal_project_reach_the_owner_only(people, db):
    """TEST-TT-041-10 verifies REQ-TT-041-10: `can_see` (the stream's filter) and the stream."""
    from app.api.events import _stream

    pid = people["project"]["id"]

    def principal(user):
        return Principal(user.id, user.username, user.app_role, "ui")

    assert await permissions.can_see(db, principal(people["owner_user"]), pid)
    for who in OUTSIDERS:
        assert not await permissions.can_see(db, principal(people[f"{who}_user"]), pid), who

    async def first_event(user) -> str:
        stream = _stream(principal(user))
        assert await anext(stream) == ": connected\n\n"
        pending = asyncio.create_task(anext(stream))
        for _ in range(5):
            await asyncio.sleep(0)  # let the stream subscribe
        events.publish("task.updated", {"id": people["task"]["id"]}, pid)
        events.publish("project.deleted", {"id": 0})
        got = await asyncio.wait_for(pending, 5)
        await stream.aclose()
        return got

    assert (await first_event(people["owner_user"])).startswith("event: task.updated")
    for who in OUTSIDERS:
        assert (await first_event(people[f"{who}_user"])).startswith("event: project.deleted"), who


async def test_a_personal_project_cannot_be_shared_deleted_or_archived(people, db, client):
    """TEST-TT-041-11 verifies REQ-TT-041-11: members, board roles, delete and archive are
    refused; People is 404; admin grants skip it; a stray membership row opens nothing."""
    owner, pid = people["owner"], people["project"]["id"]
    editor_id = people["editor_user"].id
    for method, path, body in (
        ("get", f"/api/projects/{pid}/members", None),
        ("get", f"/api/projects/{pid}/member-candidates", None),
        ("post", f"/api/projects/{pid}/members", {"username": "ed.itor", "role": "reviewer"}),
        ("patch", f"/api/projects/{pid}/members/{editor_id}", {"role": "reviewer"}),
        ("delete", f"/api/projects/{pid}/members/{editor_id}", None),
        ("put", f"/api/boards/{people['board']['id']}/members/{editor_id}", {"role": "editor"}),
        ("delete", f"/api/boards/{people['board']['id']}/members/{editor_id}", None),
        ("delete", f"/api/projects/{pid}", None),
        ("patch", f"/api/projects/{pid}", {"archived": True}),
    ):
        kwargs = {"json": body} if body is not None else {}
        r = await getattr(owner, method)(path, **kwargs)
        assert r.status_code == 422, (method, path, r.status_code, r.text)
    assert (await owner.get(f"/api/projects/{pid}/analytics/people")).status_code == 404
    renamed = await owner.patch(f"/api/projects/{pid}", json={"name": "Mine", "color": "#123456"})
    assert renamed.status_code == 200, renamed.text
    with acting_as(people["owner_user"]), pytest.raises(ToolError, match="no per-person"):
        await call("get_people", project="personal")

    # The first admin's grant to every project skips personal projects.
    await users.grant_admin_everywhere(db, people["admin_user"])
    await db.commit()
    assert not await db.scalar(select(ProjectMembership).where(ProjectMembership.project_id == pid))
    # Even a membership row put there by hand gives nothing.
    db.add(ProjectMembership(project_id=pid, user_id=editor_id, role="admin"))
    await db.commit()
    assert (await people["editor"].get(f"/api/projects/{pid}")).status_code == 404
    assert pid not in [p["id"] for p in (await people["editor"].get("/api/projects")).json()]

    # Ideas and links stay inside one project.
    shared = people["shared"]["id"]
    idea = (await owner.post("/api/ideas", json={"project_id": shared, "title": "x"})).json()
    promoted = await owner.post(
        f"/api/ideas/{idea['id']}/promote", json={"board_id": people["board"]["id"]}
    )
    assert promoted.status_code == 404
    there = (await owner.post("/api/tasks", json={"project_id": shared, "title": "y"})).json()
    link = await owner.post(
        f"/api/tasks/{there['id']}/links",
        json={"other_id": people["task"]["id"], "kind": "relates_to"},
    )
    assert link.status_code in (404, 422)
    assert (await db.get(Project, pid)) is not None
