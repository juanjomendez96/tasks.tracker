"""TT-022: analytics lists exported as CSV, built from the same functions as the drill-downs."""

import csv
import io

import pytest
from sqlalchemy import select

from app.models import ActivityLog, Column
from app.services.export import to_csv
from tests.test_analytics import NOW, Seed, at

ALL_KINDS = (
    "throughput", "created", "lead_time", "cycle_time", "wip", "blocked", "overdue",
    "oldest_open", "activity", "ideas",
)  # fmt: skip


@pytest.fixture(autouse=True)
def _now(frozen_clock):
    frozen_clock.value = NOW


@pytest.fixture
async def project(client):
    r = await client.post(
        "/api/projects", json={"name": "Alpha", "first_admin_username": client.username}
    )
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
async def seed(db, project):
    rows = (await db.scalars(select(Column))).all()
    return Seed(db, project, {c.name: c for c in rows})


def rows_of(text: str) -> list[dict]:
    assert text.startswith("﻿")
    return list(csv.DictReader(io.StringIO(text[1:], newline="")))


async def export(client, project, **params):
    r = await client.get(f"/api/projects/{project['id']}/analytics/export.csv", params=params)
    return r


async def drill(client, project, **params):
    r = await client.get(f"/api/projects/{project['id']}/analytics/tasks", params=params)
    assert r.status_code == 200, r.text
    return r.json()


async def _some_work(seed):
    a = await seed.task("2026-10-01T09:00:00", tags=["web"], due="2026-10-20")
    await seed.move(a, "In Progress", "2026-10-10T09:00:00")
    await seed.done(a, "2026-10-14T10:00:00")
    b = await seed.task("2026-10-08T09:00:00", column="Todo", due="2026-10-30", actor="claude")
    await seed.task("2026-10-21T08:00:00", column="Done", tags=["web"])
    await seed.task("2026-09-01T09:00:00", title="Late one", due="2026-10-01")
    await seed.save()
    return a, b


async def test_csv_rows_match_the_drill_down_for_every_kind(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01: same rows as the drill-down, for each kind."""
    await _some_work(seed)
    for kind in ALL_KINDS:
        for params in ({}, {"tag": "web"}, {"period": 7}):
            r = await export(client, project, kind=kind, **params)
            assert r.status_code == 200, (kind, r.text)
            rows = rows_of(r.text)
            listed = await drill(client, project, kpi=kind, **params)
            assert [row["key"] for row in rows] == [d["key"] for d in listed], (kind, params)
    header = rows_of((await export(client, project, kind="lead_time")).text)[0].keys()
    assert list(header) == [
        "key",
        "title",
        "board",
        "column",
        "priority",
        "tags",
        "due_date",
        "when",
        "days",
    ]
    lead = rows_of((await export(client, project, kind="lead_time")).text)
    assert lead[0]["days"] == "13.0" and lead[0]["tags"] == "web"
    assert lead[0]["due_date"] == "2026-10-20" and lead[0]["when"].startswith("2026-10-14T10:00:00")
    assert lead[0]["priority"] == "medium"
    late = rows_of((await export(client, project, kind="overdue")).text)
    assert [(r["title"], r["days"]) for r in late] == [("Late one", "34"), ("task 2", "5")]
    weekly = rows_of((await export(client, project, kind="throughput", week="2026-10-12")).text)
    assert len(weekly) == 1
    by_claude = rows_of((await export(client, project, kind="created", actor="claude")).text)
    assert len(by_claude) == 1


async def test_export_follows_the_page_access_rules(client, project, make_user, as_user):
    """TEST-TT-022-02 verifies REQ-TT-022-02, TEST-TT-036-05 verifies REQ-TT-036-05: 404 for
    other members as for outsiders."""
    for role in ("editor", "reviewer", "auditor"):
        await make_user(f"the.{role}")
        r = await client.post(
            f"/api/projects/{project['id']}/members",
            json={"username": f"the.{role}", "role": role},
        )
        assert r.status_code == 201, r.text
    from app.models import User

    for role in ("editor", "reviewer", "auditor"):
        user = (await client.get("/api/users")).json()
        uid = next(u["id"] for u in user if u["username"] == f"the.{role}")
        member = await as_user(await _user(uid))
        r = await member.get(f"/api/projects/{project['id']}/analytics/export.csv?kind=wip")
        assert r.status_code == 404, role
    outsider = await as_user(await make_user("out.sider"))
    r = await outsider.get(f"/api/projects/{project['id']}/analytics/export.csv?kind=wip")
    assert r.status_code == 404
    assert User  # imported for _user


async def _user(uid):
    from app.db import SessionLocal
    from app.models import User

    async with SessionLocal() as s:
        return await s.get(User, uid)


def test_formula_cells_are_neutralised():
    """TEST-TT-022-03 verifies REQ-TT-022-03: text that a spreadsheet would run gets a quote."""
    text = to_csv(
        ["title", "n"],
        [
            ['=HYPERLINK("http://x")', 3],
            ["+1", 2.5],
            ["-2", -4],
            ["@sum", 0],
            ["\tTab", None],
            ["\rCR", None],
            ["plain", 1],
        ],
    )
    rows = list(csv.reader(io.StringIO(text[1:], newline="")))[1:]
    assert [r[0] for r in rows] == [
        "'=HYPERLINK(\"http://x\")", "'+1", "'-2", "'@sum", "'\tTab", "'\rCR", "plain",
    ]  # fmt: skip
    assert [r[1] for r in rows] == ["3", "2.5", "-4", "0", "", "", "1"]  # own numbers untouched


def test_csv_is_utf8_with_bom_crlf_and_round_trips():
    """TEST-TT-022-04 verifies REQ-TT-022-04: BOM, CRLF, RFC 4180 quoting, ISO dates."""
    from datetime import date, datetime

    tricky = 'Commas, "quotes",\nnew lines and acentos: ñ, é'
    text = to_csv(
        ["title", "due", "when"],
        [
            [
                tricky,
                date(2026, 11, 4),
                datetime(2026, 11, 4, 12, 30, tzinfo=at("2026-01-01").tzinfo),
            ]
        ],
    )
    assert text.startswith("﻿") and "\r\n" in text
    assert text.encode("utf-8").startswith(b"\xef\xbb\xbf")
    header, row = list(csv.reader(io.StringIO(text[1:], newline="")))
    assert header == ["title", "due", "when"]
    assert row == [tricky, "2026-11-04", "2026-11-04T12:30:00+00:00"]


async def test_file_name_and_disposition(client, project, seed):
    """TEST-TT-022-05 verifies REQ-TT-022-05: the name says what it holds, safe characters only."""
    await _some_work(seed)
    r = await export(client, project, kind="wip")
    assert r.headers["content-type"].startswith("text/csv")
    assert r.headers["content-disposition"] == (
        'attachment; filename="ALP-analytics-wip-30d-2026-11-04.csv"'
    )
    r = await export(client, project, kind="throughput", period=90, board="board", tag="web/ü x")
    assert r.headers["content-disposition"] == (
        'attachment; filename="ALP-analytics-throughput-90d-board-web---x-2026-11-04.csv"'
    )
    bad = await export(client, project, kind="nope")
    assert bad.status_code == 422


async def test_an_export_is_one_security_event_with_ids_and_filters(client, project, seed, db):
    """TEST-TT-022-08 verifies REQ-TT-022-08: actor, project, kind and filters; no cell content."""
    await _some_work(seed)
    r = await export(client, project, kind="lead_time", tag="web", period=90)
    assert r.status_code == 200
    rows = (
        await db.scalars(select(ActivityLog).where(ActivityLog.action == "analytics.exported"))
    ).all()
    assert len(rows) == 1
    row = rows[0]
    assert row.entity_type == "analytics" and row.entity_id == project["id"]
    assert row.actor_user_id == client.user.id
    assert row.payload == {
        "kind": "lead_time", "period": 90, "board": None, "tag": "web",
        "week": None, "column": None, "actor": None,
    }  # fmt: skip
    events = (await client.get("/api/security-events")).json()
    assert any(e["action"] == "analytics.exported" for e in events)


async def test_csv_rows_match_the_drill_down_for_the_tt017_lists(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01: the lists TT-017 added, with their own parameters."""
    await _some_work(seed)
    cases = [
        {"kind": "done_by", "group": "tag:web"},
        {"kind": "done_by", "group": "priority:medium"},
        {"kind": "due_soon", "days": 14},
        {"kind": "overdue_age", "bucket": "31+"},
        {"kind": "on_time"},
        {"kind": "late"},
        {"kind": "no_due"},
        {"kind": "planned"},
        {"kind": "lead_week"},
    ]
    for case in cases:
        params = {k: v for k, v in case.items() if k != "kind"}
        r = await export(client, project, **case)
        assert r.status_code == 200, (case, r.text)
        listed = await drill(client, project, kpi=case["kind"], **params)
        assert [row["key"] for row in rows_of(r.text)] == [d["key"] for d in listed], case


async def test_csv_rows_match_the_drill_down_for_the_tt018_flow_lists(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01 for the Flow tab's lists (TT-018), with `review`."""
    await _some_work(seed)
    picked = seed.columns["In Progress"].id
    cases = [
        {"kind": "reviewed", "review": picked},
        {"kind": "sent_back"},
        {"kind": "age", "bucket": "0-7"},
        {"kind": "age", "bucket": "31-90"},
    ]
    for case in cases:
        params = {k: v for k, v in case.items() if k != "kind"}
        r = await export(client, project, **case)
        assert r.status_code == 200, (case, r.text)
        listed = await drill(client, project, kpi=case["kind"], **params)
        assert [row["key"] for row in rows_of(r.text)] == [d["key"] for d in listed], case
    reviewed = rows_of((await export(client, project, kind="reviewed", review=picked)).text)
    assert len(reviewed) == 1  # the picked column, not a column named Review (there is none)


async def test_per_person_lists_are_not_exported(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01's list of kinds: the People tab's per-person lists
    (TT-024) are personal data and have no CSV; the export refuses them."""
    await _some_work(seed)
    for kind in ("person_done", "person_created", "person_commented", "person_reviews",
                 "person_open_created"):  # fmt: skip
        r = await export(client, project, kind=kind, person="claude")
        assert r.status_code == 422, (kind, r.status_code)


async def test_csv_rows_match_the_drill_down_for_the_tt020_lists(client, project, seed):
    """TEST-TT-022-01 verifies REQ-TT-022-01 for the lists TT-020 added (in progress and subtask
    progress): the CSV holds the drill-down's rows."""
    await _some_work(seed)
    parent = await seed.task("2026-10-02T09:00:00", title="Parent")
    for n in range(2):
        child = await seed.task("2026-10-03T09:00:00", title=f"Child {n}")
        child.parent_id = parent.id
        await seed.done(child, "2026-10-10T09:00:00")
    await seed.save()
    sizes = {}
    for kind in ("in_progress", "parents", "subtasks_done", "ready_to_close"):
        r = await export(client, project, kind=kind)
        assert r.status_code == 200, (kind, r.text)
        listed = await drill(client, project, kpi=kind)
        keys = [row["key"] for row in rows_of(r.text)]
        assert keys == [d["key"] for d in listed], kind
        sizes[kind] = len(keys)
    assert sizes["parents"] == sizes["ready_to_close"] == 1
