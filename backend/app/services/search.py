"""The ⌘K search (TT-046, read only): tasks and ideas of the projects the person can see, by key,
title or words in their text. Access is `permissions.visible_clause`, as everywhere else."""

import re

from sqlalchemy import case, func, literal_column, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Idea, Project, Task
from app.services import links, permissions, projects
from app.services.errors import NotFound
from app.services.principal import Principal
from app.services.tasks import MAX_NUMBER, key_condition, search_vector

WORD = re.compile(r"[^\W_]+")
IDEA_NUMBER = re.compile(r"#\s*(\S+)")


def prefix_query(q: str) -> str | None:
    """`to_tsquery` text for typing: every word needed, the last one as a prefix. Only word
    characters get through, so nothing the person types is read as query syntax."""
    words = WORD.findall(q.lower())
    if not words:
        return None
    return " & ".join([*words[:-1], f"{words[-1]}:*"])


def _number(text: str) -> int | None:
    """A plain number that fits Task.number / an id, else None."""
    if text.isascii() and text.isdigit() and int(text) <= MAX_NUMBER:
        return int(text)
    return None


async def _hint(db: AsyncSession, principal: Principal, ref: str | None) -> int | None:
    """The current project, to rank its rows first; one the person cannot see is ignored, so
    the answer is the same as without a hint."""
    if not ref:
        return None
    try:
        return (await projects.get_project(db, principal, _number(ref) or ref)).id
    except NotFound:
        return None


def _first(condition):
    """For ORDER BY: rows meeting the condition come first."""
    return case((condition, 0), else_=1)


def _query(words: str | None):
    return func.to_tsquery(literal_column("'simple'"), words)


async def _tasks(db, principal, q, words, hint, limit) -> list[schemas.SearchTask]:
    by_key = key_condition(q)
    if hint is not None and _number(q) is not None:
        number = (Task.project_id == hint) & (Task.number == _number(q))
        by_key = number if by_key is None else (by_key | number)
    by_title = Task.title.icontains(q, autoescape=True)
    matches, order = [by_title], []
    if by_key is not None:
        matches.append(by_key)
        order.append(_first(by_key))
    if hint is not None:
        order.append(_first(Task.project_id == hint))
    order.append(_first(by_title))
    if words is not None:
        matches.append(search_vector().op("@@")(_query(words)))
        order.append(func.ts_rank(search_vector(), _query(words)).desc())
    stmt = (
        select(Task, Column, Board, Project)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .join(Project, Project.id == Task.project_id)
        .where(
            permissions.visible_clause(principal, Task.project_id),
            Project.archived.is_(False),
            or_(*matches),
        )
        .order_by(*order, Task.updated_at.desc(), Task.id.desc())
        .limit(limit)
    )
    rows = (await db.execute(stmt)).all()
    await links.annotate(db, [task for task, *_ in rows])
    return [
        schemas.SearchTask(
            id=task.id,
            key=task.key,
            title=task.title,
            project_id=project.id,
            project_slug=project.slug,
            project_name=project.name,
            board_slug=board.slug,
            board_name=board.name,
            column_name=column.name,
            priority=task.priority,
            blocked=task.blocked,
            done=column.is_done,
        )
        for task, column, board, project in rows
    ]


def _idea_id(q: str, hint: int | None):
    """An idea by its number (TT-063): `#472` anywhere the person can see, a bare `472` only
    in the hinted project (a bare number is no id without one, as for task numbers)."""
    hashed = IDEA_NUMBER.fullmatch(q)
    if hashed and (n := _number(hashed.group(1))) is not None:
        return Idea.id == n
    if hint is not None and (n := _number(q)) is not None:
        return (Idea.id == n) & (Idea.project_id == hint)
    return None


async def _ideas(db, principal, q, words, hint, limit) -> list[schemas.SearchIdea]:
    matches, order = [Idea.title.icontains(q, autoescape=True)], []
    if words is not None:
        title = func.to_tsvector(literal_column("'simple'"), Idea.title)
        matches.append(title.op("@@")(_query(words)))
    by_id = _idea_id(q, hint)
    if by_id is not None:
        matches.append(by_id)
        order.append(_first(by_id))
    if hint is not None:
        order.append(_first(Idea.project_id == hint))
    stmt = (
        select(Idea, Project)
        .join(Project, Project.id == Idea.project_id)
        .where(
            permissions.visible_clause(principal, Idea.project_id),
            Project.archived.is_(False),
            or_(*matches),
        )
        .order_by(*order, Idea.created_at.desc(), Idea.id.desc())
        .limit(limit)
    )
    return [
        schemas.SearchIdea(
            id=idea.id,
            title=idea.title,
            project_id=project.id,
            project_slug=project.slug,
            project_name=project.name,
            status=idea.status,
        )
        for idea, project in (await db.execute(stmt)).all()
    ]


async def search(
    db: AsyncSession, principal: Principal, q: str, project: str | None = None, limit: int = 5
) -> schemas.SearchOut:
    q = q.strip()
    if not q:
        return schemas.SearchOut(tasks=[], ideas=[])
    words = prefix_query(q)
    hint = await _hint(db, principal, project)
    return schemas.SearchOut(
        tasks=await _tasks(db, principal, q, words, hint, limit),
        ideas=await _ideas(db, principal, q, words, hint, limit),
    )
