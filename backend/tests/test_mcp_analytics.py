"""TT-030 slice 4: analytics and scheduled reports through MCP."""

import pytest
from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy import select

from app.mcp_server import mcp
from app.models import ActivityLog
from tests.mcp_fixtures import alpha, member  # noqa: F401
from tests.mcp_helpers import acting_as, call, payload
from tests.test_reports import SECRET_URL, dns, receiver  # noqa: F401

pytestmark = pytest.mark.usefixtures("claude_acts_as_the_admin")

API = "/api/projects/alpha"
SCHEDULE = {
    "name": "Weekly",
    "frequency": "weekly",
    "weekday": 1,
    "hour": 9,
    "timezone": "Europe/Madrid",
    "tab": "overview",
}


async def some_work():
    """Two tasks, one done, one blocked by the other."""
    a = payload(await call("create_task", project="alpha", title="a", due_date="2030-01-01"))
    b = payload(await call("create_task", project="alpha", title="b"))
    await call("link_tasks", task_id=b["key"], other_task_id=a["key"], kind="blocked_by")
    await call("move_task", task_id=a["key"], column="Done")
    return a, b


async def refused_for_an_editor(member, tool, **args):  # noqa: F811
    """TEST-TT-036-04 verifies REQ-TT-036-04: below admin, Analytics is not found (TT-036)."""
    with acting_as(await member("editor")), pytest.raises(ToolError, match="not found"):
        await call(tool, **args)


async def test_get_flow(client, alpha, member, frozen_clock):  # noqa: F811
    """TEST-TT-030-36 verifies REQ-TT-030-36."""
    await some_work()
    rest = (await client.get(f"{API}/analytics/flow", params={"period": 90})).json()
    assert payload(await call("get_flow", project="alpha", period=90)) == rest
    await refused_for_an_editor(member, "get_flow", project="alpha")


async def test_get_blockers(client, alpha, member, frozen_clock):  # noqa: F811
    """TEST-TT-030-37 verifies REQ-TT-030-37."""
    await some_work()
    rest = (await client.get(f"{API}/analytics/blockers")).json()
    assert payload(await call("get_blockers", project="alpha")) == rest
    await refused_for_an_editor(member, "get_blockers", project="alpha")


async def test_get_forecast(client, alpha, member):  # noqa: F811
    """TEST-TT-030-38 verifies REQ-TT-030-38."""
    await some_work()
    rest = (await client.get(f"{API}/analytics/forecast", params={"target": "open"})).json()
    assert payload(await call("get_forecast", project="alpha", target="open")) == rest
    await refused_for_an_editor(member, "get_forecast", project="alpha")


async def test_get_milestone_forecasts(client, alpha, member):  # noqa: F811
    """TEST-TT-030-39 verifies REQ-TT-030-39."""
    await call("create_milestone", project="alpha", name="v1", date="2030-01-01")
    await call("create_task", project="alpha", title="open", milestone="v1")
    found = payload(await call("get_milestone_forecasts", project="alpha"))
    assert found == (await client.get(f"{API}/analytics/forecast/milestones")).json()
    assert len(found) == 1
    await refused_for_an_editor(member, "get_milestone_forecasts", project="alpha")


async def test_get_people(alpha, member):  # noqa: F811
    """TEST-TT-030-40 verifies REQ-TT-030-40; TEST-TT-036-04 verifies REQ-TT-036-04."""
    await some_work()
    editor = await member("editor")
    rows = payload(await call("get_people", project="alpha"))["rows"]
    assert str(editor.id) in {r["person"] for r in rows} and rows[-1]["person"] == "claude"
    await refused_for_an_editor(member, "get_people", project="alpha")
    await call("update_project", project="alpha", people_metrics=False)
    with pytest.raises(ToolError, match="no per-person numbers"):
        await call("get_people", project="alpha")


async def test_get_kpi_tasks(client, alpha, member):  # noqa: F811
    """TEST-TT-030-41 verifies REQ-TT-030-41."""
    a, _ = await some_work()
    rest = (await client.get(f"{API}/analytics/tasks", params={"kpi": "throughput"})).json()
    found = payload(await call("get_kpi_tasks", project="alpha", kpi="throughput"))
    assert found == rest
    assert [row["key"] for row in found] == [a["key"]]
    admin_id = client.user.id
    await refused_for_an_editor(
        member, "get_kpi_tasks", project="alpha", kpi="person_done", person=str(admin_id)
    )


async def test_export_analytics_csv(client, alpha, member, db):  # noqa: F811
    """TEST-TT-030-42 verifies REQ-TT-030-42."""
    await some_work()
    rest = await client.get(f"{API}/analytics/export.csv", params={"kind": "lead_time"})
    found = payload(await call("export_analytics_csv", project="alpha", kind="lead_time"))
    assert found["csv"] == rest.text
    assert found["file_name"] in rest.headers["content-disposition"]
    events = (
        await db.scalars(select(ActivityLog).where(ActivityLog.action == "analytics.exported"))
    ).all()
    assert [e.actor for e in events] == ["user", "claude"]
    await refused_for_an_editor(member, "export_analytics_csv", project="alpha", kind="lead_time")


async def test_list_report_schedules(alpha, member):  # noqa: F811
    """TEST-TT-030-43 verifies REQ-TT-030-43."""
    await call("create_report_schedule", project="alpha", **SCHEDULE)
    assert [s["name"] for s in payload(await call("list_report_schedules", project="alpha"))] == [
        "Weekly"
    ]
    await refused_for_an_editor(member, "list_report_schedules", project="alpha")


async def test_create_report_schedule_takes_no_webhook(alpha, member):  # noqa: F811
    """TEST-TT-030-44 verifies REQ-TT-030-44."""
    made = payload(
        await call("create_report_schedule", project="alpha", filters={"period": 90}, **SCHEDULE)
    )
    assert (made["webhook"], made["filters"]["period"]) == (None, 90)
    tool = next(t for t in await mcp.list_tools() if t.name == "create_report_schedule")
    assert "webhook_url" not in tool.input_schema["properties"]
    await refused_for_an_editor(member, "create_report_schedule", project="alpha", **SCHEDULE)


async def test_update_report_schedule_only_clears_a_webhook(client, alpha, member, dns):  # noqa: F811
    """TEST-TT-030-45 verifies REQ-TT-030-45."""
    made = (
        await client.post(f"{API}/reports/schedules", json={**SCHEDULE, "webhook_url": SECRET_URL})
    ).json()
    changed = payload(
        await call("update_report_schedule", project="alpha", schedule=made["id"], hour=7)
    )
    assert changed["hour"] == 7 and changed["webhook"] == made["webhook"] is not None
    tool = next(t for t in await mcp.list_tools() if t.name == "update_report_schedule")
    assert "webhook_url" not in tool.input_schema["properties"]
    cleared = payload(
        await call(
            "update_report_schedule", project="alpha", schedule=made["id"], remove_webhook=True
        )
    )
    assert cleared["webhook"] is None
    await refused_for_an_editor(
        member, "update_report_schedule", project="alpha", schedule=made["id"], hour=8
    )


async def test_delete_report_schedule(alpha, member):  # noqa: F811
    """TEST-TT-030-46 verifies REQ-TT-030-46."""
    made = payload(await call("create_report_schedule", project="alpha", **SCHEDULE))
    await refused_for_an_editor(
        member, "delete_report_schedule", project="alpha", schedule=made["id"]
    )
    done = payload(await call("delete_report_schedule", project="alpha", schedule=made["id"]))
    assert done["deleted"] == made["id"]
    assert payload(await call("list_report_schedules", project="alpha")) == []


async def test_run_report_schedule(alpha, member):  # noqa: F811
    """TEST-TT-030-47 verifies REQ-TT-030-47."""
    await some_work()
    made = payload(await call("create_report_schedule", project="alpha", **SCHEDULE))
    run = payload(await call("run_report_schedule", project="alpha", schedule=made["id"]))
    assert run["status"] == "ok" and run["files"]
    await refused_for_an_editor(member, "run_report_schedule", project="alpha", schedule=made["id"])


async def test_list_report_runs(alpha, member):  # noqa: F811
    """TEST-TT-030-48 verifies REQ-TT-030-48."""
    made = payload(await call("create_report_schedule", project="alpha", **SCHEDULE))
    run = payload(await call("run_report_schedule", project="alpha", schedule=made["id"]))
    found = payload(await call("list_report_runs", project="alpha", schedule=made["id"]))
    assert [r["id"] for r in found] == [run["id"]]
    await refused_for_an_editor(member, "list_report_runs", project="alpha")


async def test_get_report_run(alpha, member):  # noqa: F811
    """TEST-TT-030-49 verifies REQ-TT-030-49."""
    await some_work()
    made = payload(await call("create_report_schedule", project="alpha", **SCHEDULE))
    run = payload(await call("run_report_schedule", project="alpha", schedule=made["id"]))
    found = payload(await call("get_report_run", project="alpha", run=run["id"]))
    assert found["snapshot"]["tab"] == "overview"
    assert found["files"] == run["files"]
    await refused_for_an_editor(member, "get_report_run", project="alpha", run=run["id"])


async def test_get_report_file(client, alpha, member):  # noqa: F811
    """TEST-TT-030-50 verifies REQ-TT-030-50."""
    await some_work()
    made = payload(await call("create_report_schedule", project="alpha", **SCHEDULE))
    run = payload(await call("run_report_schedule", project="alpha", schedule=made["id"]))
    name = run["files"][0]
    rest = await client.get(f"{API}/reports/runs/{run['id']}/files/{name}")
    found = payload(await call("get_report_file", project="alpha", run=run["id"], name=name))
    assert (found["name"], found["csv"]) == (name, rest.text)
    with pytest.raises(ToolError, match="not found"):
        await call("get_report_file", project="alpha", run=run["id"], name="nope.csv")


async def test_no_report_tool_shows_a_webhook_url(client, alpha, dns, receiver):  # noqa: F811
    """TEST-TT-030-58 verifies REQ-TT-030-58."""
    made = (
        await client.post(f"{API}/reports/schedules", json={**SCHEDULE, "webhook_url": SECRET_URL})
    ).json()
    run = payload(await call("run_report_schedule", project="alpha", schedule=made["id"]))
    outputs = [
        run,
        payload(await call("list_report_schedules", project="alpha")),
        payload(await call("update_report_schedule", project="alpha", schedule=made["id"], hour=8)),
        payload(await call("list_report_runs", project="alpha")),
        payload(await call("get_report_run", project="alpha", run=run["id"])),
    ]
    assert receiver.requests, "the run called the webhook"
    for output in outputs:
        assert "/services/" not in str(output) and "s3cr3t" not in str(output)
