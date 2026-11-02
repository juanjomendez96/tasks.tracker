import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_helpers import call, payload
from tests.test_api import make_project
from tests.test_links import task


async def comment(client, task_id, body="A note"):
    return await client.post(f"/api/tasks/{task_id}/comments", json={"body": body})


async def test_add_and_list_comments_oldest_first(client):
    project = await make_project(client)
    t = await task(client, project["id"], "Write docs")
    first = await comment(client, t["id"], "First **note**")
    assert first.status_code == 201, first.text
    assert first.json()["author"] == "user"
    assert first.json()["body"] == "First **note**"
    await comment(client, t["id"], "Second")

    listed = (await client.get(f"/api/tasks/{t['id']}/comments")).json()
    assert [c["body"] for c in listed] == ["First **note**", "Second"]


async def test_empty_comment_is_rejected(client):
    project = await make_project(client)
    t = await task(client, project["id"], "Write docs")
    assert (await comment(client, t["id"], "   ")).status_code == 422


async def test_comment_on_unknown_task_is_404(client):
    assert (await comment(client, 99999)).status_code == 404
    assert (await client.get("/api/tasks/99999/comments")).status_code == 404


async def test_delete_a_comment(client):
    project = await make_project(client)
    t = await task(client, project["id"], "Write docs")
    made = (await comment(client, t["id"])).json()
    assert (await client.delete(f"/api/comments/{made['id']}")).status_code == 204
    assert (await client.get(f"/api/tasks/{t['id']}/comments")).json() == []
    assert (await client.delete(f"/api/comments/{made['id']}")).status_code == 404


async def test_deleting_a_task_deletes_its_comments(client):
    project = await make_project(client)
    t = await task(client, project["id"], "Write docs")
    made = (await comment(client, t["id"])).json()
    await client.delete(f"/api/tasks/{t['id']}")
    assert (await client.delete(f"/api/comments/{made['id']}")).status_code == 404


async def test_comments_show_in_the_task_history(client):
    project = await make_project(client)
    t = await task(client, project["id"], "Write docs")
    await comment(client, t["id"])
    summaries = [e["summary"] for e in (await client.get(f"/api/tasks/{t['id']}/activity")).json()]
    assert summaries[0] == "Added a comment"


async def test_claude_comments_over_mcp_by_key(client, claude_acts_as_the_admin):
    await client.post("/api/projects", json={"name": "Alpha Beta"})
    created = payload(await call("create_task", project="alpha-beta", title="Ship it"))
    added = payload(await call("add_comment", task_id=created["key"], text="Session notes"))
    assert added["author"] == "claude"

    got = payload(await call("get_task", task_id=created["key"]))
    assert [c["body"] for c in got["comments"]] == ["Session notes"]

    with pytest.raises(ToolError, match="no task"):
        await call("add_comment", task_id="ZZ-9", text="x")
