"""Analytics lists as CSV (TT-022): one writer, and the same item lists as the drill-downs.

A file is UTF-8 with a byte order mark (so spreadsheets read accents), comma separated, CRLF line ends
and RFC 4180 quoting (the standard `csv` module), with ISO 8601 dates. Text that a spreadsheet would run
as a formula is prefixed with a quote; numbers the system writes itself are left alone.
"""

import csv
import io
import re
from datetime import date, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.services import analytics, audit, projects
from app.services.errors import Invalid
from app.services.principal import Principal

FORMULA_START = ("=", "+", "-", "@", "\t", "\r")


def _cell(value) -> str | int | float:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return value
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    text = str(value)
    return "'" + text if text.startswith(FORMULA_START) else text


def to_csv(header: list[str], rows) -> str:
    out = io.StringIO(newline="")
    writer = csv.writer(out, lineterminator="\r\n")
    writer.writerow(header)
    for row in rows:
        writer.writerow([_cell(v) for v in row])
    return "﻿" + out.getvalue()


HEADER = ["key", "title", "board", "column", "priority", "tags", "due_date", "when", "days"]


def _safe(part: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "-", part)


def file_name(key: str, kind: str, period: int, board, tag, day: date, extra=()) -> str:
    parts = [key, "analytics", kind, *[str(e) for e in extra if e is not None], f"{period}d"]
    parts += [str(p) for p in (board, tag) if p]
    return _safe("-".join(parts) + f"-{day.isoformat()}") + ".csv"


async def build_csv(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    kind: str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    week: str | None = None,
    column: int | None = None,
    actor: str | None = None,
    group: str | None = None,
    days: int | None = None,
    bucket: str | None = None,
    milestone: int | None = None,
    review: int | None = None,
    target: str | None = None,
) -> tuple[str, str, int]:
    """(file name, CSV text, project id) of one drill-down list, without recording anything.

    Used by the download below and by scheduled reports (TT-023), which keep their files."""
    if kind not in analytics.DRILL_KPIS:
        raise Invalid(f"unknown export {kind!r}: use one of {', '.join(analytics.DRILL_KPIS)}")
    ctx, items = await analytics.drill(
        db, principal, project_ref, kind, period=period, board=board, tag=tag, tz=tz,
        week=week, column=column, actor=actor, group=group, days=days, bucket=bucket,
        milestone=milestone, review=review, target=target,
    )  # fmt: skip
    rows = [
        [
            i.task.key,
            i.task.title,
            ctx.columns[i.task.column_id].board_name,
            ctx.column_name(i.column_id if i.column_id else i.task.column_id),
            i.task.priority,
            ", ".join(i.task.tags),
            i.task.due_date,
            i.at,
            analytics.item_days(ctx, kind, i),
        ]
        for i in items
    ]
    project = await projects.get_project(db, principal, ctx.project_id)
    extra = (group, days, bucket, milestone, review, target)
    name = file_name(project.key, kind, period, board, tag, ctx.today, extra)
    return name, to_csv(HEADER, rows), ctx.project_id


async def analytics_csv(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    kind: str,
    *,
    period: int = 30,
    board: int | str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    week: str | None = None,
    column: int | None = None,
    actor: str | None = None,
    group: str | None = None,
    days: int | None = None,
    bucket: str | None = None,
    milestone: int | None = None,
    review: int | None = None,
    target: str | None = None,
) -> tuple[str, str]:
    """(file name, CSV text) of one drill-down list; same access and rows as the page."""
    name, text, project_id = await build_csv(
        db, principal, project_ref, kind, period=period, board=board, tag=tag, tz=tz,
        week=week, column=column, actor=actor, group=group, days=days, bucket=bucket,
        milestone=milestone, review=review, target=target,
    )  # fmt: skip
    audit.security_event(
        db,
        "analytics",
        "analytics.exported",
        project_id,
        actor=principal,
        payload={
            "kind": kind, "period": period, "board": board, "tag": tag,
            "week": week, "column": column, "actor": actor,
        },
    )  # fmt: skip
    await db.commit()
    return name, text
