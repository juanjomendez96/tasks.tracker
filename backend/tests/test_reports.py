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
