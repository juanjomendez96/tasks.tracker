"""Slice 1 of the roadmap (TT-010): the optional start date of a task."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_helpers import call, payload
from tests.test_api import make_project
from tests.test_links import task


async def test_start_date_is_stored_and_cleared_with_null(client):
    """TEST-TT-010-01 verifies REQ-TT-010-01: a start date is stored, and null clears it."""
    project = await make_project(client)
    plain = await task(client, project["id"], "Plain")
    assert plain["start_date"] is None
    made = await task(client, project["id"], "Planned", start_date="2026-11-10", priority="high")
    assert made["start_date"] == "2026-11-10"

    changed = (
        await client.patch(f"/api/tasks/{made['id']}", json={"start_date": "2026-11-12"})
    ).json()
    assert changed["start_date"] == "2026-11-12"
    cleared = await client.patch(f"/api/tasks/{made['id']}", json={"start_date": None})
    assert cleared.status_code == 200
    body = cleared.json()
    assert body["start_date"] is None
    assert (body["title"], body["priority"]) == ("Planned", "high")  # nothing else moved


async def test_start_after_due_is_refused_on_create_update_and_drag(client):
    """TEST-TT-010-02 verifies REQ-TT-010-02: 422 naming both dates, and nothing is stored."""
    project = await make_project(client)
    refused = await client.post(
        "/api/tasks",
        json={
            "project_id": project["id"],
            "title": "x",
            "start_date": "2026-12-10",
            "due_date": "2026-12-01",
        },
    )
    assert refused.status_code == 422
    assert "2026-12-10" in refused.json()["detail"] and "2026-12-01" in refused.json()["detail"]
    board = (await client.get(f"/api/projects/{project['id']}/boards/board")).json()
    assert sum(len(c["tasks"]) for c in board["columns"]) == 0  # no task was created

    made = await task(
        client, project["id"], "Planned", start_date="2026-12-01", due_date="2026-12-10"
    )
    url = f"/api/tasks/{made['id']}"
    early_due = await client.patch(url, json={"due_date": "2026-11-20"})
    assert early_due.status_code == 422
    late_start = await client.patch(url, json={"start_date": "2026-12-11"})
    assert late_start.status_code == 422
    # a drag is one PATCH with both dates: valid together, even if one alone would not be
    moved = await client.patch(url, json={"start_date": "2027-01-05", "due_date": "2027-01-09"})
    assert moved.status_code == 200
    assert (moved.json()["start_date"], moved.json()["due_date"]) == ("2027-01-05", "2027-01-09")
    swapped = await client.patch(url, json={"start_date": "2027-02-01", "due_date": "2027-01-09"})
    assert swapped.status_code == 422
    after = (await client.get(url)).json()
    assert (after["start_date"], after["due_date"]) == ("2027-01-05", "2027-01-09")  # unchanged
    # a start without a due date is fine (the task is simply not scheduled yet)
    alone = await task(client, project["id"], "Start only", start_date="2026-12-01")
    assert alone["due_date"] is None


@pytest.mark.usefixtures("claude_acts_as_the_admin")
async def test_mcp_tools_accept_start_date_and_raise_tool_errors(client):
    """TEST-TT-010-04 verifies REQ-TT-010-04: start_date on create_task and update_task."""
    project = await make_project(client)
    made = payload(
        await call(
            "create_task", project=project["slug"], title="Via Claude", start_date="2026-11-10"
        )
    )
    assert made["start_date"] == "2026-11-10"
    updated = payload(await call("update_task", task_id=made["key"], start_date="2026-11-11"))
    assert updated["start_date"] == "2026-11-11"
    cleared = payload(await call("update_task", task_id=made["key"], start_date=""))
    assert cleared["start_date"] is None

    await call("update_task", task_id=made["key"], start_date="2026-11-10")
    await client.patch(f"/api/tasks/{made['id']}", json={"due_date": "2026-11-20"})
    with pytest.raises(ToolError, match="2026-11-20"):
        await call("update_task", task_id=made["key"], start_date="2026-11-25")
    with pytest.raises(ToolError):
        await call("update_task", task_id=made["key"], start_date="next week")


async def test_history_says_what_the_dates_became(client):
    """TEST-TT-010-28 verifies REQ-TT-010-27: date changes read as sentences in the history."""
    project = await make_project(client)
    made = await task(client, project["id"], "Planned")
    url = f"/api/tasks/{made['id']}"
    await client.patch(url, json={"start_date": "2026-11-10"})
    await client.patch(url, json={"start_date": "2026-11-12", "due_date": "2026-11-20"})
    await client.patch(url, json={"start_date": None})
    await client.patch(url, json={"title": "Renamed", "due_date": "2026-11-20"})  # due unchanged
    summaries = [a["summary"] for a in (await client.get(f"{url}/activity")).json()]
    assert summaries == [
        "Edited title",
        "Cleared the start date",
        "Set the start date to 2026-11-12 and the due date to 2026-11-20",
        "Set the start date to 2026-11-10",
        "Created the task",
    ]
