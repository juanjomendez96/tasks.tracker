"""Slice 2 of the roadmap (TT-010): milestones of a project and the milestone of a task."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import select

from app.models import ActivityLog, Task
from tests.mcp_helpers import call, payload
from tests.test_api import make_project
from tests.test_links import task
from tests.test_permissions import team  # noqa: F401  (a project with a member of every role)


async def milestone(client, project, name="v0.1.0", date="2026-12-01", **extra):
    r = await client.post(
        f"/api/projects/{project['id']}/milestones",
        json={"name": name, "target_date": date, **extra},
    )
    assert r.status_code == 201, r.text
    return r.json()


async def test_milestones_are_created_edited_and_deleted(client):
    """TEST-TT-010-05 verifies REQ-TT-010-05: name and date required, patch changes what is sent."""
    project = await make_project(client)
    made = await milestone(client, project, description="First release")
    assert (made["name"], made["target_date"], made["description"]) == (
        "v0.1.0",
        "2026-12-01",
        "First release",
    )
    url = f"/api/projects/{project['id']}/milestones"
    assert (await client.post(url, json={"target_date": "2026-12-01"})).status_code == 422
    assert (await client.post(url, json={"name": "No date"})).status_code == 422
    assert (
        await client.post(url, json={"name": "", "target_date": "2026-12-01"})
    ).status_code == 422
    assert (
        await client.post(url, json={"name": "x" * 121, "target_date": "2026-12-01"})
    ).status_code == 422

    patched = await client.patch(
        f"/api/milestones/{made['id']}", json={"target_date": "2026-12-15"}
    )
    assert patched.status_code == 200
    body = patched.json()
    assert (body["name"], body["target_date"], body["description"]) == (
        "v0.1.0",
        "2026-12-15",
        "First release",
    )
    renamed = await client.patch(f"/api/milestones/{made['id']}", json={"name": "v0.1.1"})
    assert renamed.json()["target_date"] == "2026-12-15"
    assert [m["name"] for m in (await client.get(url)).json()] == ["v0.1.1"]
    assert (await client.delete(f"/api/milestones/{made['id']}")).status_code == 204
    assert (await client.get(url)).json() == []
    assert (await client.delete(f"/api/milestones/{made['id']}")).status_code == 404


async def test_a_milestone_must_belong_to_the_tasks_project(client):
    """TEST-TT-010-06 verifies REQ-TT-010-06: another project's milestone is a 422."""
    one, two = await make_project(client, "One"), await make_project(client, "Two")
    theirs = await milestone(client, two, "Theirs")
    mine = await milestone(client, one, "Mine")
    made = await task(client, one["id"], "Work")
    wrong = await client.patch(f"/api/tasks/{made['id']}", json={"milestone_id": theirs["id"]})
    assert wrong.status_code == 422
    refused = await client.post(
        "/api/tasks", json={"project_id": one["id"], "title": "x", "milestone_id": theirs["id"]}
    )
    assert refused.status_code == 422
    assert (await client.get(f"/api/tasks/{made['id']}")).json()["milestone"] is None
    ok = await client.patch(f"/api/tasks/{made['id']}", json={"milestone_id": mine["id"]})
    assert ok.status_code == 200 and ok.json()["milestone"]["name"] == "Mine"


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_mcp_checks_the_milestone_project_too(client):
    """TEST-TT-010-06 verifies REQ-TT-010-06 through MCP: a name from another project is a ToolError."""
    one, two = await make_project(client, "One"), await make_project(client, "Two")
    await milestone(client, two, "Only in two")
    made = await task(client, one["id"], "Work")
    with pytest.raises(ToolError, match="Only in two"):
        await call("update_task", task_id=made["key"], milestone="Only in two")


async def test_deleting_a_milestone_keeps_its_tasks(client, db):
    """TEST-TT-010-07 verifies REQ-TT-010-07: tasks stay, their milestone becomes null."""
    project = await make_project(client)
    gone = await milestone(client, project)
    ids = [
        (await task(client, project["id"], f"t{i}", milestone_id=gone["id"]))["id"]
        for i in range(3)
    ]
    assert (await client.delete(f"/api/milestones/{gone['id']}")).status_code == 204
    for i in ids:
        got = (await client.get(f"/api/tasks/{i}")).json()
        assert got["milestone"] is None and got["milestone_id"] is None
    assert len((await db.scalars(select(Task).where(Task.project_id == project["id"]))).all()) == 3


async def test_only_project_admins_set_the_milestone_and_everyone_reads_it(team):  # noqa: F811
    """TEST-TT-010-08 verifies REQ-TT-010-08: editors get 403 on milestone changes, readers see it."""
    pa, editor, reviewer = team["pa"], team["editor"], team["reviewer"]
    project = team["project"]
    v1 = await milestone(pa, project, "v1")
    v2 = await milestone(pa, project, "v2")
    made = (
        await pa.post(
            "/api/tasks",
            json={"project_id": project["id"], "title": "Plan", "milestone_id": v1["id"]},
        )
    ).json()
    url = f"/api/tasks/{made['id']}"

    assert (await editor.patch(url, json={"milestone_id": v2["id"]})).status_code == 403
    assert (await editor.patch(url, json={"milestone_id": None})).status_code == 403
    created = await editor.post(
        "/api/tasks",
        json={"project_id": project["id"], "title": "Mine", "milestone_id": v1["id"]},
    )
    assert created.status_code == 403
    # the same value is not a change; other fields are the editor's to edit
    same = await editor.patch(url, json={"milestone_id": v1["id"], "title": "Plan it"})
    assert same.status_code == 200
    for who in ("editor", "reviewer", "auditor"):
        seen = (await team[who].get(url)).json()["milestone"]
        assert seen == {"id": v1["id"], "name": "v1", "target_date": "2026-12-01"}
    assert (await pa.patch(url, json={"milestone_id": v2["id"]})).json()["milestone"][
        "name"
    ] == "v2"
    assert (await reviewer.get(url)).json()["milestone"]["name"] == "v2"


async def test_milestone_routes_are_for_project_admins_only(team):  # noqa: F811
    """TEST-TT-010-24 verifies REQ-TT-010-23 for the milestone routes: 403, 404 for strangers."""
    project = team["project"]
    made = await milestone(team["pa"], project)
    url = f"/api/projects/{project['id']}/milestones"
    for who in ("editor", "reviewer", "auditor", "app_auditor"):
        c = team[who]
        assert (await c.get(url)).status_code == 403, who
        assert (
            await c.post(url, json={"name": "x", "target_date": "2026-12-01"})
        ).status_code == 403
        assert (
            await c.patch(f"/api/milestones/{made['id']}", json={"name": "y"})
        ).status_code == 403
        assert (await c.delete(f"/api/milestones/{made['id']}")).status_code == 403
    outsider = team["outsider"]
    assert (await outsider.get(url)).status_code == 404
    assert (
        await outsider.patch(f"/api/milestones/{made['id']}", json={"name": "y"})
    ).status_code == 404
    assert (await team["pa"].get(url)).status_code == 200


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_mcp_creates_milestones_and_sets_them_by_name(client):
    """TEST-TT-010-04 verifies REQ-TT-010-04: create_milestone, and milestone by name."""
    project = await make_project(client)
    made = payload(
        await call(
            "create_milestone", project=project["slug"], name="v0.2.0", date="2026-12-24",
            description="Winter release",
        )
    )  # fmt: skip
    assert (made["name"], made["target_date"]) == ("v0.2.0", "2026-12-24")
    with pytest.raises(ToolError):
        await call("create_milestone", project=project["slug"], name="bad", date="soon")

    created = payload(
        await call("create_task", project=project["slug"], title="Ship", milestone="v0.2.0")
    )
    assert created["milestone"]["name"] == "v0.2.0"
    other = await task(client, project["id"], "Other")
    updated = payload(await call("update_task", task_id=other["key"], milestone="v0.2.0"))
    assert updated["milestone"]["id"] == made["id"]
    cleared = payload(await call("update_task", task_id=other["key"], milestone=""))
    assert cleared["milestone"] is None
    with pytest.raises(ToolError, match="no milestone called"):
        await call("update_task", task_id=other["key"], milestone="v9")
    await milestone(client, project, "v0.2.0", "2027-01-01")  # a second one with the same name
    with pytest.raises(ToolError, match="more than one"):
        await call("update_task", task_id=other["key"], milestone="v0.2.0")


async def test_milestone_changes_are_in_the_activity_log_and_task_history(client, db):
    """TEST-TT-010-28 verifies REQ-TT-010-27: milestone entity rows and history sentences."""
    project = await make_project(client)
    made = await milestone(client, project, "v1")
    await client.patch(f"/api/milestones/{made['id']}", json={"target_date": "2026-12-02"})
    work = await task(client, project["id"], "Work")
    await client.patch(f"/api/tasks/{work['id']}", json={"milestone_id": made["id"]})
    await client.patch(f"/api/tasks/{work['id']}", json={"milestone_id": None})
    await client.delete(f"/api/milestones/{made['id']}")

    rows = (
        await db.scalars(
            select(ActivityLog)
            .where(ActivityLog.entity_type == "milestone")
            .order_by(ActivityLog.id)
        )
    ).all()
    assert [(r.entity_id, r.action) for r in rows] == [
        (made["id"], a) for a in ("created", "updated", "deleted")
    ]
    assert all(r.payload["project_id"] == project["id"] for r in rows)
    summaries = [
        a["summary"] for a in (await client.get(f"/api/tasks/{work['id']}/activity")).json()
    ]
    assert summaries[:2] == ["Removed from its milestone", "Moved to milestone “v1”"]
    feed = (await client.get(f"/api/projects/{project['id']}/activity")).json()
    assert {e["entity_type"] for e in feed} >= {"milestone"}
