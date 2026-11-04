"""TT-030 slice 2: projects, boards, columns, fields, saved views and tags through MCP."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_fixtures import alpha, member  # noqa: F401
from tests.mcp_helpers import acting_as, call, payload

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")


async def test_list_projects_with_archived(client, alpha, member):  # noqa: F811
    """TEST-TT-030-13 verifies REQ-TT-030-13."""
    await call("create_project", name="Beta", first_admin=client.username)
    await call("update_project", project="beta", archived=True)
    assert [p["slug"] for p in payload(await call("list_projects"))] == ["alpha"]
    assert {p["slug"] for p in payload(await call("list_projects", archived=True))} == {
        "alpha",
        "beta",
    }
    with acting_as(await member("editor")):
        assert [p["slug"] for p in payload(await call("list_projects", archived=True))] == ["alpha"]


async def test_update_project_key_icon_archived_people_metrics(alpha, member):  # noqa: F811
    """TEST-TT-030-14 verifies REQ-TT-030-14."""
    made = payload(await call("create_task", project="alpha", title="x"))
    await call("update_project", project="alpha", priority_colors={"urgent": "#ff0000"})
    changed = payload(
        await call("update_project", project="alpha", key="AQ", icon="rocket", people_metrics=False)
    )
    assert (changed["key"], changed["icon"]) == ("AQ", "rocket")
    assert changed["settings"]["people_metrics"] is False
    assert changed["settings"]["priority_colors"] == {"urgent": "#ff0000"}
    assert payload(await call("get_task", task_id=made["id"]))["key"].startswith("AQ-")
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("update_project", project="alpha", archived=True)


async def test_get_project_activity(alpha, member):  # noqa: F811
    """TEST-TT-030-15 verifies REQ-TT-030-15."""
    await call("create_task", project="alpha", title="logged")
    found = payload(await call("get_project_activity", project="alpha", limit=10))
    assert any(row["entity_type"] == "task" and row["action"] == "created" for row in found)
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("get_project_activity", project="alpha")


async def test_list_boards_of_every_visible_project(client, alpha, member):  # noqa: F811
    """TEST-TT-030-16 verifies REQ-TT-030-16."""
    await call("create_project", name="Beta", first_admin=client.username)
    everything = payload(await call("list_boards"))
    assert {b["project_id"] for b in everything} == {
        p["id"] for p in payload(await call("list_projects"))
    }
    with acting_as(await member("editor")):
        assert {b["project_id"] for b in payload(await call("list_boards"))} == {alpha["id"]}


async def test_update_board(alpha, member):  # noqa: F811
    """TEST-TT-030-17 verifies REQ-TT-030-17."""
    changed = payload(await call("update_board", project="alpha", board="board", name="Main"))
    assert changed["name"] == "Main"
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("update_board", project="alpha", board=str(changed["id"]), color="#00aa00")


async def test_reorder_boards(alpha, member):  # noqa: F811
    """TEST-TT-030-18 verifies REQ-TT-030-18."""
    await call("create_board", project="alpha", name="Bugs")
    done = payload(await call("reorder_boards", project="alpha", boards=["bugs", "board"]))
    assert [b["slug"] for b in done] == ["bugs", "board"]
    assert [b["slug"] for b in payload(await call("list_boards", project="alpha"))] == [
        "bugs",
        "board",
    ]
    with pytest.raises(ToolError, match="every board"):
        await call("reorder_boards", project="alpha", boards=["bugs"])
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("reorder_boards", project="alpha", boards=["board", "bugs"])


async def test_reorder_columns(alpha, member):  # noqa: F811
    """TEST-TT-030-19 verifies REQ-TT-030-19."""
    names = [c["name"] for c in payload(await call("get_board", project="alpha"))["columns"]]
    wanted = list(reversed(names))
    await call("reorder_columns", project="alpha", columns=wanted)
    board = payload(await call("get_board", project="alpha"))
    assert [c["name"] for c in board["columns"]] == wanted
    with pytest.raises(ToolError, match="every column"):
        await call("reorder_columns", project="alpha", columns=wanted[:1])
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("reorder_columns", project="alpha", columns=names)


async def test_list_fields(alpha, member):  # noqa: F811
    """TEST-TT-030-20 verifies REQ-TT-030-20."""
    await call("define_field", project="alpha", label="Skill", type="text")
    assert [f["key"] for f in payload(await call("list_fields", project="alpha"))] == ["skill"]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("list_fields", project="alpha")


async def test_update_field(alpha, member):  # noqa: F811
    """TEST-TT-030-21 verifies REQ-TT-030-21."""
    await call("define_field", project="alpha", label="Size", type="select", options=["S", "M"])
    changed = payload(
        await call("update_field", project="alpha", field="size", options=["S", "M", "L"])
    )
    assert [o["value"] for o in changed["options"]] == ["S", "M", "L"]
    assert changed["label"] == "Size"
    with pytest.raises(ToolError, match="not found"):
        await call("update_field", project="alpha", field="nope", label="x")
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("update_field", project="alpha", field="size", label="Shirt size")


async def test_list_views(alpha, member):  # noqa: F811
    """TEST-TT-030-22 verifies REQ-TT-030-22."""
    await call("create_view", project="alpha", name="Mine", filters={"q": "x"})
    assert [v["name"] for v in payload(await call("list_views", project="alpha"))] == ["Mine"]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("list_views", project="alpha")


async def test_create_view(alpha, member):  # noqa: F811
    """TEST-TT-030-23 verifies REQ-TT-030-23."""
    made = payload(
        await call("create_view", project="alpha", name="Urgent", filters={"priority": ["urgent"]})
    )
    assert made["filters"] == {"priority": ["urgent"]}
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("create_view", project="alpha", name="No")


async def test_update_view(alpha, member):  # noqa: F811
    """TEST-TT-030-24 verifies REQ-TT-030-24."""
    made = payload(await call("create_view", project="alpha", name="A", filters={"q": "x"}))
    changed = payload(await call("update_view", view_id=made["id"], name="B"))
    assert (changed["name"], changed["filters"]) == ("B", {"q": "x"})
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("update_view", view_id=made["id"], name="C")


async def test_delete_view(alpha, member):  # noqa: F811
    """TEST-TT-030-25 verifies REQ-TT-030-25."""
    made = payload(await call("create_view", project="alpha", name="A"))
    await call("create_task", project="alpha", title="stays")
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_view", view_id=made["id"])
    assert payload(await call("delete_view", view_id=made["id"]))["deleted"] == made["id"]
    assert payload(await call("list_views", project="alpha")) == []
    assert len(payload(await call("search_tasks", project="alpha"))) == 1


async def test_list_tags(alpha, member):  # noqa: F811
    """TEST-TT-030-26 verifies REQ-TT-030-26."""
    await call("create_task", project="alpha", title="x", tags=["api"])
    found = payload(await call("list_tags", project="alpha"))
    assert [(t["name"], t["count"]) for t in found] == [("api", 1)]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("list_tags", project="alpha")


async def test_clear_tag_color(alpha, member):  # noqa: F811
    """TEST-TT-030-27 verifies REQ-TT-030-27."""
    made = payload(await call("create_task", project="alpha", title="x", tags=["api"]))
    await call("set_tag_color", project="alpha", tag="api", color="#112233")
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("clear_tag_color", project="alpha", tag="api")
    await call("clear_tag_color", project="alpha", tag="api")
    assert payload(await call("list_tags", project="alpha"))[0]["color"] is None
    assert payload(await call("get_task", task_id=made["id"]))["tags"] == ["api"]
