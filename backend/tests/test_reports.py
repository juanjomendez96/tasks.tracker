"""TT-023: scheduled analytics reports (schedules, runs, the runner, webhooks)."""

from datetime import UTC, datetime, timedelta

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
    """TEST-TT-023-02 verifies REQ-TT-023-02, TEST-TT-036-05 verifies REQ-TT-036-05: 404 for
    outsiders and for other roles, every route."""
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
            assert r.status_code == 404, (role, method, path, r.status_code)


@pytest.fixture
def dns(monkeypatch):
    """Fake name lookups for webhook hosts: `dns["hooks.example.com"] = ["93.184.216.34"]`."""
    from app.services import reports

    table: dict[str, list[str]] = {"hooks.example.com": ["93.184.216.34"]}

    def resolve(host: str) -> list[str]:
        if host not in table:
            raise OSError("unknown host")
        return table[host]

    monkeypatch.setattr(reports, "_resolve", resolve)
    return table


SECRET_URL = "https://hooks.example.com/services/T000/B000/s3cr3t-token"


async def _runs(db) -> list[ReportRun]:
    db.expire_all()
    return list((await db.scalars(select(ReportRun).order_by(ReportRun.id))).all())


async def _schedule_row(db, schedule_id: int) -> ReportSchedule:
    db.expire_all()
    return await db.get(ReportSchedule, schedule_id)


async def test_webhooks_must_be_safe_https_urls(client, project, db, dns):
    """TEST-TT-023-11 verifies REQ-TT-023-11 at save: https only, no local or private address."""
    dns["inside.example.com"] = ["10.1.2.3"]
    refused = [
        "http://hooks.example.com/x",
        "https://127.0.0.1/x",
        "https://10.0.0.5/x",
        "https://[::1]/x",
        "https://169.254.169.254/latest/meta-data",
        "https://localhost/x",
        "https://inside.example.com/x",
        "https://user:pass@hooks.example.com/x",
        "ftp://hooks.example.com/x",
    ]
    dns["localhost"] = ["127.0.0.1"]
    for url in refused:
        r = await client.post(_url(project, "schedules"), json=_body(webhook_url=url))
        assert r.status_code == 422, (url, r.text)
        assert "s3cr3t" not in r.text and url not in r.text

    made = await client.post(_url(project, "schedules"), json=_body(webhook_url=SECRET_URL))
    assert made.status_code == 201, made.text
    out = made.json()
    assert out["webhook"] == "https://hooks.example.com/…"
    assert "s3cr3t" not in made.text

    row = await db.get(ReportSchedule, out["id"])
    await db.refresh(row)
    assert row.webhook_url_encrypted and b"s3cr3t" not in row.webhook_url_encrypted

    events = (await client.get("/api/security-events")).json()
    assert "s3cr3t" not in str(events) and "hooks.example.com" not in str(events)

    cleared = await client.patch(_url(project, "schedules", out["id"]), json={"webhook_url": None})
    assert cleared.json()["webhook"] is None


def test_due_times_follow_the_schedule_time_zone_across_dst():
    """TEST-TT-023-03 verifies REQ-TT-023-03: 09:00 Madrid stays 09:00 local across DST changes."""
    from app.services.reports import next_due

    def utc(*a):
        return datetime(*a, tzinfo=UTC)

    # Autumn: 2026-10-25 Madrid goes from CEST (+2) to CET (+1).
    assert next_due("weekly", 1, None, 9, "Europe/Madrid", utc(2026, 10, 19, 7)) == utc(
        2026, 10, 26, 8
    )
    # Spring: 2027-03-28 Madrid goes from CET (+1) to CEST (+2).
    assert next_due("weekly", 1, None, 9, "Europe/Madrid", utc(2027, 3, 22, 8)) == utc(
        2027, 3, 29, 7
    )
    # Monthly on the 28th, and strictly after: a run at the due moment itself moves to next month.
    assert next_due("monthly", None, 28, 0, "UTC", utc(2026, 11, 28)) == utc(2026, 12, 28)
    # An hour skipped by the spring change falls on the next real local time.
    assert next_due("weekly", 7, None, 2, "Europe/Madrid", utc(2027, 3, 27)) == utc(2027, 3, 28, 1)


async def test_a_tick_makes_a_due_run_once(client, project, db, frozen_clock):
    """TEST-TT-023-03 verifies REQ-TT-023-03: the first tick at or after the due time makes it."""
    from app.services import scheduler

    s = (await client.post(_url(project, "schedules"), json=_body())).json()
    due = datetime.fromisoformat(s["next_due_at"])
    frozen_clock.value = due - timedelta(minutes=1)
    assert await scheduler.tick() == 0
    frozen_clock.value = due + timedelta(seconds=30)
    assert await scheduler.tick() == 1
    assert await scheduler.tick() == 0
    # The clock moved on, so the test's sign-in has expired: read the rows themselves.
    runs = await _runs(db)
    assert len(runs) == 1 and runs[0].status == "ok" and runs[0].due_at == due
    assert (await _schedule_row(db, s["id"])).next_due_at == due + timedelta(days=7)


async def test_two_runners_at_once_make_one_run(client, project, db, frozen_clock):
    """TEST-TT-023-04 verifies REQ-TT-023-04: concurrent ticks claim each due run once."""
    import asyncio

    from app.services import scheduler

    s = (await client.post(_url(project, "schedules"), json=_body())).json()
    frozen_clock.value = datetime.fromisoformat(s["next_due_at"]) + timedelta(seconds=5)
    made = await asyncio.gather(scheduler.tick(), scheduler.tick(), scheduler.tick())
    assert sum(made) == 1
    assert len(await _runs(db)) == 1


async def test_after_downtime_only_the_latest_missed_run_is_made(client, project, db, frozen_clock):
    """TEST-TT-023-05 verifies REQ-TT-023-05: three missed weekly runs give one late run."""
    from app.services import scheduler

    s = (await client.post(_url(project, "schedules"), json=_body())).json()
    first = datetime.fromisoformat(s["next_due_at"])
    frozen_clock.value = first + timedelta(days=14, hours=3)  # due times passed: +0, +7, +14 days
    assert await scheduler.tick() == 1
    runs = await _runs(db)
    assert len(runs) == 1 and runs[0].status == "late"
    assert runs[0].due_at == first + timedelta(days=14)
    assert (await _schedule_row(db, s["id"])).next_due_at == first + timedelta(days=21)


async def test_paused_schedules_do_not_run(client, project, frozen_clock):
    """TEST-TT-023-01 verifies REQ-TT-023-01: a paused schedule makes no runs."""
    from app.services import scheduler

    s = (await client.post(_url(project, "schedules"), json=_body(active=False))).json()
    frozen_clock.value = datetime.fromisoformat(s["next_due_at"]) + timedelta(minutes=1)
    assert await scheduler.tick() == 0


async def _some_tasks(client, project):
    board = (await client.get(f"/api/projects/{project['id']}/boards")).json()[0]
    view = (await client.get(f"/api/projects/{project['id']}/boards/{board['slug']}")).json()
    done = next(c["id"] for c in view["columns"] if c["is_done"])
    for title in ("Ship it", "Write docs", "=cmd()"):
        t = (
            await client.post(
                "/api/tasks", json={"project_id": project["id"], "title": title, "tags": ["web"]}
            )
        ).json()
        if title != "Write docs":
            await client.post(f"/api/tasks/{t['id']}/move", json={"column_id": done})
    return board


async def test_a_run_keeps_the_numbers_and_files_of_its_tab(client, project, frozen_clock):
    """TEST-TT-023-06 verifies REQ-TT-023-06: snapshot = live numbers then; CSVs = the downloads."""
    await _some_tasks(client, project)
    frozen_clock.advance(minutes=1)  # the moves are stamped by the database, just after "now"
    s = (
        await client.post(
            _url(project, "schedules"), json=_body(filters={"period": 7, "tag": "web"})
        )
    ).json()
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["status"] == "ok" and len(run["files"]) == 10
    detail = (await client.get(_url(project, "runs", run["id"]))).json()
    live = (
        await client.get(
            f"/api/projects/{project['id']}/analytics",
            params={"period": 7, "tag": "web", "tz": "Europe/Madrid"},
        )
    ).json()
    snap = detail["snapshot"]
    assert snap["kpis"] == live and snap["tab"] == "overview"
    assert snap["filters"] == {"period": 7, "board": None, "tag": "web"}
    name = next(n for n in run["files"] if "-throughput-" in n)
    stored = await client.get(_url(project, "runs", run["id"], "files", name))
    assert stored.headers["content-type"].startswith("text/csv")
    download = await client.get(
        f"/api/projects/{project['id']}/analytics/export.csv",
        params={"kind": "throughput", "period": 7, "tag": "web", "tz": "Europe/Madrid"},
    )
    assert stored.text == download.text and "'=cmd()" in stored.text

    dates = (
        await client.post(_url(project, "schedules"), json=_body(tab="dates", name="Dates"))
    ).json()
    run = (await client.post(_url(project, "schedules", dates["id"], "run"))).json()
    assert run["status"] == "ok" and len(run["files"]) == 9


async def test_a_failed_run_says_why_without_details(client, project, db):
    """TEST-TT-023-06 verifies REQ-TT-023-06: a failure stores a short reason, no stack trace."""
    second = (
        await client.post(f"/api/projects/{project['id']}/boards", json={"name": "Ops"})
    ).json()
    s = (
        await client.post(
            _url(project, "schedules"), json=_body(filters={"period": 30, "board": second["slug"]})
        )
    ).json()
    boards = (await client.get(f"/api/projects/{project['id']}/boards")).json()
    first = next(b for b in boards if b["slug"] != second["slug"])
    gone = await client.delete(f"/api/boards/{second['id']}", params={"move_to": first["id"]})
    assert gone.status_code == 204, gone.text
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["status"] == "failed" and run["files"] == []
    assert run["reason"] and "Traceback" not in run["reason"] and len(run["reason"]) <= 300


async def test_a_run_acts_as_its_owner_and_pauses_without_them(client, project, make_user, as_user):
    """TEST-TT-023-07 verifies REQ-TT-023-07: demoted or disabled owner, failed run, paused."""
    from app.services import scheduler

    owner = await make_user("owner.example", "admin")
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": owner.username, "role": "admin"}
    )
    mine = await as_user(owner)
    s = (await mine.post(_url(project, "schedules"), json=_body())).json()
    assert s["owner"] == "owner.example"

    await client.patch(f"/api/projects/{project['id']}/members/{owner.id}", json={"role": "editor"})
    row = await _schedule_row_via_api(client, project, s["id"])
    assert row["active"] is True
    # Due now: the runner makes it as the owner, who is no longer an admin here.
    from app.services import clock

    await _force_due(s["id"], clock.now())
    assert await scheduler.tick() == 1
    runs = (await client.get(_url(project, "runs"))).json()
    assert runs[0]["status"] == "failed" and "no longer a project admin" in runs[0]["reason"]
    row = await _schedule_row_via_api(client, project, s["id"])
    assert row["active"] is False and "no longer a project admin" in row["paused_reason"]

    await client.patch(f"/api/projects/{project['id']}/members/{owner.id}", json={"role": "admin"})
    await client.patch(_url(project, "schedules", s["id"]), json={"active": True})
    assert (await _schedule_row_via_api(client, project, s["id"]))["paused_reason"] is None
    await client.patch(f"/api/users/{owner.id}", json={"disabled": True})
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["status"] == "failed" and "disabled" in run["reason"]
    assert (await _schedule_row_via_api(client, project, s["id"]))["active"] is False


async def test_old_runs_go_beyond_the_retention(client, project, frozen_clock):
    """TEST-TT-023-08 verifies REQ-TT-023-08: retention 3 and a fourth run, the oldest is gone."""
    s = (await client.post(_url(project, "schedules"), json=_body(retention=3))).json()
    ids = []
    for _ in range(4):
        ids.append((await client.post(_url(project, "schedules", s["id"], "run"))).json()["id"])
        frozen_clock.advance(seconds=5)
    left = [r["id"] for r in (await client.get(_url(project, "runs"))).json()]
    assert sorted(left) == ids[1:]


async def _schedule_row_via_api(client, project, schedule_id):
    return next(
        x for x in (await client.get(_url(project, "schedules"))).json() if x["id"] == schedule_id
    )


async def _force_due(schedule_id, when):
    from app.db import SessionLocal

    async with SessionLocal() as db:
        row = await db.get(ReportSchedule, schedule_id)
        row.next_due_at = when
        await db.commit()


@pytest.fixture
def receiver(monkeypatch):
    """A fake https endpoint for webhooks: records each request, answers with `receiver.status`."""
    import httpx

    from app.services import reports

    class Receiver:
        def __init__(self):
            self.status = 200
            self.requests: list[httpx.Request] = []

        def handle(self, request: httpx.Request) -> httpx.Response:
            self.requests.append(request)
            return httpx.Response(self.status)

    r = Receiver()
    monkeypatch.setattr(reports, "_transport", httpx.MockTransport(r.handle))
    return r


async def test_a_webhook_gets_a_summary_and_a_link_only(
    client, project, db, dns, receiver, frozen_clock
):
    """TEST-TT-023-12 verifies REQ-TT-023-12: project, schedule, tab, filters, numbers, link."""
    import json

    await _some_tasks(client, project)
    frozen_clock.advance(minutes=1)
    s = (await client.post(_url(project, "schedules"), json=_body(webhook_url=SECRET_URL))).json()
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["webhook_status"] == "200"
    assert len(receiver.requests) == 1
    request = receiver.requests[0]
    assert str(request.url) == SECRET_URL and request.method == "POST"
    body = json.loads(request.content)
    assert set(body) == {"project", "schedule", "tab", "filters", "made_at", "numbers", "link"}
    assert 3 <= len(body["numbers"]) <= 5
    assert body["link"].endswith(f"/p/{project['slug']}/analytics/reports/{run['id']}")
    text = request.content.decode()
    for private in ("Ship it", "Write docs", client.username):
        assert private not in text

    receiver.status = 500
    frozen_clock.advance(seconds=5)
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["status"] == "ok" and run["webhook_status"] == "HTTP 500"
    assert len(receiver.requests) == 1 + 3  # one try and two retries
    events = (await client.get("/api/security-events")).json()
    failed = [e for e in events if e["action"] == "report.webhook_failed"]
    assert failed and "s3cr3t" not in str(failed) and "hooks.example.com" not in str(failed)

    dns["hooks.example.com"] = ["192.168.1.10"]  # the name now points inside: refused at send
    receiver.requests.clear()
    frozen_clock.advance(seconds=5)
    run = (await client.post(_url(project, "schedules", s["id"], "run"))).json()
    assert run["webhook_status"] == "refused" and receiver.requests == []


async def test_the_runner_starts_with_the_api_and_stops_quickly(monkeypatch):
    """TEST-TT-023-03 verifies REQ-TT-023-03: the loop runs in the api, stops within a second,
    and TRACKER_SCHEDULER=off keeps it from starting."""
    import asyncio
    import time

    from app.config import settings
    from app.services import scheduler

    ticks = []

    async def fake_tick():
        ticks.append(1)
        return 0

    monkeypatch.setattr(scheduler, "tick", fake_tick)
    monkeypatch.setattr(settings, "tracker_scheduler", "on")
    task = scheduler.start()
    assert task is not None
    await asyncio.sleep(0.05)
    assert ticks  # ticked at once on start
    began = time.monotonic()
    await scheduler.stop(task)
    assert task.done() and time.monotonic() - began < 1.0

    monkeypatch.setattr(settings, "tracker_scheduler", "off")
    assert scheduler.start() is None
    await scheduler.stop(None)
