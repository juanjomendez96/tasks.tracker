"""TT-030 slice 5: Claude sessions, and the structure deletes allowed through MCP (D1 = c)."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from app.mcp_server import mcp
from tests.mcp_fixtures import alpha, member  # noqa: F401
from tests.mcp_helpers import acting_as, call, payload

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")


async def two_people_with_sessions(member):  # noqa: F811
    me, other = await member("editor"), await member("editor")
    with acting_as(me):
        await call("start_session", external_session_id="mine", project="alpha", title="Mine")
    with acting_as(other):
        await call("start_session", external_session_id="theirs", title="Private")
    return me


async def test_list_sessions(alpha, member):  # noqa: F811
    """TEST-TT-030-51 verifies REQ-TT-030-51."""
    me = await two_people_with_sessions(member)
    with acting_as(me):
        found = payload(await call("list_sessions"))
        assert [s["title"] for s in found] == ["Mine"]
        assert payload(await call("list_sessions", status="ended")) == []


async def test_get_session(alpha, member):  # noqa: F811
    """TEST-TT-030-52 verifies REQ-TT-030-52."""
    me = await two_people_with_sessions(member)
    with acting_as(me):
        made = payload(await call("create_task", project="alpha", title="work"))
        await call("link_task_to_session", session="mine", task_id=made["id"], relation="created")
        found = payload(await call("get_session", session="mine"))
        assert [t["task_id"] for t in found["tasks"]] == [made["id"]]
        with pytest.raises(ToolError, match="not found"):
            await call("get_session", session="theirs")


async def test_delete_board_needs_confirm_and_a_place_for_its_tasks(alpha, member):  # noqa: F811
    """TEST-TT-030-53 verifies REQ-TT-030-53."""
    await call("create_board", project="alpha", name="Bugs")
    made = payload(await call("create_task", project="alpha", board="bugs", title="bug"))
    with pytest.raises(ToolError, match="confirm"):
        await call("delete_board", project="alpha", board="bugs", move_to="board")
    with pytest.raises(ToolError, match="move_to"):
        await call("delete_board", project="alpha", board="bugs", confirm=True)
    with pytest.raises(ToolError, match="not both"):
        await call(
            "delete_board",
            project="alpha",
            board="bugs",
            confirm=True,
            move_to="board",
            delete_tasks=True,
        )
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("delete_board", project="alpha", board="bugs", confirm=True, move_to="board")
    done = payload(
        await call("delete_board", project="alpha", board="bugs", confirm=True, move_to="board")
    )
    assert done["deleted"] == "bugs"
    assert [b["slug"] for b in payload(await call("list_boards", project="alpha"))] == ["board"]
    moved = payload(await call("get_task", task_id=made["key"]))
    board = payload(await call("get_board", project="alpha"))
    assert moved["column_id"] in [c["id"] for c in board["columns"]]


async def test_delete_column_needs_confirm_and_move_to(alpha, member):  # noqa: F811
    """TEST-TT-030-54 verifies REQ-TT-030-54."""
    await call("add_column", project="alpha", name="Extra")
    made = payload(await call("create_task", project="alpha", column="Extra", title="x"))
    with pytest.raises(ToolError, match="confirm"):
        await call("delete_column", project="alpha", column="Extra", move_to="Todo")
    with pytest.raises(ToolError, match="move_to"):
        await call("delete_column", project="alpha", column="Extra", confirm=True)
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("delete_column", project="alpha", column="Extra", confirm=True, move_to="Todo")
    await call("delete_column", project="alpha", column="Extra", confirm=True, move_to="Todo")
    board = payload(await call("get_board", project="alpha"))
    assert "Extra" not in [c["name"] for c in board["columns"]]
    todo = next(c for c in board["columns"] if c["name"] == "Todo")
    assert [t["id"] for t in todo["tasks"]] == [made["id"]]


async def test_delete_field_needs_confirm(alpha, member):  # noqa: F811
    """TEST-TT-030-55 verifies REQ-TT-030-55."""
    await call("define_field", project="alpha", label="Skill", type="text")
    made = payload(
        await call("create_task", project="alpha", title="x", fields={"skill": "fastapi"})
    )
    with pytest.raises(ToolError, match="confirm"):
        await call("delete_field", project="alpha", field="skill")
    assert payload(await call("get_task", task_id=made["id"]))["fields"] == {"skill": "fastapi"}
    with acting_as(await member("editor")), pytest.raises(ToolError, match="role here is"):
        await call("delete_field", project="alpha", field="skill", confirm=True)
    await call("delete_field", project="alpha", field="skill", confirm=True)
    assert payload(await call("list_fields", project="alpha")) == []
    assert payload(await call("get_task", task_id=made["id"]))["fields"] == {}


async def test_no_tool_deletes_a_project():
    """TEST-TT-030-56 verifies REQ-TT-030-56."""
    for tool in await mcp.list_tools():
        assert not (
            tool.name.startswith(("delete", "remove", "archive")) and "project" in tool.name
        )
        assert "delete a project" not in (tool.description or "").lower()
