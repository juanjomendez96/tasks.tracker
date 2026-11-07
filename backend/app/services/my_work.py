"""My work (TT-041, read only): every task assigned to me in a project I can see right now, and
the tasks of my personal project, assigned or not."""

from datetime import timedelta
from typing import Literal

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app import schemas
from app.models import Board, Column, Project, Task
from app.services import clock, column_rules, links, permissions, projects
from app.services.principal import Principal

Status = Literal["open", "done", "all"]
Due = Literal["overdue", "week", "later", "none"]


def _due_clause(due: Due):
    today = clock.now().date()  # the server's day (UTC)
    week = today + timedelta(days=7)
    return {
        "overdue": Task.due_date < today,
        "week": (Task.due_date >= today) & (Task.due_date <= week),
        "later": Task.due_date > week,
        "none": Task.due_date.is_(None),
    }[due]


async def _board_out(db: AsyncSession, principal: Principal, board: Board) -> schemas.MyBoardOut:
    owner = await db.get(Project, board.project_id)
    role = await permissions.role_for(db, principal, board.project_id, board.id)
    columns = await db.scalars(
        select(Column).where(Column.board_id == board.id).order_by(Column.position)
    )
    return schemas.MyBoardOut(
        id=board.id,
        slug=board.slug,
        name=board.name,
        project_id=owner.id,
        project_slug=owner.slug,
        project_name=owner.name,
        project_color=owner.color,
        personal=owner.personal,
        can_write=role is not None and permissions.RANK[role] >= permissions.NEEDS["write"],
        columns=[schemas.ColumnOut.model_validate(c) for c in columns],
    )


async def list_my_tasks(
    db: AsyncSession,
    principal: Principal,
    status: Status = "open",
    project: int | str | None = None,
    due: Due | None = None,
) -> schemas.MyWorkOut:
    personal = await projects.ensure_personal(db, principal)
    stmt = (
        select(Task, Board)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .join(Project, Project.id == Task.project_id)
        .where(
            # Visibility first: a task still assigned to me in a project I left is not mine to see.
            permissions.visible_clause(principal, Task.project_id),
            or_(Task.assignee_id == principal.user_id, Task.project_id == personal.id),
        )
        .order_by(Project.name, Board.position, Column.position, Task.position)
    )
    if status != "all":
        stmt = stmt.where(Column.is_done.is_(status == "done"))
    if project is not None:
        chosen = await projects.get_project(db, principal, project)
        stmt = stmt.where(Task.project_id == chosen.id)
    if due is not None:
        stmt = stmt.where(_due_clause(due))
    rows = (await db.execute(stmt)).all()
    found = [task for task, _ in rows]
    await links.annotate(db, found)
    boards = {board.id: board for _, board in rows}
    for board in boards.values():  # the column picker marks refused columns (TT-064, D16)
        if board.rules:
            loaded = await db.scalar(
                select(Board).where(Board.id == board.id).options(selectinload(Board.columns))
            )
            await column_rules.refusals(db, principal, loaded, [t for t, b in rows if b is board])
    await projects.annotate_roles(db, principal, [personal])
    return schemas.MyWorkOut(
        personal=schemas.ProjectOut.model_validate(personal),
        boards=[await _board_out(db, principal, b) for b in boards.values()],
        tasks=[schemas.TaskOut.model_validate(t) for t in found],
    )
