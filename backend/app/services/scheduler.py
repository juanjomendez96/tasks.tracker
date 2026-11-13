"""The report runner (TT-023, ADR-0008): a loop inside the api process.

Every minute `tick()` claims the schedules whose next due time has passed, one at a time, with
`FOR UPDATE SKIP LOCKED`: the claim moves `next_due_at` on and commits, so several api processes
never make the same run (and `report_runs` is unique per schedule and due time as a backstop).
After downtime only the latest missed due time is made, marked late. The time comes from
`clock.now()`, so tests drive it with a frozen clock.
"""

import asyncio
import logging
from datetime import datetime, timedelta

from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.models import ReportSchedule
from app.services import clock, images, notifications, reports

log = logging.getLogger("app.scheduler")

INTERVAL = 60  # seconds between ticks: a due run is made within two minutes (REQ-TT-023-03)
LATE_AFTER = timedelta(minutes=2)


def _catch_up(row: ReportSchedule, now: datetime) -> tuple[datetime, bool, datetime]:
    """(due time to make, late, next due time): the latest due time not after `now`."""
    due = row.next_due_at
    skipped = False
    following = reports.next_due(
        row.frequency, row.weekday, row.day_of_month, row.hour, row.timezone, due
    )
    while following <= now:
        due, skipped = following, True
        following = reports.next_due(
            row.frequency, row.weekday, row.day_of_month, row.hour, row.timezone, due
        )
    return due, skipped or now - due > LATE_AFTER, following


async def tick() -> int:
    """Make every run that is due now; returns how many this call made. Each tick also deletes
    notifications older than 90 days (TT-059) and images without an owner (TT-071)."""
    made = 0
    async with SessionLocal() as db:
        await notifications.prune(db)
        await images.purge(db)  # a backstop: images whose task or idea went in a crash (TT-071)
        await images.sweep(db)  # files over an hour old that never got a row
        while True:
            now = clock.now()
            row = await db.scalar(
                select(ReportSchedule)
                .where(ReportSchedule.active.is_(True), ReportSchedule.next_due_at <= now)
                .order_by(ReportSchedule.next_due_at)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if row is None:
                return made
            due, late, row.next_due_at = _catch_up(row, now)
            await db.commit()  # the claim: other runners now see the next due time
            if await reports.make_run(db, row, due, late=late) is not None:
                made += 1


async def run_forever() -> None:
    """Tick every minute until cancelled (the api's lifespan cancels it on shutdown)."""
    while True:
        try:
            await tick()
        except asyncio.CancelledError:
            raise
        except Exception:  # one bad tick must not stop the reports
            log.exception("report runner tick failed")
        await asyncio.sleep(INTERVAL)


def start() -> asyncio.Task | None:
    """Start the loop in this process, unless TRACKER_SCHEDULER is "off"."""
    if settings.tracker_scheduler.strip().lower() == "off":
        return None
    return asyncio.create_task(run_forever(), name="report-runner")


async def stop(task: asyncio.Task | None) -> None:
    """Cancel the loop and wait briefly, so a reload or shutdown is never held up by it."""
    if task is None:
        return
    task.cancel()
    try:
        await asyncio.wait_for(task, timeout=1.0)
    except (asyncio.CancelledError, TimeoutError):
        pass
