"""Scheduled analytics reports (TT-023, ADR-0008).

A project admin schedules a report of one Analytics tab (weekly or monthly, at an hour in a time
zone). The runner (`services/scheduler.py`) makes each run as the schedule's creator, so the same
access rules apply as on the page: a run keeps the tab's numbers as a JSON snapshot and the tab's
lists as CSV files (TT-022's builder), and the Reports tab lists them. Everything is decided here;
the routes and the runner only call these functions.
"""

import ipaddress
import socket
from datetime import UTC, datetime, time, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.config import settings
from app.models import MemberRole, Project, ProjectMembership, ReportRun, ReportSchedule, User
from app.services import analytics, audit, boards, clock, crypto, export, permissions, projects
from app.services.errors import Forbidden, Invalid, NotFound
from app.services.principal import Principal

# The lists each tab exports, as (kind, extra drill parameters). The same lists as the tab's Export
# menu (`OVERVIEW_EXPORTS`, `DATES_EXPORTS` in features/analytics/ExportMenu.tsx): keep them in step.
TAB_EXPORTS: dict[str, list[tuple[str, dict]]] = {
    "overview": [
        ("throughput", {}),
        ("created", {}),
        ("lead_time", {}),
        ("cycle_time", {}),
        ("wip", {}),
        ("blocked", {}),
        ("overdue", {}),
        ("oldest_open", {}),
        ("activity", {}),
        ("ideas", {}),
    ],
    "dates": [
        ("on_time", {}),
        ("late", {}),
        ("due_soon", {"days": 7}),
        ("due_soon", {"days": 14}),
        ("overdue_age", {"bucket": "1-7"}),
        ("overdue_age", {"bucket": "8-30"}),
        ("overdue_age", {"bucket": "31+"}),
        ("no_due", {}),
        ("planned", {}),
    ],
}
REASON_LIMIT = 300
WEBHOOK_TIMEOUT = 5.0  # seconds per try
WEBHOOK_RETRIES = 2
_transport: httpx.AsyncBaseTransport | None = None  # tests put a fake receiver here


# --- Access -------------------------------------------------------------------------------
async def _admin_project(db: AsyncSession, principal: Principal, ref: int | str) -> Project:
    """The project, if the person is one of its admins: 404 for outsiders, 403 for other roles."""
    project = await projects.get_project(db, principal, ref)
    await permissions.authorize(
        db, principal, project.id, "administer", missing=f"project {ref!r} not found"
    )
    return project


async def _schedule(db: AsyncSession, project: Project, schedule_id: int) -> ReportSchedule:
    row = await db.get(ReportSchedule, schedule_id)
    if row is None or row.project_id != project.id:
        raise NotFound(f"report schedule {schedule_id} not found")
    return row


# --- When ---------------------------------------------------------------------------------
def next_due(
    frequency: str, weekday: int | None, day: int | None, hour: int, tz: str, after: datetime
) -> datetime:
    """The first due moment strictly after `after`, as UTC. The hour is read in the schedule's time
    zone on each day, so a run stays at 09:00 local across daylight-saving changes; an hour that a
    change skips falls on the next real local time."""
    zone = ZoneInfo(tz)
    start = after.astimezone(zone).date()
    for offset in range(64):
        day_ = start + timedelta(days=offset)
        if frequency == "weekly" and day_.isoweekday() != weekday:
            continue
        if frequency == "monthly" and day_.day != day:
            continue
        due = datetime.combine(day_, time(hour), tzinfo=zone).astimezone(UTC)
        if due > after:
            return due
    raise Invalid("no due moment in the next two months")  # unreachable with valid rules


def _check_rules(frequency: str, weekday: int | None, day: int | None, tz: str, tab: str) -> None:
    if frequency == "weekly" and (weekday is None or day is not None):
        raise Invalid("a weekly report needs a weekday (1 Monday to 7 Sunday) and no day of month")
    if frequency == "monthly" and (day is None or weekday is not None):
        raise Invalid("a monthly report needs a day of month (1 to 28) and no weekday")
    try:
        ZoneInfo(tz)
    except (KeyError, ValueError, OSError) as exc:
        raise Invalid(f"unknown time zone {tz!r}") from exc
    if tab not in TAB_EXPORTS:
        raise Invalid(f"tab must be one of {', '.join(TAB_EXPORTS)}")


async def _check_filters(db: AsyncSession, project: Project, f: schemas.ReportFilters, tz: str):
    analytics._filters(f.period, f.board, f.tag, tz)  # period and time zone, same rules as the page
    if f.board is not None:
        await boards.get_board_row(db, project.id, f.board)


# --- Output -------------------------------------------------------------------------------
def _mask(url: str | None) -> str | None:
    if not url:
        return None
    scheme, _, rest = url.partition("://")
    return f"{scheme}://{rest.split('/', 1)[0]}/…"


async def _out(db: AsyncSession, row: ReportSchedule) -> schemas.ReportScheduleOut:
    owner = await db.get(User, row.created_by)
    return schemas.ReportScheduleOut(
        id=row.id,
        project_id=row.project_id,
        name=row.name,
        frequency=row.frequency,
        weekday=row.weekday,
        day_of_month=row.day_of_month,
        hour=row.hour,
        timezone=row.timezone,
        tab=row.tab,
        filters=schemas.ReportFilters(**row.filters),
        retention=row.retention,
        webhook=_mask(webhook_url(row)),
        active=row.active,
        paused_reason=row.paused_reason,
        next_due_at=row.next_due_at,
        owner=owner.username if owner else "",
    )


def webhook_url(row: ReportSchedule) -> str | None:
    return crypto.decrypt(row.webhook_url_encrypted) if row.webhook_url_encrypted else None


# --- Webhooks -----------------------------------------------------------------------------
def _resolve(host: str) -> list[str]:
    """The addresses a host name resolves to (a function, so tests can fake it)."""
    return [info[4][0] for info in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)]


def _blocked(address: str) -> bool:
    ip = ipaddress.ip_address(address.split("%", 1)[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return (
        ip.is_loopback
        or ip.is_private
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_unspecified
        or ip.is_reserved
    )


def check_webhook(url: str) -> None:
    """Refuse anything but https to a public address (REQ-TT-023-11). Called when a URL is saved
    and again before each call, since a name can start resolving elsewhere. Messages never repeat
    the URL: it often carries a secret token."""
    parts = urlsplit(url.strip())
    if parts.scheme != "https" or not parts.hostname:
        raise Invalid("a webhook must be an https:// URL")
    if parts.username or parts.password:
        raise Invalid("a webhook URL must not carry a user name or password")
    host = parts.hostname
    try:
        addresses = [str(ipaddress.ip_address(host))]
    except ValueError:
        try:
            addresses = _resolve(host)
        except OSError as exc:
            raise Invalid("the webhook's host name does not resolve") from exc
    if not addresses or any(_blocked(a) for a in addresses):
        raise Invalid(
            "a webhook must reach a public address, not this machine or a private network"
        )


def _set_webhook(row: ReportSchedule, url: str | None) -> None:
    if url is None or not url.strip():
        row.webhook_url_encrypted = None
        return
    check_webhook(url)
    row.webhook_url_encrypted = crypto.encrypt(url.strip())


def _run_out(run: ReportRun, schedule: ReportSchedule) -> schemas.ReportRunOut:
    return schemas.ReportRunOut(
        id=run.id,
        schedule_id=run.schedule_id,
        schedule_name=schedule.name,
        tab=schedule.tab,
        due_at=run.due_at,
        made_at=run.made_at,
        status=run.status,
        reason=run.reason,
        files=sorted(run.files),
        webhook_status=run.webhook_status,
    )


# --- Schedules ----------------------------------------------------------------------------
async def list_schedules(
    db: AsyncSession, principal: Principal, ref: int | str
) -> list[schemas.ReportScheduleOut]:
    project = await _admin_project(db, principal, ref)
    rows = await db.scalars(
        select(ReportSchedule)
        .where(ReportSchedule.project_id == project.id)
        .order_by(ReportSchedule.id)
    )
    return [await _out(db, r) for r in rows]


async def create_schedule(
    db: AsyncSession, principal: Principal, ref: int | str, data: schemas.ReportScheduleIn
) -> schemas.ReportScheduleOut:
    project = await _admin_project(db, principal, ref)
    _check_rules(data.frequency, data.weekday, data.day_of_month, data.timezone, data.tab)
    await _check_filters(db, project, data.filters, data.timezone)
    row = ReportSchedule(
        project_id=project.id,
        created_by=principal.user_id,
        name=data.name.strip(),
        frequency=data.frequency,
        weekday=data.weekday,
        day_of_month=data.day_of_month,
        hour=data.hour,
        timezone=data.timezone,
        tab=data.tab,
        filters=data.filters.model_dump(),
        retention=data.retention,
        active=data.active,
        next_due_at=next_due(
            data.frequency, data.weekday, data.day_of_month, data.hour, data.timezone, clock.now()
        ),
    )
    _set_webhook(row, data.webhook_url)
    db.add(row)
    await db.flush()
    audit.security_event(
        db, "report", "report.schedule_created", row.id, actor=principal,
        payload={"project_id": project.id, "tab": row.tab},
    )  # fmt: skip
    await db.commit()
    return await _out(db, row)


async def update_schedule(
    db: AsyncSession,
    principal: Principal,
    ref: int | str,
    schedule_id: int,
    data: schemas.ReportScheduleUpdate,
) -> schemas.ReportScheduleOut:
    project = await _admin_project(db, principal, ref)
    row = await _schedule(db, project, schedule_id)
    changes = data.model_dump(exclude_unset=True)
    if "webhook_url" in changes:
        _set_webhook(row, changes.pop("webhook_url"))
        changes["webhook"] = True  # recorded by name only
    if "filters" in changes and changes["filters"] is not None:
        changes["filters"] = data.filters.model_dump()
    for key, value in changes.items():
        if key == "webhook":
            continue
        if value is not None or key in ("weekday", "day_of_month"):
            setattr(row, key, value)
    _check_rules(row.frequency, row.weekday, row.day_of_month, row.timezone, row.tab)
    await _check_filters(db, project, schemas.ReportFilters(**row.filters), row.timezone)
    if row.active and changes.get("active") is True:
        row.paused_reason = None
    row.next_due_at = next_due(
        row.frequency, row.weekday, row.day_of_month, row.hour, row.timezone, clock.now()
    )
    audit.security_event(
        db, "report", "report.schedule_updated", row.id, actor=principal,
        payload={"project_id": project.id, "changed": sorted(changes)},
    )  # fmt: skip
    await db.commit()
    return await _out(db, row)


async def delete_schedule(
    db: AsyncSession, principal: Principal, ref: int | str, schedule_id: int
) -> None:
    project = await _admin_project(db, principal, ref)
    row = await _schedule(db, project, schedule_id)
    await db.delete(row)
    audit.security_event(
        db, "report", "report.schedule_deleted", schedule_id, actor=principal,
        payload={"project_id": project.id},
    )  # fmt: skip
    await db.commit()


# --- Runs ---------------------------------------------------------------------------------
def _owner(user: User) -> Principal:
    return Principal(user_id=user.id, username=user.username, app_role=user.app_role, channel="api")


async def _owner_may_run(
    db: AsyncSession, schedule: ReportSchedule
) -> tuple[User | None, str | None]:
    """The schedule's creator, or why the run cannot act as them."""
    user = await db.get(User, schedule.created_by)
    if user is None or user.disabled_at is not None:
        return None, "the person who scheduled this report is disabled"
    role = await db.scalar(
        select(ProjectMembership.role).where(
            ProjectMembership.project_id == schedule.project_id,
            ProjectMembership.user_id == user.id,
        )
    )
    if role != MemberRole.admin.value:
        return None, "the person who scheduled this report is no longer a project admin"
    return user, None


async def _contents(db: AsyncSession, schedule: ReportSchedule, who: Principal, now: datetime):
    """The tab's numbers and CSV files, computed as `who` with the schedule's filters."""
    f = schemas.ReportFilters(**schedule.filters)
    kpis = await analytics.kpis(
        db,
        who,
        schedule.project_id,
        period=f.period,
        board=f.board,
        tag=f.tag,
        tz=schedule.timezone,
    )
    files: dict[str, str] = {}
    for kind, extra in TAB_EXPORTS[schedule.tab]:
        name, text, _ = await export.build_csv(
            db, who, schedule.project_id, kind, period=f.period, board=f.board, tag=f.tag,
            tz=schedule.timezone, **extra,
        )  # fmt: skip
        files[name] = text
    snapshot = {
        "tab": schedule.tab,
        "filters": f.model_dump(),
        "tz": schedule.timezone,
        "computed_at": now.isoformat(),
        "kpis": kpis.model_dump(mode="json"),
    }
    return snapshot, files


async def make_run(
    db: AsyncSession, schedule: ReportSchedule, due_at: datetime, *, late: bool = False
) -> ReportRun | None:
    """Make one run of a schedule for `due_at`. None when another runner already made it."""
    now = clock.now()
    user, why = await _owner_may_run(db, schedule)
    run = ReportRun(schedule_id=schedule.id, due_at=due_at, made_at=now, files={})
    if user is None:
        # Never act on someone else's behalf: stop until a project admin turns it on again.
        run.status, run.reason = "failed", why
        schedule.active, schedule.paused_reason = False, why
    else:
        try:
            run.snapshot, run.files = await _contents(db, schedule, _owner(user), now)
            run.status = "late" if late else "ok"
        except (Invalid, NotFound, Forbidden) as exc:
            run.status, run.reason = "failed", str(exc)[:REASON_LIMIT]
    db.add(run)
    try:
        await db.flush()
    except IntegrityError:  # the same (schedule, due time) was made by another runner
        await db.rollback()
        return None
    await _keep_newest(db, schedule)
    await db.commit()
    if run.status != "failed" and schedule.webhook_url_encrypted:
        run.webhook_status = await _call_webhook(db, schedule, run)
        await db.commit()
    return run


def _headline(kpis: dict) -> dict:
    """3 to 5 numbers for the webhook: counts only, nothing about tasks or people."""
    return {
        "done": kpis["throughput"]["total"],
        "completion_rate": kpis["completion"]["rate"],
        "open": kpis["wip"]["total"],
        "blocked": kpis["blocked"]["count"],
        "overdue": kpis["overdue"]["count"],
    }


async def _call_webhook(db: AsyncSession, schedule: ReportSchedule, run: ReportRun) -> str:
    """POST a short summary and a link (REQ-TT-023-12); returns the result kept on the run."""
    url = webhook_url(schedule)
    try:
        check_webhook(url)  # again: the name may resolve somewhere else by now
    except Invalid:
        return _webhook_failed(db, schedule, run, "refused")
    project = await db.get(Project, schedule.project_id)
    body = {
        "project": project.name,
        "schedule": schedule.name,
        "tab": schedule.tab,
        "filters": run.snapshot["filters"],
        "made_at": run.made_at.isoformat(),
        "numbers": _headline(run.snapshot["kpis"]),
        "link": f"{settings.tracker_public_url.rstrip('/')}/p/{project.slug}/analytics/reports/{run.id}",
    }
    result = "error"
    async with httpx.AsyncClient(
        timeout=WEBHOOK_TIMEOUT, follow_redirects=False, transport=_transport
    ) as http:
        for _ in range(1 + WEBHOOK_RETRIES):
            try:
                response = await http.post(url, json=body)
            except httpx.TimeoutException:
                result = "timeout"
                continue
            except httpx.HTTPError:
                result = "error"
                continue
            if response.is_success:
                return str(response.status_code)
            result = f"HTTP {response.status_code}"
            if response.status_code < 500:
                break  # a refusal will not change on a retry
    return _webhook_failed(db, schedule, run, result)


def _webhook_failed(db: AsyncSession, schedule: ReportSchedule, run: ReportRun, result: str) -> str:
    audit.security_event(
        db, "report", "report.webhook_failed", schedule.id,
        payload={"project_id": schedule.project_id, "run_id": run.id, "result": result},
    )  # fmt: skip
    return result


async def _keep_newest(db: AsyncSession, schedule: ReportSchedule) -> None:
    """Delete the runs beyond the schedule's retention, oldest first (their files go with them)."""
    keep = select(ReportRun.id).where(ReportRun.schedule_id == schedule.id)
    keep = keep.order_by(ReportRun.made_at.desc(), ReportRun.id.desc()).limit(schedule.retention)
    await db.execute(
        delete(ReportRun).where(ReportRun.schedule_id == schedule.id, ReportRun.id.not_in(keep))
    )


async def run_now(
    db: AsyncSession, principal: Principal, ref: int | str, schedule_id: int
) -> schemas.ReportRunOut:
    """A run made at once by a project admin, to try a schedule (it counts like any other run)."""
    project = await _admin_project(db, principal, ref)
    schedule = await _schedule(db, project, schedule_id)
    due = clock.now().replace(microsecond=0)
    run = await make_run(db, schedule, due)
    if run is None:
        raise Invalid("a run for this moment already exists; try again in a second")
    return _run_out(run, schedule)


async def list_runs(
    db: AsyncSession, principal: Principal, ref: int | str, schedule_id: int | None = None
) -> list[schemas.ReportRunOut]:
    project = await _admin_project(db, principal, ref)
    query = (
        select(ReportRun, ReportSchedule)
        .join(ReportSchedule, ReportSchedule.id == ReportRun.schedule_id)
        .where(ReportSchedule.project_id == project.id)
        .order_by(ReportRun.made_at.desc(), ReportRun.id.desc())
    )
    if schedule_id is not None:
        query = query.where(ReportRun.schedule_id == schedule_id)
    return [_run_out(run, schedule) for run, schedule in (await db.execute(query)).all()]


async def _run(db: AsyncSession, project: Project, run_id: int) -> tuple[ReportRun, ReportSchedule]:
    row = (
        await db.execute(
            select(ReportRun, ReportSchedule)
            .join(ReportSchedule, ReportSchedule.id == ReportRun.schedule_id)
            .where(ReportRun.id == run_id, ReportSchedule.project_id == project.id)
        )
    ).first()
    if row is None:
        raise NotFound(f"report run {run_id} not found")
    return row[0], row[1]


async def get_run(
    db: AsyncSession, principal: Principal, ref: int | str, run_id: int
) -> schemas.ReportRunDetail:
    project = await _admin_project(db, principal, ref)
    run, schedule = await _run(db, project, run_id)
    return schemas.ReportRunDetail(**_run_out(run, schedule).model_dump(), snapshot=run.snapshot)


async def run_file(
    db: AsyncSession, principal: Principal, ref: int | str, run_id: int, name: str
) -> str:
    project = await _admin_project(db, principal, ref)
    run, _ = await _run(db, project, run_id)
    if name not in run.files:
        raise NotFound(f"file {name!r} not found in this run")
    return run.files[name]
