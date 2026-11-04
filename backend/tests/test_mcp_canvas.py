"""TT-030 slice 3: the canvas through MCP (groups, deletes, note to task, note comments)."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_fixtures import alpha, member  # noqa: F401
from tests.mcp_helpers import acting_as, call, payload

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")


async def note(text="idea"):
    return payload(await call("add_note", project="alpha", text=text))


async def group(**kwargs):
    return payload(await call("create_note_group", project="alpha", title="Ideas", **kwargs))


async def test_get_canvas(alpha, member):  # noqa: F811
    """TEST-TT-030-28 verifies REQ-TT-030-28."""
    made = await group()
    await call("add_note", project="alpha", text="inside", group=made["id"])
    canvas = payload(await call("get_canvas", project="alpha"))
    assert [g["title"] for g in canvas["groups"]] == ["Ideas"]
    assert [n["group_id"] for n in canvas["notes"]] == [made["id"]]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("get_canvas", project="alpha")


async def test_delete_note(alpha, member):  # noqa: F811
    """TEST-TT-030-29 verifies REQ-TT-030-29."""
    made = await note()
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_note", note=made["id"])
    assert payload(await call("delete_note", note=made["id"]))["deleted"] == made["id"]
    assert payload(await call("list_notes", project="alpha")) == []


async def test_create_note_group(alpha, member):  # noqa: F811
    """TEST-TT-030-30 verifies REQ-TT-030-30."""
    made = await group(color="blue", x=10, y=20, width=400, height=300)
    assert (made["title"], made["color"], made["width"]) == ("Ideas", "blue", 400)
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("create_note_group", project="alpha", title="No")


async def test_update_note_group_moves_its_notes(alpha, member):  # noqa: F811
    """TEST-TT-030-31 verifies REQ-TT-030-31."""
    made = await group(x=0, y=0)
    inside = payload(await call("add_note", project="alpha", text="in", group=made["id"]))
    moved = payload(await call("update_note_group", group=made["id"], x=100, y=50, title="Moved"))
    assert (moved["x"], moved["y"], moved["title"]) == (100, 50, "Moved")
    after = payload(await call("list_notes", project="alpha"))[0]
    assert (after["x"], after["y"]) == (inside["x"] + 100, inside["y"] + 50)
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("update_note_group", group=made["id"], title="No")


async def test_delete_note_group_keeps_its_notes(alpha, member):  # noqa: F811
    """TEST-TT-030-32 verifies REQ-TT-030-32."""
    made = await group()
    await call("add_note", project="alpha", text="in", group=made["id"])
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("delete_note_group", group=made["id"])
    assert payload(await call("delete_note_group", group=made["id"]))["deleted"] == made["id"]
    canvas = payload(await call("get_canvas", project="alpha"))
    assert canvas["groups"] == []
    assert [n["group_id"] for n in canvas["notes"]] == [None]


async def test_note_to_task(alpha, member):  # noqa: F811
    """TEST-TT-030-33 verifies REQ-TT-030-33."""
    made = await note("Fix the login\nmore detail")
    with acting_as(await member("reviewer")), pytest.raises(ToolError, match="role here is"):
        await call("note_to_task", note=made["id"], board="board")
    created = payload(await call("note_to_task", note=made["id"], board="board", column="Todo"))
    assert created["title"] == "Fix the login"
    after = payload(await call("list_notes", project="alpha"))[0]
    assert after["became_task_key"] == created["key"]


async def test_list_note_comments(alpha, member):  # noqa: F811
    """TEST-TT-030-34 verifies REQ-TT-030-34."""
    made = await note()
    await call("add_note_comment", note=made["id"], text="first")
    await call("add_note_comment", note=made["id"], text="second")
    found = payload(await call("list_note_comments", note=made["id"]))
    assert [c["body"] for c in found] == ["first", "second"]
    with acting_as(await member(None)), pytest.raises(ToolError, match="not found"):
        await call("list_note_comments", note=made["id"])


async def test_add_note_comment(alpha, member):  # noqa: F811
    """TEST-TT-030-35 verifies REQ-TT-030-35."""
    made = await note()
    added = payload(await call("add_note_comment", note=made["id"], text="**seen**"))
    assert (added["author"], added["note_id"], added["body"]) == ("claude", made["id"], "**seen**")
    with acting_as(await member("auditor")), pytest.raises(ToolError, match="role here is"):
        await call("add_note_comment", note=made["id"], text="no")
