"""TT-030 slice 1: tasks, comments, ideas and milestones through MCP."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_fixtures import alpha, member  # noqa: F401
from tests.mcp_helpers import acting_as, call, payload

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")


async def task(title="work", **kwargs):
    return payload(await call("create_task", project="alpha", title=title, **kwargs))


async def test_create_task_takes_a_due_date(alpha):  # noqa: F811
    """TEST-TT-030-01 verifies REQ-TT-030-01."""
    made = await task(due_date="2026-12-01", start_date="2026-11-20")
    assert made["due_date"] == "2026-12-01"
    with pytest.raises(ToolError, match="start"):
        await task(due_date="2026-12-01", start_date="2026-12-05")


async def test_update_task_sets_and_clears_the_due_date(alpha):  # noqa: F811
    """TEST-TT-030-02 verifies REQ-TT-030-02."""
    made = await task(start_date="2026-11-20")
    key = made["key"]
    assert (
        payload(await call("update_task", task_id=key, due_date="2026-12-01"))["due_date"]
        == "2026-12-01"
    )
    assert payload(await call("update_task", task_id=key, title="renamed"))["due_date"] == (
        "2026-12-01"
    )
    assert payload(await call("update_task", task_id=key, due_date=""))["due_date"] is None
    with pytest.raises(ToolError, match="start"):
        await call("update_task", task_id=key, due_date="2026-11-01")


async def test_update_task_sets_and_clears_the_parent(alpha):  # noqa: F811
    """TEST-TT-030-03 verifies REQ-TT-030-03."""
    parent, child, grandchild = await task("parent"), await task("child"), await task("grand")
    moved = payload(await call("update_task", task_id=child["key"], parent=parent["key"]))
    assert moved["parent_id"] == parent["id"]
    assert (
        payload(await call("update_task", task_id=child["key"], title="kept"))["parent_id"]
        == parent["id"]
    )
    with pytest.raises(ToolError, match="subtasks cannot have subtasks"):
        await call("update_task", task_id=grandchild["key"], parent=child["key"])
    assert payload(await call("update_task", task_id=child["key"], parent=""))["parent_id"] is None


async def test_delete_task(alpha, member):  # noqa: F811
    """TEST-TT-030-04 verifies REQ-TT-030-04."""
    parent = await task("parent")
    child = await task("child", parent=parent["key"])
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_task", task_id=parent["key"])
    assert payload(await call("delete_task", task_id=parent["key"]))["deleted"] == parent["id"]
    with pytest.raises(ToolError, match="not found"):
        await call("get_task", task_id=parent["id"])
    assert payload(await call("get_task", task_id=child["key"]))["parent_id"] is None


async def test_get_task_history(alpha, member):  # noqa: F811
    """TEST-TT-030-05 verifies REQ-TT-030-05."""
    made = await task("first")
    await call("update_task", task_id=made["key"], title="second")
    history = payload(await call("get_task_history", task_id=made["key"]))
    assert {row["action"] for row in history} >= {"created", "updated"}
    assert all(row["actor"] == "claude" for row in history)
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("get_task_history", task_id=made["id"])


async def test_list_task_sessions(alpha, member):  # noqa: F811
    """TEST-TT-030-06 verifies REQ-TT-030-06."""
    made = await task()
    await call("start_session", external_session_id="s-30", project="alpha", title="Spike")
    await call("link_task_to_session", session="s-30", task_id=made["id"], relation="worked_on")
    found = payload(await call("list_task_sessions", task_id=made["key"]))
    assert [s["title"] for s in found] == ["Spike"]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("list_task_sessions", task_id=made["id"])


async def test_delete_comment(alpha, member):  # noqa: F811
    """TEST-TT-030-07 verifies REQ-TT-030-07."""
    made = await task()
    note = payload(await call("add_comment", task_id=made["key"], text="found it"))
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_comment", comment_id=note["id"])
    assert payload(await call("delete_comment", comment_id=note["id"]))["deleted"] == note["id"]
    assert payload(await call("get_task", task_id=made["key"]))["comments"] == []


async def test_get_idea(alpha, member):  # noqa: F811
    """TEST-TT-030-08 verifies REQ-TT-030-08."""
    idea = payload(await call("add_idea", project="alpha", title="Better search"))
    await call("promote_idea", idea_id=idea["id"])
    found = payload(await call("get_idea", idea_id=idea["id"]))
    assert found["title"] == "Better search"
    assert [t["title"] for t in found["tasks"]] == ["Better search"]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("get_idea", idea_id=idea["id"])


async def test_delete_idea(alpha, member):  # noqa: F811
    """TEST-TT-030-09 verifies REQ-TT-030-09."""
    idea = payload(await call("add_idea", project="alpha", title="Drop me"))
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_idea", idea_id=idea["id"])
    assert payload(await call("delete_idea", idea_id=idea["id"]))["deleted"] == idea["id"]
    assert payload(await call("list_ideas", project="alpha")) == []


async def test_list_milestones(alpha, member):  # noqa: F811
    """TEST-TT-030-10 verifies REQ-TT-030-10."""
    await call("create_milestone", project="alpha", name="v1", date="2026-12-01")
    assert [m["name"] for m in payload(await call("list_milestones", project="alpha"))] == ["v1"]
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("list_milestones", project="alpha")


async def test_update_milestone(alpha, member):  # noqa: F811
    """TEST-TT-030-11 verifies REQ-TT-030-11."""
    made = payload(await call("create_milestone", project="alpha", name="v1", date="2026-12-01"))
    changed = payload(await call("update_milestone", milestone_id=made["id"], date="2027-01-15"))
    assert (changed["name"], changed["target_date"]) == ("v1", "2027-01-15")
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("update_milestone", milestone_id=made["id"], name="v2")


async def test_delete_milestone_keeps_its_tasks(alpha, member):  # noqa: F811
    """TEST-TT-030-12 verifies REQ-TT-030-12."""
    made = payload(await call("create_milestone", project="alpha", name="v1", date="2026-12-01"))
    work = await task(milestone="v1")
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("delete_milestone", milestone_id=made["id"])
    assert payload(await call("delete_milestone", milestone_id=made["id"]))["deleted"] == made["id"]
    assert payload(await call("get_task", task_id=work["key"]))["milestone_id"] is None
