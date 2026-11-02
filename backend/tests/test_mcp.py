"""Call MCP tools in-process (same functions the HTTP transport dispatches to)."""

import json

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from app.mcp_server import mcp


async def call(tool_name: str, /, **args):
    # positional-only so tools may take an argument called `name`
    return await mcp.call_tool(tool_name, args)


def payload(result):
    """Extract the JSON payload from a tool result (structured or text content)."""
    structured = getattr(result, "structured_content", None)
    if structured:
        return structured.get("result", structured)
    return json.loads(result.content[0].text)


async def test_tools_registered():
    names = {t.name for t in await mcp.list_tools()}
    assert {"get_board", "create_task", "move_task", "start_session", "end_session"} <= names


async def test_mcp_requires_token(anon):
    r = await anon.post("/mcp", json={})
    assert r.status_code == 401


async def test_claude_creates_and_moves_task(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    created = payload(
        await call("create_task", project="alpha", title="From Claude", column="Todo")
    )
    assert created["source"] == "mcp"

    moved = payload(await call("move_task", task_id=created["id"], column="in progress"))
    cols = {
        c["id"]: c["name"]
        for c in (await client.get("/api/projects/alpha/boards/board")).json()["columns"]
    }
    assert cols[moved["column_id"]] == "In Progress"

    board = payload(await call("get_board", project="alpha"))
    in_progress = next(c for c in board["columns"] if c["name"] == "In Progress")
    assert [t["title"] for t in in_progress["tasks"]] == ["From Claude"]


async def test_move_to_top(client):
    p = (await client.post("/api/projects", json={"name": "Alpha"})).json()
    await call("create_task", project="alpha", title="a")
    b = payload(await call("create_task", project="alpha", title="b"))
    await call("move_task", task_id=b["id"], column="Backlog", position="top")
    titles = [
        t["title"] for t in (await client.get("/api/tasks", params={"project": p["id"]})).json()
    ]
    assert titles == ["b", "a"]


async def test_session_flow_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    t = payload(await call("create_task", project="alpha", title="x"))
    await call("start_session", external_session_id="s-1", project="alpha", title="Spike")
    await call("log_session_note", session="s-1", text="note")
    await call("link_task_to_session", session="s-1", task_id=t["id"], relation="created")
    done = payload(await call("end_session", session="s-1", summary="all good"))
    assert done["summary"] == "all good"
    assert done["tasks"][0]["relation"] == "created"


async def test_unknown_project_is_an_error(client):
    with pytest.raises(ToolError, match="project 'nope' not found"):
        await call("get_board", project="nope")


async def test_boards_fields_and_tasks_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    board = payload(
        await call("create_board", project="alpha", name="Bugs", copy_columns_from="board")
    )
    assert board["slug"] == "bugs"
    assert [b["slug"] for b in payload(await call("list_boards", project="alpha"))] == [
        "board",
        "bugs",
    ]

    await call("add_column", project="alpha", board="bugs", name="Blocked", color="#aa0000")
    await call("update_column", project="alpha", board="bugs", column="blocked", wip_limit=2)
    await call(
        "define_field", project="alpha", label="Skill", type="select", options=["fastapi", "react"]
    )

    t = payload(
        await call(
            "create_task",
            project="alpha",
            board="bugs",
            column="Blocked",
            title="Crash",
            fields={"skill": "react"},
        )
    )
    found = payload(
        await call("search_tasks", project="alpha", board="bugs", fields={"skill": "react"})
    )
    assert [x["id"] for x in found] == [t["id"]]

    view = payload(await call("get_board", project="alpha", board="bugs"))
    assert [f["key"] for f in view["fields"]] == ["skill"]
    blocked = next(c for c in view["columns"] if c["name"] == "Blocked")
    assert blocked["color"] == "#aa0000" and blocked["wip_limit"] == 2
    assert blocked["tasks"][0]["fields"] == {"skill": "react"}

    moved = payload(await call("move_task", task_id=t["id"], column="Todo", board="board"))
    first_board = payload(await call("get_board", project="alpha"))
    todo = next(c for c in first_board["columns"] if c["name"] == "Todo")
    assert [x["id"] for x in todo["tasks"]] == [moved["id"]]


async def test_invalid_field_value_explains_itself(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    await call("define_field", project="alpha", label="Skill", type="select", options=["fastapi"])
    with pytest.raises(ToolError, match=r"must be one of \['fastapi'\]"):
        await call("create_task", project="alpha", title="x", fields={"skill": "cobol"})
    with pytest.raises(ToolError, match="unknown field 'nope'"):
        await call("create_task", project="alpha", title="x", fields={"nope": 1})
    with pytest.raises(ToolError, match="not found"):
        await call("create_task", project="alpha", title="x", board="missing")


async def test_project_styling_and_tag_colours_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    p = payload(
        await call(
            "update_project",
            project="alpha",
            color="#123456",
            priority_colors={"urgent": "#ff0000"},
        )
    )
    assert p["color"] == "#123456" and p["settings"]["priority_colors"] == {"urgent": "#ff0000"}
    await call("create_task", project="alpha", title="x", tags=["api"])
    tag = payload(await call("set_tag_color", project="alpha", tag="api", color="#00ff00"))
    assert tag["color"] == "#00ff00" and tag["count"] == 1
    with pytest.raises(ToolError):
        await call("update_project", project="alpha", color="blue")


async def test_ideas_workflow_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    await call("create_board", project="alpha", name="Sprint")
    idea = payload(await call("add_idea", project="alpha", title="Cache", impact=5, effort=1))
    await call(
        "update_idea", idea_id=idea["id"], problem="slow", outcome="fast", status="exploring"
    )
    quick = payload(await call("list_ideas", project="alpha", status="open", sort="quick_wins"))
    assert [i["title"] for i in quick] == ["Cache"] and quick[0]["problem"] == "slow"

    created = payload(
        await call(
            "promote_idea",
            idea_id=idea["id"],
            board="sprint",
            column="In Progress",
            titles=["Design", "Build"],
        )
    )
    assert [t["title"] for t in created] == ["Design", "Build"] and all(
        t["source"] == "mcp" for t in created
    )
    view = payload(await call("get_board", project="alpha", board="sprint"))
    assert [
        t["title"] for c in view["columns"] if c["name"] == "In Progress" for t in c["tasks"]
    ] == ["Design", "Build"]
    with pytest.raises(ToolError, match="between 1 and 5|less than or equal|greater than or equal"):
        await call("add_idea", project="alpha", title="bad", impact=9)


async def test_task_output_links_and_get_task_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    bug = payload(
        await call("create_task", project="alpha", title="Crash on save", output="Fixed in 1.2")
    )
    cause = payload(await call("create_task", project="alpha", title="Bad migration"))
    assert bug["output"] == "Fixed in 1.2"

    linked = payload(
        await call("link_tasks", task_id=bug["id"], other_task_id=cause["id"], kind="caused_by")
    )
    assert (linked["kind"], linked["label"], linked["other"]["title"]) == (
        "caused_by",
        "is caused by",
        "Bad migration",
    )

    seen_from_cause = payload(await call("get_task", task_id=cause["id"]))
    assert [(x["label"], x["other"]["title"]) for x in seen_from_cause["links"]] == [
        ("causes", "Crash on save")
    ]
    assert seen_from_cause["link_count"] == 1

    await call("update_task", task_id=cause["id"], output="Rolled back, then redone")
    assert (
        payload(await call("get_task", task_id=cause["id"]))["output"] == "Rolled back, then redone"
    )

    # unlinking works from either side and says what it did
    assert payload(
        await call("unlink_tasks", task_id=cause["id"], other_task_id=bug["id"], kind="causes")
    ) == {"removed": 1}
    assert payload(await call("get_task", task_id=bug["id"]))["links"] == []
    with pytest.raises(ToolError, match="not linked"):
        await call("unlink_tasks", task_id=cause["id"], other_task_id=bug["id"])


async def test_bad_links_explain_themselves_via_mcp(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    await client.post("/api/projects", json={"name": "Beta"})
    a = payload(await call("create_task", project="alpha", title="A"))
    b = payload(await call("create_task", project="beta", title="B"))
    with pytest.raises(ToolError, match="same project"):
        await call("link_tasks", task_id=a["id"], other_task_id=b["id"], kind="relates_to")
    with pytest.raises(ToolError, match="itself"):
        await call("link_tasks", task_id=a["id"], other_task_id=a["id"], kind="blocks")
    with pytest.raises(ToolError, match="not found"):
        await call("link_tasks", task_id=a["id"], other_task_id=99999, kind="blocks")


async def test_add_pull_request_appends_without_overwriting(client):
    await client.post("/api/projects", json={"name": "Alpha"})
    t = payload(
        await call(
            "create_task",
            project="alpha",
            title="Build it",
            pull_requests=["https://github.com/o/r/pull/1"],
        )
    )
    again = payload(
        await call("add_pull_request", task_id=t["id"], url="https://github.com/o/r/pull/2")
    )
    assert again["pull_requests"] == [
        "https://github.com/o/r/pull/1",
        "https://github.com/o/r/pull/2",
    ]
    repeat = payload(
        await call("add_pull_request", task_id=t["id"], url="https://github.com/o/r/pull/2")
    )
    assert repeat["pull_requests"] == again["pull_requests"]  # idempotent
    assert (
        payload(await call("get_task", task_id=t["id"]))["pull_requests"] == again["pull_requests"]
    )
    with pytest.raises(ToolError, match="http"):
        await call("add_pull_request", task_id=t["id"], url="github.com/o/r/pull/3")
    with pytest.raises(ToolError, match="not found"):
        await call("add_pull_request", task_id=99999, url="https://github.com/o/r/pull/3")


async def test_claude_can_refer_to_tasks_by_key(client):
    await client.post("/api/projects", json={"name": "Alpha Beta"})
    first = payload(await call("create_task", project="alpha-beta", title="First"))
    second = payload(await call("create_task", project="alpha-beta", title="Second"))
    assert (first["key"], second["key"]) == ("AB-001", "AB-002")

    got = payload(await call("get_task", task_id="ab-1"))  # case and zero padding don't matter
    assert got["title"] == "First"
    await call("link_tasks", task_id="AB-001", other_task_id="AB-002", kind="blocks")
    linked = payload(await call("get_task", task_id="AB-002"))
    assert linked["links"][0]["other"]["key"] == "AB-001"
    moved = payload(await call("move_task", task_id="AB-002", column="Done"))
    assert moved["key"] == "AB-002"
    # a plain number is still the global id
    assert payload(await call("get_task", task_id=first["id"]))["key"] == "AB-001"

    with pytest.raises(ToolError, match="no task 'ZZ-9'"):
        await call("get_task", task_id="ZZ-9")
