import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_helpers import call, payload
from tests.test_api import board, make_project
from tests.test_links import task

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")


async def subtask(client, project_id, title, parent_id, **extra):
    return await task(client, project_id, title, parent_id=parent_id, **extra)


async def test_a_subtask_knows_its_parent_and_the_parent_counts_progress(client):
    project = await make_project(client)
    columns = (await board(client, project["id"]))["columns"]
    parent = await task(client, project["id"], "Release")
    first = await subtask(client, project["id"], "Write notes", parent["id"])
    await subtask(client, project["id"], "Tag it", parent["id"], column_id=columns[-1]["id"])

    assert first["parent_id"] == parent["id"]
    got = (await client.get(f"/api/tasks/{parent['id']}")).json()
    assert (got["subtask_count"], got["subtasks_done"]) == (2, 1)  # the second is in Done
    on_board = [t for c in (await board(client, project["id"]))["columns"] for t in c["tasks"]]
    assert {t["key"]: t["subtask_count"] for t in on_board if t["id"] == parent["id"]}  # annotated


async def test_list_subtasks_in_key_order(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Release")
    a = await subtask(client, project["id"], "A", parent["id"])
    b = await subtask(client, project["id"], "B", parent["id"])
    listed = (await client.get(f"/api/tasks/{parent['id']}/subtasks")).json()
    assert [s["id"] for s in listed] == [a["id"], b["id"]]
    assert {"key", "title", "column_name", "is_done"} <= set(listed[0])


async def test_a_parent_must_be_a_top_level_task_of_the_same_project(client):
    one = await make_project(client, "One")
    two = await make_project(client, "Two")
    parent = await task(client, one["id"], "Parent")
    child = await subtask(client, one["id"], "Child", parent["id"])
    elsewhere = await task(client, two["id"], "Elsewhere")

    nested = await client.post(
        "/api/tasks", json={"project_id": one["id"], "title": "x", "parent_id": child["id"]}
    )
    assert nested.status_code == 422  # one level only
    other_project = await client.post(
        "/api/tasks", json={"project_id": one["id"], "title": "x", "parent_id": elsewhere["id"]}
    )
    assert other_project.status_code == 422
    missing = await client.post(
        "/api/tasks", json={"project_id": one["id"], "title": "x", "parent_id": 99999}
    )
    assert missing.status_code == 404


async def test_move_a_task_under_a_parent_and_back(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Parent")
    other = await task(client, project["id"], "Other")

    moved = await client.patch(f"/api/tasks/{other['id']}", json={"parent_id": parent["id"]})
    assert moved.json()["parent_id"] == parent["id"]
    cleared = await client.patch(f"/api/tasks/{other['id']}", json={"parent_id": None})
    assert cleared.json()["parent_id"] is None

    own = await client.patch(f"/api/tasks/{parent['id']}", json={"parent_id": parent["id"]})
    assert own.status_code == 422


async def test_a_task_with_subtasks_cannot_become_a_subtask(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Parent")
    await subtask(client, project["id"], "Child", parent["id"])
    top = await task(client, project["id"], "Top")
    r = await client.patch(f"/api/tasks/{parent['id']}", json={"parent_id": top["id"]})
    assert r.status_code == 422


async def test_deleting_a_parent_keeps_its_subtasks(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Parent")
    child = await subtask(client, project["id"], "Child", parent["id"])
    await client.delete(f"/api/tasks/{parent['id']}")
    assert (await client.get(f"/api/tasks/{child['id']}")).json()["parent_id"] is None


async def test_claude_creates_and_reads_subtasks_by_key(client):
    await client.post("/api/projects", json={"name": "Alpha Beta"})
    parent = payload(await call("create_task", project="alpha-beta", title="Release"))
    child = payload(
        await call("create_task", project="alpha-beta", title="Notes", parent=parent["key"])
    )
    assert child["parent_id"] == parent["id"]

    got = payload(await call("get_task", task_id=parent["key"]))
    assert [s["key"] for s in got["subtasks"]] == [child["key"]]

    with pytest.raises(ToolError, match="no task"):
        await call("create_task", project="alpha-beta", title="x", parent="ZZ-9")


async def test_a_subtask_can_look_up_its_parent(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Release")
    child = await subtask(client, project["id"], "Notes", parent["id"])

    ref = (await client.get(f"/api/tasks/{child['id']}/parent")).json()
    assert (ref["id"], ref["key"], ref["title"]) == (parent["id"], parent["key"], "Release")
    assert {"board_slug", "column_name"} <= set(ref)
    assert (await client.get(f"/api/tasks/{parent['id']}/parent")).json() is None


async def test_subtask_rows_carry_the_task_information(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Release")
    await subtask(
        client,
        project["id"],
        "Notes",
        parent["id"],
        priority="high",
        tags=["docs"],
        due_date="2030-01-15",
        pull_requests=["https://github.com/acme/app/pull/3"],
    )
    row = (await client.get(f"/api/tasks/{parent['id']}/subtasks")).json()[0]
    assert row["priority"] == "high"
    assert row["tags"] == ["docs"]
    assert row["due_date"] == "2030-01-15"
    assert row["pull_requests"] == ["https://github.com/acme/app/pull/3"]
    assert (row["board_name"], row["column_name"]) == ("Board", "Backlog")
    assert row["is_done"] is False


async def test_a_subtask_names_its_parent_for_its_card(client):
    project = await make_project(client)
    parent = await task(client, project["id"], "Release")
    child = await subtask(client, project["id"], "Notes", parent["id"])

    assert (await client.get(f"/api/tasks/{child['id']}")).json()["parent_key"] == parent["key"]
    assert (await client.get(f"/api/tasks/{parent['id']}")).json()["parent_key"] is None
    cards = [t for c in (await board(client, project["id"]))["columns"] for t in c["tasks"]]
    assert {t["key"]: t["parent_key"] for t in cards} == {
        parent["key"]: None,
        child["key"]: parent["key"],
    }
