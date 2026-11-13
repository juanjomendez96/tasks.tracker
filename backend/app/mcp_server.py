"""MCP server exposing the board to Claude. Thin wrappers over app.services (actor='claude')."""

import contextvars
import functools
import json
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import BaseModel
from pydantic.json_schema import SkipJsonSchema
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.config import settings as app_settings
from app.db import SessionLocal
from app.models import (
    Column,
    FieldApplies,
    FieldType,
    IdeaStatus,
    LinkKind,
    Priority,
    SessionRelation,
    Source,
)
from app.services import (
    activity,
    analytics,
    boards,
    canvas,
    comments,
    export,
    fields,
    forecast,
    home,
    ideas,
    images,
    links,
    milestones,
    my_work,
    notifications,
    people,
    projects,
    reports,
    roadmap,
    sessions,
    tags,
    tasks,
    tokens,
    views,
)
from app.services.boards import get_board_row as _board_row
from app.services.boards import reorder_boards as _reorder_boards
from app.services.errors import Forbidden, Invalid, NotFound, Unauthenticated
from app.services.principal import Principal

# Who is calling: set by BearerAuth from the personal token of the request.
current_principal: contextvars.ContextVar[Principal | None] = contextvars.ContextVar(
    "current_principal", default=None
)

mcp = MCPServer(
    "tasks-tracker",
    instructions=(
        "Kanban for the user's projects, tasks and ideas, plus a log of Claude sessions. "
        "A project has several boards; a board has columns; tasks live in columns. Call get_board "
        "first to see current work and which custom fields exist. Projects and boards are "
        "addressed by slug or id (board defaults to the project's first), columns by name "
        "(e.g. 'In Progress'). Ideas always belong to a project and are promoted onto a board. "
        "At the start of a working session call start_session; log progress with "
        "log_session_note and finish with end_session. Prefer updating an existing task over "
        "creating a duplicate: search_tasks first."
    ),
)


def tool(fn):
    """Register an MCP tool, surfacing domain errors to Claude with their real message.

    The SDK hides unexpected exceptions behind a generic "Error executing tool"; ToolError
    messages are passed through, so Claude learns e.g. that a project slug was wrong.
    (pydantic's ValidationError is a ValueError, so bad inputs are covered too.)
    """

    @functools.wraps(fn)
    async def wrapper(*args, **kwargs):
        try:
            return await fn(*args, **kwargs)
        except (NotFound, Invalid, Forbidden, Unauthenticated, ValueError) as exc:
            raise ToolError(str(exc)) from exc

    return mcp.tool()(wrapper)


def _principal() -> Principal:
    who = current_principal.get()
    if who is None:
        raise ToolError("not signed in: send a personal API token")
    return who


def _dump(schema: type[BaseModel], row) -> dict:
    return schema.model_validate(row).model_dump(mode="json")


def _task(t) -> dict:
    return _dump(schemas.TaskOut, t)


def _given(**values) -> dict:
    """Only the arguments Claude actually passed (None means "leave unchanged")."""
    return {k: v for k, v in values.items() if v is not None}


def _confirmed(confirm: bool, what: str) -> None:
    """Structure deletes need an explicit confirm=true (TT-030, D1)."""
    if not confirm:
        raise ToolError(f"deleting {what} cannot be undone: pass confirm=true to delete it")


def _day(value: str) -> datetime:
    return datetime.combine(date.fromisoformat(value), time.min, tzinfo=UTC)


async def _project_id(db: AsyncSession, who: Principal, project: str | None) -> int | None:
    """Resolve an optional project slug or id to its id."""
    return (await projects.get_project(db, who, project)).id if project else None


async def _board(db: AsyncSession, who: Principal, project: str, board: str | None):
    """(project, board) rows; board=None → the project's first board."""
    proj = await projects.get_project(db, who, project)
    return proj, await boards.get_board_row(db, proj.id, board)


# --- Projects & boards -------------------------------------------------------
@tool
async def list_projects(archived: bool = False) -> list[dict]:
    """List active projects (id, slug, name, description); `archived=true` adds archived ones."""
    principal = _principal()
    async with SessionLocal() as db:
        rows = await projects.list_projects(db, principal, include_archived=archived)
        return [_dump(schemas.ProjectOut, p) for p in rows]


@tool
async def get_board(project: str, board: str | None = None) -> dict:
    """A board with its columns and tasks, the project's boards and its custom field definitions.

    `project` and `board` are slug or id; board defaults to the project's first board.
    Task `fields` hold custom field values keyed by field key.

    `board.rules` are the board's column rules (TT-056), keyed by rule, each with the column ids it
    applies to and its value. Nobody can override them, Claude included; only people turn them off.
    Each task's `refused` maps the column ids it may not enter now (for you) to the reasons.
    """
    principal = _principal()
    async with SessionLocal() as db:
        view = await boards.board_view(db, principal, project, board)
        return {
            "project": _dump(schemas.ProjectOut, view["project"]),
            "boards": [_dump(schemas.BoardOut, b) for b in view["boards"]],
            "board": _dump(schemas.BoardOut, view["board"]),
            "fields": [_dump(schemas.FieldOut, f) for f in view["fields"]],
            "columns": [
                {
                    "id": c.id,
                    "name": c.name,
                    "color": c.color,
                    "is_done": c.is_done,
                    "wip_limit": c.wip_limit,
                    "tasks": [_task(t) for t in c.tasks],
                }
                for c in view["columns"]
            ],
        }


@tool
async def create_project(name: str, description: str = "", first_admin: str | None = None) -> dict:
    """Create a project with one board ("Board") and the default columns (application admins only).

    `first_admin` is the username of its first project admin; without it the project has no
    members, and an application admin adds them from the Users page.
    """
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.create_project(
            db,
            principal,
            schemas.ProjectCreate(
                name=name,
                description=description,
                first_admin_username=first_admin,
            ),
        )
        return _dump(schemas.ProjectOut, proj)


@tool
async def update_project(
    project: str,
    name: str | None = None,
    description: str | None = None,
    color: str | None = None,
    priority_colors: dict[Priority, str] | None = None,
    key: str | None = None,
    icon: str | None = None,
    archived: bool | None = None,
    people_metrics: bool | None = None,
) -> dict:
    """Change a project's name, description, accent colour (#rrggbb) or priority colours.

    `key` is the task key prefix (e.g. "TT"; renaming it renames every task key). `archived`
    hides or shows the project. `people_metrics` turns the Analytics People tab on or off.
    Settings you do not pass keep their values. Project admins only.
    """
    settings = _given(priority_colors=priority_colors or None, people_metrics=people_metrics)
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        data = schemas.ProjectUpdate(
            **_given(
                name=name,
                description=description,
                color=color,
                key=key,
                icon=icon,
                archived=archived,
                settings=settings or None,
            )
        )
        return _dump(
            schemas.ProjectOut, await projects.update_project(db, principal, proj.id, data)
        )


@tool
async def list_boards(project: str | None = None) -> list[dict]:
    """List a project's boards in order; without `project`, the boards of every project you see."""
    principal = _principal()
    async with SessionLocal() as db:
        if project is None:
            found = await boards.list_all_boards(db, principal)
        else:
            proj = await projects.get_project(db, principal, project)
            found = await boards.list_boards(db, principal, proj.id)
        return [_dump(schemas.BoardOut, b) for b in found]


@tool
async def get_project_activity(project: str, limit: int = 100) -> list[dict]:
    """A project's latest activity, newest first: who changed what (tasks, boards, fields...)."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        found = await activity.list_project_activity(db, principal, proj.id, limit)
        return [a.model_dump(mode="json") for a in found]


@tool
async def create_board(
    project: str, name: str, copy_columns_from: str | None = None, color: str | None = None
) -> dict:
    """Add a board to a project. It gets the default columns, or a copy of another board's."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        source_id = None
        if copy_columns_from:
            source_id = (await boards.get_board_row(db, proj.id, copy_columns_from)).id
        board = await boards.create_board(
            db,
            principal,
            proj.id,
            schemas.BoardCreate(name=name, color=color, copy_columns_from=source_id),
        )
        return _dump(schemas.BoardOut, board)


@tool
async def update_board(
    project: str, board: str, name: str | None = None, color: str | None = None
) -> dict:
    """Rename or recolour a board (project admins). Only the values you pass change."""
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        data = schemas.BoardUpdate(**_given(name=name, color=color))
        return _dump(schemas.BoardOut, await boards.update_board(db, principal, brd.id, data))


@tool
async def reorder_boards(project: str, boards: list[str]) -> list[dict]:
    """Put a project's boards in this order: every board's slug or id, once (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        ids = [(await _board_row(db, proj.id, ref)).id for ref in boards]
        found = await _reorder_boards(db, principal, proj.id, ids)
        return [_dump(schemas.BoardOut, b) for b in found]


@tool
async def reorder_columns(project: str, columns: list[str], board: str | None = None) -> list[dict]:
    """Put a board's columns in this order: every column's name or id, once (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        ids = [(await boards.resolve_column(db, brd.id, ref)).id for ref in columns]
        found = await boards.reorder_columns(db, principal, brd.id, ids)
        return [_dump(schemas.ColumnOut, c) for c in found]


@tool
async def delete_board(
    project: str,
    board: str,
    confirm: bool = False,
    move_to: str | None = None,
    delete_tasks: bool = False,
) -> dict:
    """Delete a board (project admins). Needs `confirm=true`; there is no undo.

    A board with tasks is refused unless they move (`move_to`: another board's slug or id) or
    are deleted with it (`delete_tasks=true`), never both. The project's only board cannot go.
    """
    _confirmed(confirm, f"board {board!r}")
    principal = _principal()
    async with SessionLocal() as db:
        proj, brd = await _board(db, principal, project, board)
        target = (await boards.get_board_row(db, proj.id, move_to)).id if move_to else None
        await boards.delete_board(db, principal, brd.id, target, delete_tasks)
        return {"deleted": brd.slug}


@tool
async def delete_column(
    project: str,
    column: str,
    confirm: bool = False,
    board: str | None = None,
    move_to: str | None = None,
) -> dict:
    """Delete a column (project admins). Needs `confirm=true`; there is no undo.

    A column with tasks is refused unless they move to another column of the same board
    (`move_to`: its name or id).
    """
    _confirmed(confirm, f"column {column!r}")
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        col = await boards.resolve_column(db, brd.id, column)
        target = (await boards.resolve_column(db, brd.id, move_to)).id if move_to else None
        await boards.delete_column(db, principal, col.id, target)
        return {"deleted": col.name}


@tool
async def add_column(
    project: str,
    name: str,
    board: str | None = None,
    color: str | None = None,
    wip_limit: int | None = None,
    is_done: bool = False,
) -> dict:
    """Add a column at the end of a board."""
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        data = schemas.ColumnCreate(name=name, color=color, wip_limit=wip_limit, is_done=is_done)
        return _dump(schemas.ColumnOut, await boards.add_column(db, principal, brd.id, data))


@tool
async def update_column(
    project: str,
    column: str,
    board: str | None = None,
    name: str | None = None,
    color: str | None = None,
    wip_limit: int | None = None,
    is_done: bool | None = None,
) -> dict:
    """Rename or restyle a column (found by name or id). Only the values you pass change."""
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        col = await boards.resolve_column(db, brd.id, column)
        data = schemas.ColumnUpdate(
            **_given(name=name, color=color, wip_limit=wip_limit, is_done=is_done)
        )
        return _dump(schemas.ColumnOut, await boards.update_column(db, principal, col.id, data))


@tool
async def define_field(
    project: str,
    label: str,
    type: FieldType,
    options: list[str] | None = None,
    show_on_card: bool = False,
    applies_to: FieldApplies = FieldApplies.tasks,
) -> dict:
    """Define a custom field for a project (shared by all its boards).

    type: text | number | select | date | checkbox | url. `options` are required for select.
    applies_to: tasks (default) | ideas | both. The field key (used in the `fields` of tasks and
    ideas) is derived from the label, e.g. "Skill" -> "skill".
    """
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        data = schemas.FieldCreate(
            label=label,
            type=type,
            options=[schemas.FieldOption(value=o) for o in options or []],
            show_on_card=show_on_card,
            applies_to=applies_to,
        )
        return _dump(schemas.FieldOut, await fields.create_field(db, principal, proj.id, data))


@tool
async def list_fields(project: str) -> list[dict]:
    """A project's custom field definitions (key, label, type, options, show_on_card, applies_to)."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        return [
            _dump(schemas.FieldOut, f) for f in await fields.list_fields(db, principal, proj.id)
        ]


@tool
async def update_field(
    project: str,
    field: str,
    label: str | None = None,
    options: list[str] | None = None,
    show_on_card: bool | None = None,
    position: float | None = None,
    applies_to: FieldApplies | None = None,
) -> dict:
    """Change a custom field (found by key or id) of a project (project admins).

    Only the values you pass change; `options` replaces the whole list of a select field.
    `position` orders the fields (lower first). The key stays the same. `applies_to` (tasks |
    ideas | both) removes the field's stored values from whatever it no longer covers.
    """
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        found = await fields.resolve(db, principal, proj.id, field)
        choices = [schemas.FieldOption(value=o) for o in options] if options is not None else None
        data = schemas.FieldUpdate(
            **_given(
                label=label,
                options=choices,
                show_on_card=show_on_card,
                position=position,
                applies_to=applies_to,
            )
        )
        return _dump(schemas.FieldOut, await fields.update_field(db, principal, found.id, data))


@tool
async def delete_field(project: str, field: str, confirm: bool = False) -> dict:
    """Delete a custom field and its values on every task (project admins). Needs
    `confirm=true`; there is no undo."""
    _confirmed(confirm, f"field {field!r} and its values")
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        found = await fields.resolve(db, principal, proj.id, field)
        await fields.delete_field(db, principal, found.id)
        return {"deleted": found.key}


@tool
async def list_tags(project: str) -> list[dict]:
    """A project's tags with their colour (or null) and how many tasks use each."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        found = await tags.list_tags_for(db, principal, proj.id)
        return [schemas.TagOut.model_validate(t).model_dump(mode="json") for t in found]


@tool
async def clear_tag_color(project: str, tag: str) -> dict:
    """Remove a tag's colour in a project (project admins). Tasks keep the tag."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        await tags.clear_color(db, principal, proj.id, tag)
        return {"cleared": tag}


# --- Saved views -------------------------------------------------------------
@tool
async def list_views(project: str, board: str | None = None) -> list[dict]:
    """A board's saved views (the filter tabs above the board)."""
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        return [_dump(schemas.ViewOut, v) for v in await views.list_views(db, principal, brd.id)]


@tool
async def create_view(
    project: str, name: str, filters: dict | None = None, board: str | None = None
) -> dict:
    """Save a filter view on a board (editors and above).

    `filters` is the board's filter object, as the UI stores it, e.g.
    {"q": "login", "tags": ["api"], "priority": ["urgent"]}.
    """
    principal = _principal()
    async with SessionLocal() as db:
        _, brd = await _board(db, principal, project, board)
        data = schemas.ViewCreate(name=name, filters=filters or {})
        return _dump(schemas.ViewOut, await views.create_view(db, principal, brd.id, data))


@tool
async def update_view(view_id: int, name: str | None = None, filters: dict | None = None) -> dict:
    """Rename a saved view or replace its filters (editors and above)."""
    principal = _principal()
    async with SessionLocal() as db:
        data = schemas.ViewUpdate(**_given(name=name, filters=filters))
        return _dump(schemas.ViewOut, await views.update_view(db, principal, view_id, data))


@tool
async def delete_view(view_id: int) -> dict:
    """Delete a saved view (editors and above). The board's tasks do not change."""
    principal = _principal()
    async with SessionLocal() as db:
        await views.delete_view(db, principal, view_id)
        return {"deleted": view_id}


@tool
async def set_tag_color(project: str, tag: str, color: str) -> dict:
    """Give a tag a colour (#rrggbb) within a project."""
    principal = _principal()
    async with SessionLocal() as db:
        proj = await projects.get_project(db, principal, project)
        return await tags.set_color(db, principal, proj.id, tag, schemas.TagColorIn(color=color))


@tool
async def get_kpis(
    project: str,
    board: str | None = None,
    days: int = 30,
    tag: str | None = None,
    tz: str = "UTC",
) -> dict:
    """The project's flow KPIs, the same numbers as its Analytics page (project admins only).

    Throughput and created vs completed per week, lead and cycle time (median and 85th
    percentile, in days), work in progress against column limits, blocked and overdue tasks,
    the oldest open tasks, Claude's share of the work, and the ideas funnel.
    `days` is 7, 30, 90, 180 or 365; `board` (slug or id) and `tag` narrow the tasks; `tz` is an IANA
    name such as "Europe/Madrid" and decides local days and the Monday-based weeks.
    """
    principal = _principal()
    async with SessionLocal() as db:
        result = await analytics.kpis(
            db, principal, project, period=days, board=board, tag=tag, tz=tz
        )
        return result.model_dump(mode="json")


@tool
async def get_flow(
    project: str,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    review: int | None = None,
) -> dict:
    """The Analytics Flow tab: time per column, flow efficiency, tasks sent back (project admins).

    `period` is 7, 30, 90, 180 or 365 days; `review` is the review column's id (else the column
    named Review). Same filters as get_kpis.
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await analytics.flow(
            db, principal, project, period=period, board=board, tag=tag, tz=tz, review=review
        )
        return found.model_dump(mode="json")


@tool
async def get_blockers(
    project: str,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
) -> dict:
    """The Analytics Blockers tab: time spent blocked, blocked tasks per week, top blockers
    (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await analytics.blockers(
            db, principal, project, period=period, board=board, tag=tag, tz=tz
        )
        return found.model_dump(mode="json")


@tool
async def get_forecast(
    project: str,
    target: str | None = None,
    by: str | None = None,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
) -> dict:
    """When the open tasks of a target are likely done, from a Monte Carlo walk over the last
    42 days of throughput (project admins).

    `target` is "open" (the default: open tasks under the board and tag filters) or
    "milestone:<id>"; `by` (YYYY-MM-DD) also answers "how many by that date".
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await forecast.forecast(
            db, principal, project, target=target, by=by, board=board, tag=tag, tz=tz
        )
        return found.model_dump(mode="json")


@tool
async def get_milestone_forecasts(
    project: str, board: str | None = None, tag: str | None = None, tz: str = "UTC"
) -> list[dict]:
    """The 85 % forecast date of every milestone against its target date (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await forecast.milestone_forecasts(
            db, principal, project, board=board, tag=tag, tz=tz
        )
        return [f.model_dump(mode="json") for f in found]


@tool
async def get_people(
    project: str,
    period: int = 30,
    board: str | None = None,
    tag: str | None = None,
    tz: str = "UTC",
    review: int | None = None,
) -> dict:
    """The Analytics People tab: done, in progress and reviews per person (Claude last).

    Project admins only: anyone else gets "not found". Not available when the project turned
    people metrics off.
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await people.people(
            db, principal, project, period=period, board=board, tag=tag, tz=tz, review=review
        )
        return found.model_dump(mode="json")


@tool
async def get_kpi_tasks(
    project: str,
    kpi: str,
    period: int = 30,
    board: str | None = None,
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
    person: str | None = None,
) -> list[dict]:
    """The tasks behind one Analytics number (the page's drill-down), e.g. kpi "throughput".

    `week` is the Monday of a weekly point; `column` (id) for wip; `actor` (claude or user) for
    created and activity; `group` (board:<slug>, tag:<name>, priority:<p>) for done_by; `days`
    (7 or 14) for due_soon; `bucket` (1-7, 8-30, 31+) for overdue_age; `milestone` (id);
    `target` (open or milestone:<id>) for the forecast lists; `person` (a user id or "claude")
    for the People tab lists. Project admins only: anyone else gets "not found".
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await analytics.tasks_for(
            db, principal, project, kpi, period=period, board=board, tag=tag, tz=tz, week=week,
            column=column, actor=actor, group=group, days=days, bucket=bucket,
            milestone=milestone, review=review, target=target, person=person,
        )  # fmt: skip
        return [row.model_dump(mode="json") for row in found]


@tool
async def export_analytics_csv(
    project: str,
    kind: str,
    period: int = 30,
    board: str | None = None,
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
) -> dict:
    """One Analytics list as CSV text, the same file as the page's export (project admins).

    `kind` is a drill-down list (as get_kpi_tasks `kpi`); the other arguments are the same.
    Returns {"file_name", "csv"}. Each export is recorded as a security event, as in the UI.
    """
    principal = _principal()
    async with SessionLocal() as db:
        name, text = await export.analytics_csv(
            db, principal, project, kind, period=period, board=board, tag=tag, tz=tz, week=week,
            column=column, actor=actor, group=group, days=days, bucket=bucket,
            milestone=milestone, review=review, target=target,
        )  # fmt: skip
        return {"file_name": name, "csv": text}


# --- Scheduled reports -------------------------------------------------------
@tool
async def list_report_schedules(project: str) -> list[dict]:
    """A project's scheduled Analytics reports (project admins). Webhooks show as scheme and
    host only."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await reports.list_schedules(db, principal, project)
        return [s.model_dump(mode="json") for s in found]


@tool
async def create_report_schedule(
    project: str,
    name: str,
    frequency: str,
    hour: int,
    timezone: str,
    tab: str,
    weekday: int | None = None,
    day_of_month: int | None = None,
    filters: dict | None = None,
    retention: int = 12,
    active: bool = True,
) -> dict:
    """Schedule an Analytics report of a tab (project admins). Runs act as you.

    `frequency` is weekly (with `weekday`, 1 Monday .. 7 Sunday) or monthly (with `day_of_month`,
    1-28); `hour` 0-23 in `timezone` (IANA, e.g. "Europe/Madrid"); `tab` is overview, dates,
    flow, blockers or people; `filters` is {"period": 30, "board": slug, "tag": name};
    `retention` is how many runs to keep (1-52). A webhook can only be set by a person in the UI.
    """
    principal = _principal()
    data = schemas.ReportScheduleIn(
        name=name,
        frequency=frequency,
        weekday=weekday,
        day_of_month=day_of_month,
        hour=hour,
        timezone=timezone,
        tab=tab,
        filters=schemas.ReportFilters(**(filters or {})),
        retention=retention,
        active=active,
    )
    async with SessionLocal() as db:
        found = await reports.create_schedule(db, principal, project, data)
        return found.model_dump(mode="json")


@tool
async def update_report_schedule(
    project: str,
    schedule: int,
    name: str | None = None,
    frequency: str | None = None,
    weekday: int | None = None,
    day_of_month: int | None = None,
    hour: int | None = None,
    timezone: str | None = None,
    tab: str | None = None,
    filters: dict | None = None,
    retention: int | None = None,
    active: bool | None = None,
    remove_webhook: bool = False,
) -> dict:
    """Change a report schedule; only the values you pass change (project admins).

    `filters` replaces the whole filter object. `remove_webhook=true` stops sending runs to the
    schedule's webhook; a webhook can only be set by a person in the UI.
    """
    principal = _principal()
    given = _given(
        name=name,
        frequency=frequency,
        weekday=weekday,
        day_of_month=day_of_month,
        hour=hour,
        timezone=timezone,
        tab=tab,
        filters=filters,
        retention=retention,
        active=active,
    )
    if remove_webhook:
        given["webhook_url"] = None
    async with SessionLocal() as db:
        found = await reports.update_schedule(
            db, principal, project, schedule, schemas.ReportScheduleUpdate(**given)
        )
        return found.model_dump(mode="json")


@tool
async def delete_report_schedule(project: str, schedule: int) -> dict:
    """Delete a report schedule and its runs (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        await reports.delete_schedule(db, principal, project, schedule)
        return {"deleted": schedule}


@tool
async def run_report_schedule(project: str, schedule: int) -> dict:
    """Make one run of a schedule now, to try it (project admins). It counts like any other run,
    and goes to the schedule's webhook if it has one."""
    principal = _principal()
    async with SessionLocal() as db:
        return (await reports.run_now(db, principal, project, schedule)).model_dump(mode="json")


@tool
async def list_report_runs(project: str, schedule: int | None = None) -> list[dict]:
    """A project's report runs, newest first, optionally of one schedule (project admins)."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await reports.list_runs(db, principal, project, schedule)
        return [r.model_dump(mode="json") for r in found]


@tool
async def get_report_run(project: str, run: int) -> dict:
    """One report run: its status, its `snapshot` (the tab's numbers) and its file names
    (project admins). Read a file with get_report_file."""
    principal = _principal()
    async with SessionLocal() as db:
        return (await reports.get_run(db, principal, project, run)).model_dump(mode="json")


@tool
async def get_report_file(project: str, run: int, name: str) -> dict:
    """The CSV text of one file of a report run (project admins). Returns {"name", "csv"}."""
    principal = _principal()
    async with SessionLocal() as db:
        return {"name": name, "csv": await reports.run_file(db, principal, project, run, name)}


@tool
async def get_roadmap(
    project: str,
    board: str | None = None,
    tag: str | None = None,
    milestone: str | None = None,
    # Removed in TT-073 and left out of the schema; the SDK drops unknown arguments silently, so it
    # is still read, to tell a caller that remembers it why there is no window any more.
    months: SkipJsonSchema[int | None] = None,
) -> dict:
    """The project's plan, the same data as its Roadmap page (project admins only).

    `lanes` has one lane per board with a bar for each task that has a due date, however old or
    far ahead (start, end, done, overdue, conflict, parent_id, milestone_id); `dependencies`
    are the blocking links between those tasks (`conflict` when the blocker is due after the
    blocked task starts); `unscheduled` are open tasks without a due date, urgent first;
    `later` are open ideas, best impact for least effort first; `milestones` carry done and
    total task counts and `late`. `window` runs from the earliest to the latest of today, the
    bars and the milestones. `board` (slug or id), `tag` and `milestone` (a milestone id, or
    "none" for tasks without one) narrow the tasks.
    """
    if months is not None:
        raise ToolError("months was removed: the roadmap returns every dated task")
    principal = _principal()
    async with SessionLocal() as db:
        result = await roadmap.build_roadmap(
            db, principal, project, board=board, tag=tag, milestone=milestone
        )
        return result.model_dump(mode="json")


@tool
async def create_milestone(project: str, name: str, date: str, description: str = "") -> dict:
    """Add a milestone (a release or a deadline) to a project (project admins only).

    `date` is the target date, YYYY-MM-DD. Put tasks in it with the `milestone` argument of
    create_task and update_task.
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await milestones.create_milestone(
            db,
            principal,
            project,
            schemas.MilestoneIn(name=name, target_date=date, description=description),
        )
        return _dump(schemas.MilestoneOut, found)


@tool
async def list_milestones(project: str) -> list[dict]:
    """A project's milestones with their target dates (project admins only)."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await milestones.list_milestones(db, principal, project)
        return [_dump(schemas.MilestoneOut, m) for m in found]


@tool
async def update_milestone(
    milestone_id: int,
    name: str | None = None,
    date: str | None = None,
    description: str | None = None,
) -> dict:
    """Rename a milestone or change its target date (YYYY-MM-DD) or description (project admins).

    Only the values you pass change.
    """
    data = schemas.MilestoneUpdate(**_given(name=name, target_date=date, description=description))
    principal = _principal()
    async with SessionLocal() as db:
        found = await milestones.update_milestone(db, principal, milestone_id, data)
        return _dump(schemas.MilestoneOut, found)


@tool
async def delete_milestone(milestone_id: int) -> dict:
    """Delete a milestone (project admins only). Its tasks stay, without a milestone."""
    principal = _principal()
    async with SessionLocal() as db:
        await milestones.delete_milestone(db, principal, milestone_id)
        return {"deleted": milestone_id}


# --- Canvas ------------------------------------------------------------------
@tool
async def list_notes(project: str) -> list[dict]:
    """The sticky notes on a project's canvas (every project member can read them).

    Each note has its id, text, colour, position, size, `group_id`, `author` ("user" or
    "claude"), `comment_count`, and `became_idea_id` / `became_task_key` once it was turned
    into an idea or a task. Use the ids with update_note and note_to_idea.
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await canvas.list_canvas(db, principal, project)
        return [n.model_dump(mode="json") for n in found.notes]


@tool
async def add_note(
    project: str, text: str, color: str = "yellow", group: int | None = None
) -> dict:
    """Put a sticky note on a project's canvas, marked as Claude's (admins and editors only).

    `text` is markdown, up to 500 characters. `color` is yellow, blue, green, pink or grey.
    `group` is a group id from the canvas. The note goes to the next free place below the others.
    """
    principal = _principal()
    async with SessionLocal() as db:
        found = await projects.get_project(db, principal, project, "write")
        x, y = await canvas.free_slot(db, found.id)
        data = schemas.NoteCreate(text=text, color=color, x=x, y=y, group_id=group)
        return _dump(schemas.NoteOut, await canvas.create_note(db, principal, found.id, data))


@tool
async def update_note(
    note: int,
    text: str | None = None,
    color: str | None = None,
    group: int | None = None,
    x: float | None = None,
    y: float | None = None,
    width: int | None = None,
    height: int | None = None,
) -> dict:
    """Change a canvas note: only the arguments you send change (admins and editors only).

    `group` is a group id; send 0 to take the note out of its group. The author stays as it was.
    """
    principal = _principal()
    sent = {"text": text, "color": color, "x": x, "y": y, "width": width, "height": height}
    changes = {key: value for key, value in sent.items() if value is not None}
    if group is not None:
        changes["group_id"] = group or None
    async with SessionLocal() as db:
        data = schemas.NotePatch(**changes)
        return _dump(schemas.NoteOut, await canvas.update_note(db, principal, note, data))


@tool
async def note_to_idea(note: int) -> dict:
    """Turn a canvas note into an idea of its project (first line as title, text as problem).

    The note stays on the canvas and links to the idea. Returns the new idea, including its id.
    """
    principal = _principal()
    async with SessionLocal() as db:
        idea = await canvas.to_idea(db, principal, note, schemas.ConvertIdeaIn())
        return _dump(schemas.IdeaOut, idea)


@tool
async def get_canvas(project: str) -> dict:
    """A project's whole canvas: its `notes` (as list_notes) and its `groups` (id, title, colour,
    position and size). Every project member can read it."""
    principal = _principal()
    async with SessionLocal() as db:
        return (await canvas.list_canvas(db, principal, project)).model_dump(mode="json")


@tool
async def delete_note(note: int) -> dict:
    """Delete a canvas note and its comments (admins and editors only)."""
    principal = _principal()
    async with SessionLocal() as db:
        await canvas.delete_note(db, principal, note)
        return {"deleted": note}


@tool
async def create_note_group(
    project: str,
    title: str = "",
    color: str = "grey",
    x: float = 0,
    y: float = 0,
    width: int = 360,
    height: int = 280,
) -> dict:
    """Add a group (a titled frame for notes) to a project's canvas (admins and editors only).

    `color` is yellow, blue, green, pink or grey. Put notes in it with add_note/update_note `group`.
    """
    principal = _principal()
    data = schemas.NoteGroupCreate(title=title, color=color, x=x, y=y, width=width, height=height)
    async with SessionLocal() as db:
        found = await canvas.create_group(db, principal, project, data)
        return _dump(schemas.NoteGroupOut, found)


@tool
async def update_note_group(
    group: int,
    title: str | None = None,
    color: str | None = None,
    x: float | None = None,
    y: float | None = None,
    width: int | None = None,
    height: int | None = None,
) -> dict:
    """Change a canvas group; only the arguments you send change (admins and editors only).

    Moving a group (`x`, `y`) moves its notes by the same amount.
    """
    principal = _principal()
    data = schemas.NoteGroupPatch(
        **_given(title=title, color=color, x=x, y=y, width=width, height=height)
    )
    async with SessionLocal() as db:
        return _dump(schemas.NoteGroupOut, await canvas.update_group(db, principal, group, data))


@tool
async def delete_note_group(group: int) -> dict:
    """Delete a canvas group (admins and editors only). Its notes stay, without a group."""
    principal = _principal()
    async with SessionLocal() as db:
        await canvas.delete_group(db, principal, group)
        return {"deleted": group}


@tool
async def note_to_task(
    note: int, board: str, column: str | None = None, title: str | None = None
) -> dict:
    """Turn a canvas note into a task on a board (slug or id) of its project (editors and above).

    `column` defaults to the board's first; `title` to the note's first line. The note stays and
    links to the task. Returns the new task.
    """
    principal = _principal()
    data = schemas.ConvertTaskIn(board=board, column=column, title=title)
    async with SessionLocal() as db:
        return _task(await canvas.to_task(db, principal, note, data))


@tool
async def list_note_comments(note: int) -> list[dict]:
    """The comments on a canvas note, oldest first."""
    principal = _principal()
    async with SessionLocal() as db:
        found = await comments.list_note_comments(db, principal, note)
        return [_dump(schemas.CommentOut, c) for c in found]


@tool
async def add_note_comment(note: int, text: str) -> dict:
    """Comment on a canvas note (markdown), marked as Claude's (reviewers and above)."""
    principal = _principal()
    async with SessionLocal() as db:
        added = await comments.add_note_comment(
            db, principal, note, schemas.CommentCreate(body=text)
        )
        return _dump(schemas.CommentOut, added)


# --- Tasks -------------------------------------------------------------------
@tool
async def search_tasks(
    query: str | None = None,
    project: str | None = None,
    board: str | None = None,
    tag: str | None = None,
    column: str | None = None,
    priority: Priority | None = None,
    fields: dict | None = None,
    assignee: str | None = None,
    limit: int = 50,
) -> list[dict]:
    """Search tasks by text, tag, priority, assignee or custom field values (exact match).

    `board` and `column` require `project`. `fields` e.g. {"skill": "fastapi"}.
    `assignee` is a username, "me" or "none" (unassigned tasks).
    """
    principal = _principal()
    async with SessionLocal() as db:
        assignee_id, unassigned = None, assignee == "none"
        if assignee and not unassigned:
            assignee_id = await tasks.resolve_assignee(db, principal, assignee)
        project_id = await _project_id(db, principal, project)
        if (board or column) and project_id is None:
            raise ValueError("`board` and `column` require `project`")
        board_id = column_id = None
        if board or column:
            brd = await boards.get_board_row(db, project_id, board)
            board_id = brd.id if board else None
            if column:
                column_id = (await boards.resolve_column(db, brd.id, column)).id
        rows = await tasks.search_tasks(
            db,
            principal,
            project_id,
            column_id,
            tag,
            query,
            limit,
            board_id=board_id,
            priority=priority.value if priority else None,
            field_values=fields,
            assignee_id=assignee_id,
            unassigned=unassigned,
        )
        return [_task(t) for t in rows]


@tool
async def create_task(
    project: str,
    title: str,
    description: str = "",
    output: str = "",
    pull_requests: list[str] | None = None,
    board: str | None = None,
    column: str | None = None,
    priority: Priority = Priority.medium,
    tags: list[str] | None = None,
    fields: dict | None = None,
    parent: int | str | None = None,
    start_date: str | None = None,
    due_date: str | None = None,
    milestone: str | None = None,
    assignee: str | None = None,
) -> dict:
    """Create a task. `board` defaults to the first board, `column` to its first column.

    `assignee` is a username or "me": someone who may edit on that board.

    `start_date` and `due_date` (YYYY-MM-DD) are when work starts and when it is due; the start
    cannot be after the due date.
    `milestone` is a milestone's name or id (project admins only; see create_milestone).

    Pass `parent` (a task key like "TT-001", or its id) to create a subtask of that task.

    `description` says what to do; `output` is the result once it is done (markdown).

    `fields` sets custom field values by key, e.g. {"skill": "fastapi"} (see get_board).
    """
    principal = _principal()
    async with SessionLocal() as db:
        proj, brd = await _board(db, principal, project, board)
        col = await boards.resolve_column(db, brd.id, column)
        parent_id = await tasks.resolve_id(db, principal, parent) if parent is not None else None
        milestone_id = None
        if milestone:
            milestone_id = (await milestones.resolve(db, principal, proj.id, milestone)).id
        assignee_id = await tasks.resolve_assignee(db, principal, assignee) if assignee else None
        task = await tasks.create_task(
            db,
            principal,
            schemas.TaskCreate(
                project_id=proj.id,
                board_id=brd.id,
                column_id=col.id,
                title=title,
                description=description,
                output=output,
                pull_requests=pull_requests or [],
                priority=priority,
                tags=tags or [],
                fields=fields or {},
                parent_id=parent_id,
                start_date=start_date or None,
                due_date=due_date or None,
                milestone_id=milestone_id,
                assignee_id=assignee_id,
                source=Source.mcp,
            ),
        )
        return _task(task)


@tool
async def update_task(
    task_id: int | str,
    title: str | None = None,
    description: str | None = None,
    output: str | None = None,
    pull_requests: list[str] | None = None,
    priority: Priority | None = None,
    tags: list[str] | None = None,
    fields: dict | None = None,
    start_date: str | None = None,
    due_date: str | None = None,
    milestone: str | None = None,
    parent: int | str | None = None,
    assignee: str | None = None,
) -> dict:
    """Update a task. Only values you pass change; tags and pull_requests replace the list.

    `assignee` is a username or "me" (someone who may edit on the task's board), or "" to
    unassign.

    `start_date` and `due_date` are YYYY-MM-DD, or "" to clear them; the start cannot be after
    the due date.
    `parent` (a task key or id) makes the task a subtask of that task; "" makes it a normal task.
    `milestone` is a milestone's name or id, or "" to take the task out of its milestone
    (project admins only).

    Write the result of the work into `output` (markdown) when finishing a task.

    `fields` is merged into the custom field values; a null value clears that field.
    `task_id` is the task's key (e.g. "TT-001") or its numeric id.
    """
    given = _given(
        title=title,
        description=description,
        output=output,
        pull_requests=pull_requests,
        priority=priority,
        tags=tags,
        fields=fields,
    )
    for key, value in (("start_date", start_date), ("due_date", due_date)):
        if value is not None:  # "" clears it
            given[key] = value or None
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        if parent is not None:  # "" makes it a normal task
            given["parent_id"] = await tasks.resolve_id(db, principal, parent) if parent else None
        if assignee is not None:  # "" unassigns
            given["assignee_id"] = await tasks.resolve_assignee(db, principal, assignee)
        if milestone is not None:  # "" takes the task out of its milestone
            if milestone == "":
                given["milestone_id"] = None
            else:
                project_id = (await tasks.get_task(db, principal, task_id)).project_id
                given["milestone_id"] = (
                    await milestones.resolve(db, principal, project_id, milestone)
                ).id
        return _task(await tasks.update_task(db, principal, task_id, schemas.TaskUpdate(**given)))


async def _images(db, owner) -> list[dict]:
    """The owner's images (TT-071): absolute URLs, readable with the same token as a bearer."""
    return [
        {
            "url": app_settings.tracker_public_url + images.url_of(i.id),
            "content_type": i.content_type,
            "width": i.width,
            "height": i.height,
            "size": i.size,
        }
        for i in await images.list_for(db, owner)
    ]


@tool
async def get_task(task_id: int | str) -> dict:
    """One task in full, including its output, its links to other tasks and its comments.

    `task_id` is the task's key (e.g. "TT-001") or its numeric id.

    Each link is described from this task's point of view, e.g. kind "blocked_by" with label
    "is blocked by" and the other task's title, board and column.
    """
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        task = await tasks.get_task_annotated(db, principal, task_id)
        found = await links.list_links(db, principal, task_id)
        notes = await comments.list_comments(db, principal, task_id)
        return {
            **_task(task),
            "links": [link.model_dump(mode="json") for link in found],
            "comments": [_dump(schemas.CommentOut, c) for c in notes],
            "subtasks": [
                s.model_dump(mode="json") for s in await tasks.list_subtasks(db, principal, task_id)
            ],
            "images": await _images(db, task),
        }


@tool
async def delete_task(task_id: int | str) -> dict:
    """Delete a task (editors and above). Its subtasks stay, as normal tasks.

    `task_id` is the task's key (e.g. "TT-001") or its numeric id. There is no undo.
    """
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        await tasks.delete_task(db, principal, task_id)
        return {"deleted": task_id}


@tool
async def get_task_history(task_id: int | str) -> list[dict]:
    """A task's history, newest first: who changed what, as readable sentences."""
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        return [
            a.model_dump(mode="json") for a in await tasks.list_activity(db, principal, task_id)
        ]


@tool
async def list_task_sessions(task_id: int | str) -> list[dict]:
    """The Claude sessions that touched a task (created, worked on or completed it)."""
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        found = await sessions.sessions_for_task(db, principal, task_id)
        return [s.model_dump(mode="json") for s in found]


@tool
async def delete_comment(comment_id: int) -> dict:
    """Delete a comment of a task or a canvas note (editors and above)."""
    principal = _principal()
    async with SessionLocal() as db:
        await comments.delete_comment(db, principal, comment_id)
        return {"deleted": comment_id}


@tool
async def add_comment(task_id: int | str, text: str) -> dict:
    """Comment on a task (markdown). Use it to leave what a session found out or decided on the
    task it belongs to: the session id or link, the branch, decisions, blockers.

    `task_id` is the task's key (e.g. "TT-001") or its numeric id.
    """
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        added = await comments.add_comment(db, principal, task_id, schemas.CommentCreate(body=text))
        return _dump(schemas.CommentOut, added)


@tool
async def add_pull_request(task_id: int | str, url: str) -> dict:
    """Attach a pull request link to a task without touching the ones already there.

    Call this when you open a PR for a task, so the board shows where the work is under review.
    """
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        return _task(await tasks.add_pull_request(db, principal, task_id, url))


@tool
async def link_tasks(task_id: int | str, other_task_id: int | str, kind: LinkKind) -> dict:
    """Link two tasks of the same project. `kind` is how task_id relates to other_task_id.

    kind: relates_to, blocks, blocked_by, causes, caused_by, duplicates, duplicated_by,
    follows_up, followed_up_by. Linking once is enough: the other task shows the inverse
    ("blocks" on A reads "is blocked by" on B).
    """
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        other = await tasks.resolve_id(db, principal, other_task_id)
        data = schemas.LinkCreate(other_id=other, kind=kind)
        return (await links.add_link(db, principal, task_id, data)).model_dump(mode="json")


@tool
async def unlink_tasks(
    task_id: int | str, other_task_id: int | str, kind: LinkKind | None = None
) -> dict:
    """Remove the link(s) between two tasks; pass `kind` to remove only that one."""
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        other = await tasks.resolve_id(db, principal, other_task_id)
        removed = await links.remove_between(db, principal, task_id, other, kind)
        return {"removed": removed}


@tool
async def move_task(
    task_id: int | str, column: str, board: str | None = None, position: str = "bottom"
) -> dict:
    """Move a task to a column (by name or id), optionally on another board of its project.

    `board` defaults to the task's current board. `position` is 'top' or 'bottom'.
    A move that breaks one of the board's column rules (see get_board) is refused with every reason.
    """
    if position not in ("top", "bottom"):
        raise ValueError("position must be 'top' or 'bottom'")
    principal = _principal()
    async with SessionLocal() as db:
        task_id = await tasks.resolve_id(db, principal, task_id)
        task = await tasks.get_task(db, principal, task_id)
        board_ref = board
        if board_ref is None:
            board_ref = (await db.get(Column, task.column_id)).board_id
        brd = await boards.get_board_row(db, task.project_id, board_ref)
        col = await boards.resolve_column(db, brd.id, column)
        first = None
        if position == "top":
            others = await tasks.search_tasks(db, principal, column_id=col.id, limit=2)
            first = next((t.id for t in others if t.id != task_id), None)
        moved = await tasks.move_task(
            db, principal, task_id, schemas.TaskMove(column_id=col.id, before_id=first)
        )
        return _task(moved)


@tool
async def list_my_tasks(
    status: Literal["open", "done", "all"] = "open",
    project: str | None = None,
    due: Literal["overdue", "week", "later", "none"] | None = None,
) -> list[dict]:
    """My work: every task assigned to me on a board I can see, plus my personal tasks.

    `status` is open (default), done or all. `project` narrows it to one project (slug, id, or
    "personal" for my personal project). `due` is overdue, week (the next 7 days), later or none.
    Each task names its `project` (slug), `board` and `column`.
    """
    principal = _principal()
    async with SessionLocal() as db:
        work = await my_work.list_my_tasks(db, principal, status, project, due)
        where = {c.id: (b.project_slug, b.name, c.name) for b in work.boards for c in b.columns}
        return [
            {
                **t.model_dump(mode="json"),
                **dict(zip(("project", "board", "column"), where[t.column_id], strict=True)),
            }
            for t in work.tasks
        ]


@tool
async def get_home(tz: str = "UTC") -> dict:
    """Home: what is on my plate, across every project I can see.

    `highlights`: my open tasks that are overdue, due today, due in the next 7 days (on the `tz`
    day), in progress, blocked or blocking. `projects`: one card per project I am a member of, with
    my role, open tasks, tasks assigned to me, changes since my last visit in the app, and for
    projects I administer Analytics' throughput, overdue and WIP. `changes`: the latest changes by
    others to my tasks. `mentions`: my latest mentions. Reading it records no visit.
    """
    principal = _principal()
    async with SessionLocal() as db:
        return (await home.home(db, principal, tz)).model_dump(mode="json")


@tool
async def list_notifications(unread_only: bool = False, limit: int = 20) -> dict:
    """My notifications, newest first: who mentioned me in a comment, on which task, and when.

    Read only: it marks nothing read (people do that in the app). Each one has `unread`; `task` is
    empty, with `access` false, when I can no longer see it. `unread` at the top counts all of them.
    """
    principal = _principal()
    async with SessionLocal() as db:
        mine = await notifications.list_mine(
            db, principal, max(1, min(limit, 100)), unread_only=unread_only
        )
        return {
            "unread": mine.unread,
            "notifications": [
                {**n.model_dump(mode="json"), "unread": n.read_at is None} for n in mine.items
            ],
        }


# --- Ideas -------------------------------------------------------------------
@tool
async def add_idea(
    project: str,
    title: str,
    body: str = "",
    problem: str = "",
    outcome: str = "",
    impact: int | None = None,
    effort: int | None = None,
    links: list[str] | None = None,
    tags: list[str] | None = None,
    inventor: str | None = None,
    fields: dict | None = None,
) -> dict:
    """Capture an idea in a project. impact and effort are scores from 1 (low) to 5 (high).

    `inventor` is who came up with it: a username or "me" (a member of the project), or "" for
    nobody. Omitted, it is you. `fields` sets custom field values by key, for the fields that
    apply to ideas (see list_fields), e.g. {"customer": "acme"}.
    """
    principal = _principal()
    async with SessionLocal() as db:
        project_id = await _project_id(db, principal, project)
        named = {}
        if inventor is not None:
            named["inventor_id"] = await ideas.resolve_inventor(db, principal, inventor)
        data = schemas.IdeaCreate(
            project_id=project_id,
            title=title,
            body=body,
            problem=problem,
            outcome=outcome,
            impact=impact,
            effort=effort,
            links=links or [],
            tags=tags or [],
            fields=fields or {},
            **named,
        )
        return _dump(schemas.IdeaOut, await ideas.create_idea(db, principal, data))


@tool
async def update_idea(
    idea_id: int,
    title: str | None = None,
    body: str | None = None,
    problem: str | None = None,
    outcome: str | None = None,
    impact: int | None = None,
    effort: int | None = None,
    links: list[str] | None = None,
    tags: list[str] | None = None,
    status: IdeaStatus | None = None,
    inventor: str | None = None,
    fields: dict | None = None,
) -> dict:
    """Edit an idea, e.g. fill in problem and outcome after discussing it. Only passed values change.

    `inventor` is a username or "me" (a member of the project), or "" to clear it. `fields` is
    merged into the custom field values; a null value clears that field.
    """
    data = schemas.IdeaUpdate(
        **_given(
            title=title,
            body=body,
            problem=problem,
            outcome=outcome,
            impact=impact,
            effort=effort,
            links=links,
            tags=tags,
            status=status,
            fields=fields,
        )
    )
    principal = _principal()
    async with SessionLocal() as db:
        if inventor is not None:  # "" clears
            data.inventor_id = await ideas.resolve_inventor(db, principal, inventor)
        return _dump(schemas.IdeaOut, await ideas.update_idea(db, principal, idea_id, data))


@tool
async def list_ideas(
    project: str | None = None,
    status: str | None = None,
    tag: str | None = None,
    sort: str = "newest",
    inventor: str | None = None,
) -> list[dict]:
    """List ideas. status: new | exploring | promoted | discarded | open (new + exploring).

    sort: newest | impact | effort | quick_wins (high impact for low effort first).
    inventor: a username. Each idea carries its tasks (key, board, column, done) and
    `tasks_done`: a promoted idea whose tasks are all done is finished.
    """
    principal = _principal()
    async with SessionLocal() as db:
        project_id = await _project_id(db, principal, project)
        rows = await ideas.list_ideas(db, principal, project_id, status, tag, sort, inventor)
        return [i.model_dump(mode="json") for i in rows]


@tool
async def get_idea(idea_id: int) -> dict:
    """One idea in full, with the tasks it was promoted to (their board and column), and its
    images (see get_task)."""
    principal = _principal()
    async with SessionLocal() as db:
        detail = await ideas.idea_detail(db, principal, idea_id)
        idea = await ideas.get_idea(db, principal, idea_id)
        return {**detail.model_dump(mode="json"), "images": await _images(db, idea)}


@tool
async def delete_idea(idea_id: int) -> dict:
    """Delete an idea (editors and above). Tasks promoted from it stay."""
    principal = _principal()
    async with SessionLocal() as db:
        await ideas.delete_idea(db, principal, idea_id)
        return {"deleted": idea_id}


@tool
async def promote_idea(
    idea_id: int,
    board: str | None = None,
    column: str | None = None,
    titles: list[str] | None = None,
) -> list[dict]:
    """Turn an idea into tasks on a board of its project; returns the created tasks.

    Without `titles` the idea becomes one task carrying its problem/outcome/notes. With `titles`
    it is split into one task per title. `board` defaults to the first board, `column` to its first.
    """
    principal = _principal()
    async with SessionLocal() as db:
        idea = await ideas.get_idea(db, principal, idea_id)
        brd = await boards.get_board_row(db, idea.project_id, board)
        col = await boards.resolve_column(db, brd.id, column)
        data = schemas.IdeaPromote(board_id=brd.id, column_id=col.id, titles=titles)
        _, created = await ideas.promote_idea(db, principal, idea_id, data)
        return [_task(t) for t in created]


# --- Claude sessions ---------------------------------------------------------
@tool
async def start_session(
    external_session_id: str,
    project: str | None = None,
    title: str = "",
    cwd: str | None = None,
    git_branch: str | None = None,
    model: str | None = None,
    web_session_id: str | None = None,
) -> dict:
    """Register (or resume) the current Claude session. Idempotent on `external_session_id`.

    Use the Claude Code session id the SessionStart hook gave you (a UUID), not a claude.ai id;
    the hook usually registers the session already, so this mostly adds a title. `web_session_id`
    is the optional claude.ai session id.
    """
    principal = _principal()
    async with SessionLocal() as db:
        project_id = await _project_id(db, principal, project)
        row = await sessions.start_session(
            db,
            principal,
            schemas.SessionStart(
                external_session_id=external_session_id,
                project_id=project_id,
                title=title,
                cwd=cwd,
                git_branch=git_branch,
                model=model,
                web_session_id=web_session_id,
            ),
        )
        return _dump(schemas.SessionOut, row)


@tool
async def list_sessions(
    project: str | None = None,
    limit: int = 50,
    branch: str | None = None,
    status: Literal["open", "ended", "not_closed"] | None = None,
    since: str | None = None,
    until: str | None = None,
) -> list[dict]:
    """Claude sessions you may read, newest first: yours, and those of projects you can see.

    `since` and `until` are days (YYYY-MM-DD, both inclusive); `status` is open, ended or
    not_closed.
    """
    principal = _principal()
    async with SessionLocal() as db:
        project_id = await _project_id(db, principal, project)
        found = await sessions.list_sessions(
            db,
            principal,
            project_id,
            limit,
            branch=branch,
            status=status,
            since=_day(since) if since else None,
            until=_day(until) + timedelta(days=1) if until else None,
        )
        return [_dump(schemas.SessionOut, s) for s in found]


@tool
async def get_session(session: str) -> dict:
    """One Claude session with its notes, summary and the tasks it created, worked on or completed."""
    principal = _principal()
    async with SessionLocal() as db:
        return (await sessions.detail(db, principal, session)).model_dump(mode="json")


@tool
async def log_session_note(session: str, text: str) -> dict:
    """Append a timestamped markdown note (decision, finding, blocker) to a session."""
    principal = _principal()
    async with SessionLocal() as db:
        row = await sessions.add_note(db, principal, session, schemas.SessionNote(text=text))
        return _dump(schemas.SessionOut, row)


@tool
async def link_task_to_session(
    session: str, task_id: int, relation: SessionRelation = SessionRelation.worked_on
) -> dict:
    """Link a task to a session as created | worked_on | completed."""
    principal = _principal()
    async with SessionLocal() as db:
        await sessions.link_task(
            db, principal, session, schemas.SessionLink(task_id=task_id, relation=relation)
        )
        return (await sessions.detail(db, principal, session)).model_dump(mode="json")


@tool
async def end_session(session: str, summary: str = "") -> dict:
    """Close a session with a markdown summary of what was done and what is left."""
    principal = _principal()
    async with SessionLocal() as db:
        await sessions.end_session(db, principal, session, schemas.SessionEnd(summary=summary))
        return (await sessions.detail(db, principal, session)).model_dump(mode="json")


# --- Resources & prompts -----------------------------------------------------
@mcp.resource("board://{project}", mime_type="application/json")
async def board_resource(project: str) -> str:
    """Snapshot of a project's first board (slug or id) as JSON."""
    return json.dumps(await get_board(project))


@mcp.resource("board://{project}/{board}", mime_type="application/json")
async def project_board_resource(project: str, board: str) -> str:
    """Snapshot of one board of a project as JSON."""
    return json.dumps(await get_board(project, board))


@mcp.prompt()
def plan_next_steps(project: str) -> str:
    """Ask Claude to review a project's board and propose what to work on next."""
    return (
        f"Call get_board for project '{project}'. Summarise what is In Progress and blocked, "
        "then propose the 3 most valuable next tasks (reuse existing ones; only create_task for "
        "genuinely missing work). Ask before moving or creating anything."
    )


# --- ASGI app ----------------------------------------------------------------
class BearerAuth:
    """Reject MCP HTTP requests that do not carry a valid personal API token.

    The token's owner becomes the caller of every tool: they run with that person's roles.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            headers = dict(scope["headers"])
            scheme, _, value = headers.get(b"authorization", b"").decode().partition(" ")
            found = None
            if scheme.lower() == "bearer":
                async with SessionLocal() as db:
                    found = await tokens.resolve_token(db, value.strip(), channel="claude")
            if found is None or found[1].must_change_password:
                body = b'{"detail":"invalid or missing token"}'
                await send(
                    {
                        "type": "http.response.start",
                        "status": 401,
                        "headers": [
                            (b"content-type", b"application/json"),
                            (b"content-length", str(len(body)).encode()),
                        ],
                    }
                )
                await send({"type": "http.response.body", "body": body})
                return
            current_principal.set(found[0])
        await self.app(scope, receive, send)


def build_app():
    """Starlette app serving the MCP endpoint at /mcp, behind bearer auth."""
    return BearerAuth(mcp.streamable_http_app(streamable_http_path="/mcp", stateless_http=True))
