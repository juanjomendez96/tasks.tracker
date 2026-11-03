"""TT-023: scheduled analytics reports (schedules, runs, the runner, webhooks)."""

from datetime import UTC, datetime

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models import ReportRun, ReportSchedule


@pytest.fixture
async def project(client):
    r = await client.post(
        "/api/projects", json={"name": "Alpha", "first_admin_username": client.username}
    )
    assert r.status_code == 201, r.text
    return r.json()


def _schedule(project, owner_id, **kw) -> ReportSchedule:
    values = {
        "project_id": project["id"],
        "created_by": owner_id,
        "name": "Weekly",
        "frequency": "weekly",
        "weekday": 1,
        "hour": 9,
        "timezone": "Europe/Madrid",
        "tab": "overview",
        "filters": {"period": 30},
        "retention": 12,
        "next_due_at": datetime(2026, 11, 9, 8, tzinfo=UTC),
    }
    values.update(kw)
    return ReportSchedule(**values)


async def test_one_run_per_schedule_and_due_time(db, client, project):
    """TEST-TT-023-04 verifies REQ-TT-023-04: the table allows one run per (schedule, due time)."""
    schedule = _schedule(project, client.user.id)
    db.add(schedule)
    await db.commit()
    due = datetime(2026, 11, 9, 8, tzinfo=UTC)
    db.add(ReportRun(schedule_id=schedule.id, due_at=due, made_at=due, status="ok"))
    await db.commit()
    db.add(ReportRun(schedule_id=schedule.id, due_at=due, made_at=due, status="ok"))
    with pytest.raises(IntegrityError):
        await db.commit()
    await db.rollback()


async def test_deleting_a_schedule_deletes_its_runs(db, client, project):
    """TEST-TT-023-01 verifies REQ-TT-023-01 (storage): runs belong to their schedule."""
    schedule = _schedule(project, client.user.id)
    db.add(schedule)
    await db.commit()
    due = datetime(2026, 11, 9, 8, tzinfo=UTC)
    db.add(ReportRun(schedule_id=schedule.id, due_at=due, made_at=due, status="ok"))
    await db.commit()
    await db.delete(schedule)
    await db.commit()
    assert (await db.scalars(select(ReportRun))).all() == []


def _body(**kw) -> dict:
    body = {
        "name": "Weekly overview",
        "frequency": "weekly",
        "weekday": 1,
        "hour": 9,
        "timezone": "Europe/Madrid",
        "tab": "overview",
        "filters": {"period": 30},
    }
    body.update(kw)
    return body


def _url(project, *rest) -> str:
    return "/".join([f"/api/projects/{project['id']}/reports", *map(str, rest)])


async def test_a_project_admin_manages_schedules(client, project, db):
    """TEST-TT-023-01 verifies REQ-TT-023-01: create, edit, pause and delete, with their rules."""
    made = await client.post(_url(project, "schedules"), json=_body())
    assert made.status_code == 201, made.text
    s = made.json()
    assert s["retention"] == 12 and s["active"] is True and s["webhook"] is None
    assert s["next_due_at"].endswith("+00:00") or s["next_due_at"].endswith("Z")

    listed = (await client.get(_url(project, "schedules"))).json()
    assert [x["id"] for x in listed] == [s["id"]]

    edited = await client.patch(
        _url(project, "schedules", s["id"]), json={"name": "Monday report", "retention": 3}
    )
    assert edited.status_code == 200 and edited.json()["name"] == "Monday report"
    paused = await client.patch(_url(project, "schedules", s["id"]), json={"active": False})
    assert paused.json()["active"] is False

    monthly = await client.post(
        _url(project, "schedules"),
        json=_body(frequency="monthly", weekday=None, day_of_month=28, tab="dates"),
    )
    assert monthly.status_code == 201, monthly.text

    for bad in (
        _body(weekday=8),
        _body(weekday=None),
        _body(frequency="monthly", weekday=None, day_of_month=29),
        _body(hour=24),
        _body(timezone="Mars/Olympus"),
        _body(retention=0),
        _body(retention=53),
        _body(tab="nope"),
        _body(filters={"period": 12}),
    ):
        r = await client.post(_url(project, "schedules"), json=bad)
        assert r.status_code == 422, (bad, r.text)

    gone = await client.delete(_url(project, "schedules", s["id"]))
    assert gone.status_code == 204
    left = [x["id"] for x in (await client.get(_url(project, "schedules"))).json()]
    assert s["id"] not in left
    events = (await client.get("/api/security-events")).json()
    actions = {e["action"] for e in events}
    assert {
        "report.schedule_created",
        "report.schedule_updated",
        "report.schedule_deleted",
    } <= actions


async def test_only_project_admins_reach_reports(client, project, make_user, as_user):
    """TEST-TT-023-02 verifies REQ-TT-023-02: 404 for outsiders, 403 for other roles, every route."""
    s = (await client.post(_url(project, "schedules"), json=_body())).json()
    run = await client.post(_url(project, "schedules", s["id"], "run"))
    assert run.status_code == 201, run.text
    run_id = run.json()["id"]
    file_name = run.json()["files"][0]
    calls = [
        ("get", _url(project, "schedules"), None),
        ("post", _url(project, "schedules"), _body()),
        ("patch", _url(project, "schedules", s["id"]), {"name": "x"}),
        ("delete", _url(project, "schedules", s["id"]), None),
        ("post", _url(project, "schedules", s["id"], "run"), None),
        ("get", _url(project, "runs"), None),
        ("get", _url(project, "runs", run_id), None),
        ("get", _url(project, "runs", run_id, "files", file_name), None),
    ]
    outsider = await as_user(await make_user("out.example"))
    for method, path, body in calls:
        r = await getattr(outsider, method)(path, **({"json": body} if body else {}))
        assert r.status_code == 404, (method, path, r.status_code)
    for role in ("editor", "reviewer", "auditor"):
        user = await make_user(f"the.{role}")
        await client.post(
            f"/api/projects/{project['id']}/members",
            json={"username": user.username, "role": role},
        )
        member = await as_user(user)
        for method, path, body in calls:
            r = await getattr(member, method)(path, **({"json": body} if body else {}))
            assert r.status_code == 403, (role, method, path, r.status_code)
