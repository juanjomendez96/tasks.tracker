"""TT-073: plan dates stay between 1900 and 2199, so one mistyped year cannot stretch the roadmap."""

from datetime import date

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import update

from app.models import Task
from tests.mcp_helpers import call
from tests.test_api import make_project
from tests.test_links import task
from tests.test_milestones import milestone

REFUSED = "Dates must be between 1900 and 2199"


async def test_task_dates_outside_1900_to_2199_are_refused(client, db):
    """TEST-TT-073-13 verifies REQ-TT-073-13 for tasks (REST): create and update, start and due."""
    project = await make_project(client)
    for dates in (
        {"due_date": "9999-01-01"},
        {"due_date": "2200-01-01"},
        {"start_date": "1899-12-31", "due_date": "2026-11-20"},
        {"due_date": "0026-11-20"},  # a two-digit year, which the browser drew as 1926
    ):
        r = await client.post(
            "/api/tasks", json={"project_id": project["id"], "title": "x", **dates}
        )
        assert r.status_code == 422, dates
        assert r.json()["detail"] == REFUSED
    edge = await task(
        client, project["id"], "Edges", start_date="1900-01-01", due_date="2199-12-31"
    )
    assert (edge["start_date"], edge["due_date"]) == ("1900-01-01", "2199-12-31")
    r = await client.patch(f"/api/tasks/{edge['id']}", json={"due_date": "2200-01-01"})
    assert (r.status_code, r.json()["detail"]) == (422, REFUSED)
    r = await client.patch(f"/api/tasks/{edge['id']}", json={"start_date": "1899-12-31"})
    assert (r.status_code, r.json()["detail"]) == (422, REFUSED)

    # a task already stored with such a date (older data) can still be edited and fixed
    await db.execute(update(Task).where(Task.id == edge["id"]).values(due_date=date(9999, 1, 1)))
    await db.commit()
    renamed = await client.patch(f"/api/tasks/{edge['id']}", json={"title": "Renamed"})
    assert renamed.status_code == 200, renamed.text
    fixed = await client.patch(f"/api/tasks/{edge['id']}", json={"due_date": "2027-01-01"})
    assert fixed.json()["due_date"] == "2027-01-01"


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_mcp_task_and_milestone_dates_outside_1900_to_2199_are_refused(client):
    """TEST-TT-073-13 verifies REQ-TT-073-13 for MCP: create_task, update_task, milestones."""
    project = await make_project(client)
    with pytest.raises(ToolError, match=REFUSED):
        await call("create_task", project=project["slug"], title="x", due_date="9999-01-01")
    made = await task(client, project["id"], "Planned", due_date="2026-12-01")
    with pytest.raises(ToolError, match=REFUSED):
        await call("update_task", task_id=made["id"], start_date="1850-01-01")
    with pytest.raises(ToolError, match=REFUSED):
        await call("create_milestone", project=project["slug"], name="v9", date="2200-01-01")
    v1 = await milestone(client, project)
    with pytest.raises(ToolError, match=REFUSED):
        await call("update_milestone", milestone_id=v1["id"], date="0026-01-01")


async def test_milestone_dates_outside_1900_to_2199_are_refused(client):
    """TEST-TT-073-13 verifies REQ-TT-073-13 for milestones (REST): create and update."""
    project = await make_project(client)
    url = f"/api/projects/{project['id']}/milestones"
    r = await client.post(url, json={"name": "far", "target_date": "9999-12-31"})
    assert (r.status_code, r.json()["detail"]) == (422, REFUSED)
    ok = await milestone(client, project, date="2199-12-31")
    r = await client.patch(f"/api/milestones/{ok['id']}", json={"target_date": "1899-01-01"})
    assert (r.status_code, r.json()["detail"]) == (422, REFUSED)


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_get_roadmap_refuses_months(client):
    """TEST-TT-073-14 verifies REQ-TT-073-14: a clear error instead of a silently ignored window."""
    project = await make_project(client)
    with pytest.raises(ToolError, match="months was removed: the roadmap returns every dated task"):
        await call("get_roadmap", project=project["slug"], months=12)
