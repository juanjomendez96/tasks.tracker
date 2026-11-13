"""Boards (a project has several) and their columns."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app import schemas
from app.models import Board, Column, Project, Task, User
from app.services import column_rules, events, fields, links, permissions, projects, tags
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

STEP = projects.STEP


# --- Boards ------------------------------------------------------------------
async def _boards(db: AsyncSession, project_id: int) -> list[Board]:
    stmt = select(Board).where(Board.project_id == project_id).order_by(Board.position)
    return list((await db.scalars(stmt)).all())


async def list_boards(db: AsyncSession, principal: Principal, project_id: int) -> list[Board]:
    await projects.get_project(db, principal, project_id)
    return await _boards(db, project_id)


async def list_all_boards(db: AsyncSession, principal: Principal) -> list[Board]:
    """Every board of every project the person can see, for navigation."""
    stmt = (
        select(Board)
        .join(Project, Project.id == Board.project_id)
        .where(Project.archived.is_(False), permissions.visible_clause(principal, Project.id))
        .order_by(Board.project_id, Board.position)
    )
    return list((await db.scalars(stmt)).all())


async def get_board_row(db: AsyncSession, project_id: int, ref: int | str | None = None) -> Board:
    """Resolve a board of the project by id or slug; None → the project's first board.

    Internal: the caller has already checked the person's access to the project."""
    boards = await _boards(db, project_id)
    if not boards:
        raise Invalid("project has no boards")
    if ref is None:
        return boards[0]
    for board in boards:
        if str(board.id) == str(ref) or board.slug == str(ref):
            return board
    raise NotFound(f"board {ref!r} not found in this project")


async def _unique_slug(db: AsyncSession, project_id: int, name: str) -> str:
    base = projects.slugify(name)
    taken = set((await db.scalars(select(Board.slug).where(Board.project_id == project_id))).all())
    slug, n = base, 2
    while slug in taken:
        slug, n = f"{base}-{n}", n + 1
    return slug


async def create_board(
    db: AsyncSession, principal: Principal, project_id: int, data: schemas.BoardCreate
) -> Board:
    project = await projects.get_project(db, principal, project_id, "administer")
    last = await db.scalar(select(func.max(Board.position)).where(Board.project_id == project.id))
    if data.copy_columns_from is not None:
        source = await get_board_row(db, project.id, data.copy_columns_from)
        columns = [
            Column(
                name=c.name,
                position=c.position,
                wip_limit=c.wip_limit,
                is_done=c.is_done,
                color=c.color,
            )
            for c in await _list_columns(db, source.id)
        ]
    else:
        columns = projects.default_columns()
    board = Board(
        project_id=project.id,
        name=data.name,
        slug=await _unique_slug(db, project.id, data.name),
        position=(last or 0) + STEP,
        color=data.color,
        columns=columns,
    )
    db.add(board)
    await db.flush()
    events.record(db, "board", board.id, "created", principal, {"name": board.name})
    await db.commit()
    events.publish("board.created", {"id": board.id, "project_id": project.id}, project.id)
    return board


async def get_board(
    db: AsyncSession, principal: Principal, board_id: int, action: str = "read"
) -> Board:
    """A board by id, if the person may do `action` in its project (else it does not exist)."""
    missing = f"board {board_id} not found"
    board = await db.get(Board, board_id)
    if board is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, board.project_id, action, missing=missing)
    return board


async def assignees(
    db: AsyncSession, principal: Principal, board_id: int
) -> list[schemas.CandidateOut]:
    """Who may be assigned on a board (TT-041): its writers with an enabled account."""
    board = await get_board(db, principal, board_id)
    ids = await permissions.writers(db, board.project_id, board.id)
    rows = await db.scalars(
        select(User).where(User.id.in_(ids), User.disabled_at.is_(None)).order_by(User.username)
    )
    return [
        schemas.CandidateOut(id=u.id, username=u.username, display_name=u.display_name)
        for u in rows
    ]


async def update_board(
    db: AsyncSession, principal: Principal, board_id: int, data: schemas.BoardUpdate
) -> Board:
    board = await get_board(db, principal, board_id, "administer")
    apply_changes(board, data.model_dump(exclude_unset=True))
    events.record(db, "board", board.id, "updated", principal)
    await db.commit()
    events.publish(
        "board.updated", {"id": board.id, "project_id": board.project_id}, board.project_id
    )
    return board


async def reorder_boards(
    db: AsyncSession, principal: Principal, project_id: int, ids: list[int]
) -> list[Board]:
    await projects.get_project(db, principal, project_id, "administer")
    boards = await _boards(db, project_id)
    if sorted(ids) != sorted(b.id for b in boards):
        raise Invalid("ids must list every board of the project exactly once")
    by_id = {b.id: b for b in boards}
    for i, board_id in enumerate(ids):
        by_id[board_id].position = (i + 1) * STEP
    events.record(db, "project", project_id, "boards_reordered", principal)
    await db.commit()
    events.publish("board.updated", {"project_id": project_id}, project_id)
    return [by_id[i] for i in ids]


async def _relocate_tasks(db: AsyncSession, source_ids: list[int], target: Column) -> int:
    """Append every task of the source columns to the end of `target`, keeping their order."""
    moving = (
        await db.scalars(
            select(Task)
            .where(Task.column_id.in_(source_ids))
            .order_by(Task.column_id, Task.position)
        )
    ).all()
    last = await db.scalar(select(func.max(Task.position)).where(Task.column_id == target.id))
    start = (last or 0) + STEP
    for i, task in enumerate(moving):
        task.column_id = target.id
        task.position = start + i * STEP
    return len(moving)


async def delete_board(
    db: AsyncSession,
    principal: Principal,
    board_id: int,
    move_to: int | None = None,
    delete_tasks: bool = False,
) -> None:
    """Delete a board.

    Tasks are never dropped silently: move them with `move_to`, or opt in to deleting them
    together with the board by passing `delete_tasks=True`.
    """
    if move_to is not None and delete_tasks:
        raise Invalid("choose either move_to or delete_tasks, not both")
    board = await get_board(db, principal, board_id, "administer")
    siblings = [b for b in await _boards(db, board.project_id) if b.id != board.id]
    if not siblings:
        raise Invalid("cannot delete the only board of a project; delete the project instead")
    column_ids = list(
        (await db.scalars(select(Column.id).where(Column.board_id == board.id))).all()
    )
    count = await db.scalar(select(func.count(Task.id)).where(Task.column_id.in_(column_ids)))
    if count and not delete_tasks:
        if move_to is None:
            raise Invalid(
                f"board has {count} tasks; pass move_to=<board id> to move them first, "
                "or delete_tasks=true to delete them with the board"
            )
        target_board = next((b for b in siblings if b.id == move_to), None)
        if target_board is None:
            raise Invalid("move_to must be another board of the same project")
        first = await resolve_column(db, target_board.id, None)
        await _relocate_tasks(db, column_ids, first)
    project_id = board.project_id
    await db.flush()
    await db.delete(board)
    events.record(db, "board", board_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    events.publish("board.deleted", {"id": board_id, "project_id": project_id}, project_id)
    from app.services import images  # images needs this module first (import cycle)

    await images.purge(db)  # images of tasks deleted with the board (TT-071); never raises


async def board_view(
    db: AsyncSession,
    principal: Principal,
    project_ref: int | str,
    board_ref: int | str | None = None,
) -> dict:
    """Everything the board screen needs, loaded in a handful of queries."""
    project = await projects.get_project(db, principal, project_ref)
    boards = await _boards(db, project.id)
    chosen = await get_board_row(db, project.id, board_ref)
    board = await db.scalar(
        select(Board)
        .where(Board.id == chosen.id)
        .options(selectinload(Board.columns).selectinload(Column.tasks), selectinload(Board.views))
    )
    shown = [t for c in board.columns for t in c.tasks]
    await links.annotate(db, shown)
    await column_rules.refusals(db, principal, board, shown)  # for this person (TT-056, D5)
    from app.services import home  # imported late: home reads analytics, which reads boards

    await home.record_visit(db, principal, project.id)  # Home's "since my last visit" (TT-064)
    await db.commit()
    return {
        "project": project,
        "boards": boards,
        "board": board,
        "columns": board.columns,
        "views": board.views,
        "fields": await fields.list_defs(db, project.id),
        "tags": await tags.list_tags(db, project.id),
    }


# --- Columns -----------------------------------------------------------------
async def _list_columns(db: AsyncSession, board_id: int) -> list[Column]:
    stmt = select(Column).where(Column.board_id == board_id).order_by(Column.position)
    return list((await db.scalars(stmt)).all())


async def _get_column(db: AsyncSession, column_id: int) -> Column:
    column = await db.get(Column, column_id)
    if column is None:
        raise NotFound(f"column {column_id} not found")
    return column


async def resolve_column(db: AsyncSession, board_id: int, name_or_id: int | str | None) -> Column:
    """Find a column of the board by id or (case-insensitive) name; None → first column."""
    columns = await _list_columns(db, board_id)
    if not columns:
        raise Invalid("board has no columns")
    if name_or_id is None:
        return columns[0]
    for col in columns:
        if str(col.id) == str(name_or_id) or col.name.lower() == str(name_or_id).lower():
            return col
    raise NotFound(f"column {name_or_id!r} not found on this board")


async def add_column(
    db: AsyncSession, principal: Principal, board_id: int, data: schemas.ColumnCreate
) -> Column:
    board = await get_board(db, principal, board_id, "administer")
    last = await db.scalar(select(func.max(Column.position)).where(Column.board_id == board.id))
    column = Column(board_id=board.id, position=(last or 0) + STEP, **data.model_dump())
    db.add(column)
    await db.flush()
    events.record(db, "column", column.id, "created", principal)
    await db.commit()
    events.publish("column.created", {"id": column.id, "board_id": board.id}, board.project_id)
    return column


async def _column_of(
    db: AsyncSession, principal: Principal, column_id: int, action: str
) -> tuple[Column, Board]:
    column = await _get_column(db, column_id)
    board = await get_board(db, principal, column.board_id, action)
    return column, board


async def update_column(
    db: AsyncSession, principal: Principal, column_id: int, data: schemas.ColumnUpdate
) -> Column:
    column, board = await _column_of(db, principal, column_id, "administer")
    apply_changes(column, data.model_dump(exclude_unset=True))
    events.record(db, "column", column.id, "updated", principal)
    await db.commit()
    events.publish(
        "column.updated", {"id": column.id, "board_id": column.board_id}, board.project_id
    )
    return column


async def reorder_columns(
    db: AsyncSession, principal: Principal, board_id: int, ids: list[int]
) -> list[Column]:
    board = await get_board(db, principal, board_id, "administer")
    columns = await _list_columns(db, board.id)
    if sorted(ids) != sorted(c.id for c in columns):
        raise Invalid("ids must list every column of the board exactly once")
    by_id = {c.id: c for c in columns}
    for i, column_id in enumerate(ids):
        by_id[column_id].position = (i + 1) * STEP
    events.record(db, "board", board.id, "columns_reordered", principal)
    await db.commit()
    events.publish("column.updated", {"board_id": board.id}, board.project_id)
    return [by_id[i] for i in ids]


async def delete_column(
    db: AsyncSession, principal: Principal, column_id: int, move_to: int | None = None
) -> None:
    """Delete a column. Its tasks are never dropped silently: move them with `move_to`."""
    column, board = await _column_of(db, principal, column_id, "administer")
    count = await db.scalar(select(func.count(Task.id)).where(Task.column_id == column.id))
    if count:
        if move_to is None:
            raise Invalid(f"column has {count} tasks; pass move_to=<column id> to move them first")
        target = await _get_column(db, move_to)
        if target.board_id != column.board_id or target.id == column.id:
            raise Invalid("move_to must be another column of the same board")
        await _relocate_tasks(db, [column.id], target)
        await db.flush()
    board_id = column.board_id
    board.rules = column_rules.drop_column(board.rules, column.id)  # TT-056: no rule names it
    await db.delete(column)
    events.record(db, "column", column_id, "deleted", principal, {"project_id": board.project_id})
    await db.commit()
    events.publish("column.deleted", {"id": column_id, "board_id": board_id}, board.project_id)
