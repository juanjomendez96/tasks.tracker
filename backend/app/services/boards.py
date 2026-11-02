"""Boards (a project has several) and their columns."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app import schemas
from app.models import Board, Column, Project, Task
from app.services import events, fields, links, projects, tags
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound

STEP = projects.STEP


# --- Boards ------------------------------------------------------------------
async def list_boards(db: AsyncSession, project_id: int) -> list[Board]:
    stmt = select(Board).where(Board.project_id == project_id).order_by(Board.position)
    return list((await db.scalars(stmt)).all())


async def list_all_boards(db: AsyncSession) -> list[Board]:
    """Every board of every active project, for navigation."""
    stmt = (
        select(Board)
        .join(Project, Project.id == Board.project_id)
        .where(Project.archived.is_(False))
        .order_by(Board.project_id, Board.position)
    )
    return list((await db.scalars(stmt)).all())


async def get_board_row(db: AsyncSession, project_id: int, ref: int | str | None = None) -> Board:
    """Resolve a board of the project by id or slug; None → the project's first board."""
    boards = await list_boards(db, project_id)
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
    db: AsyncSession, project_id: int, data: schemas.BoardCreate, actor: str = "user"
) -> Board:
    project = await projects.get_project(db, project_id)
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
    events.record(db, "board", board.id, "created", actor, {"name": board.name})
    await db.commit()
    events.publish("board.created", {"id": board.id, "project_id": project.id})
    return board


async def _get_board_by_id(db: AsyncSession, board_id: int) -> Board:
    board = await db.get(Board, board_id)
    if board is None:
        raise NotFound(f"board {board_id} not found")
    return board


async def update_board(
    db: AsyncSession, board_id: int, data: schemas.BoardUpdate, actor: str = "user"
) -> Board:
    board = await _get_board_by_id(db, board_id)
    apply_changes(board, data.model_dump(exclude_unset=True))
    events.record(db, "board", board.id, "updated", actor)
    await db.commit()
    events.publish("board.updated", {"id": board.id, "project_id": board.project_id})
    return board


async def reorder_boards(
    db: AsyncSession, project_id: int, ids: list[int], actor: str = "user"
) -> list[Board]:
    boards = await list_boards(db, project_id)
    if sorted(ids) != sorted(b.id for b in boards):
        raise Invalid("ids must list every board of the project exactly once")
    by_id = {b.id: b for b in boards}
    for i, board_id in enumerate(ids):
        by_id[board_id].position = (i + 1) * STEP
    events.record(db, "project", project_id, "boards_reordered", actor)
    await db.commit()
    events.publish("board.updated", {"project_id": project_id})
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
    board_id: int,
    move_to: int | None = None,
    delete_tasks: bool = False,
    actor: str = "user",
) -> None:
    """Delete a board.

    Tasks are never dropped silently: move them with `move_to`, or opt in to deleting them
    together with the board by passing `delete_tasks=True`.
    """
    if move_to is not None and delete_tasks:
        raise Invalid("choose either move_to or delete_tasks, not both")
    board = await _get_board_by_id(db, board_id)
    siblings = [b for b in await list_boards(db, board.project_id) if b.id != board.id]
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
    events.record(db, "board", board_id, "deleted", actor)
    await db.commit()
    events.publish("board.deleted", {"id": board_id, "project_id": project_id})


async def board_view(
    db: AsyncSession, project_ref: int | str, board_ref: int | str | None = None
) -> dict:
    """Everything the board screen needs, loaded in a handful of queries."""
    project = await projects.get_project(db, project_ref)
    boards = await list_boards(db, project.id)
    chosen = await get_board_row(db, project.id, board_ref)
    board = await db.scalar(
        select(Board)
        .where(Board.id == chosen.id)
        .options(selectinload(Board.columns).selectinload(Column.tasks), selectinload(Board.views))
    )
    await links.annotate(db, [t for c in board.columns for t in c.tasks])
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
    db: AsyncSession, board_id: int, data: schemas.ColumnCreate, actor: str = "user"
) -> Column:
    board = await _get_board_by_id(db, board_id)
    last = await db.scalar(select(func.max(Column.position)).where(Column.board_id == board.id))
    column = Column(board_id=board.id, position=(last or 0) + STEP, **data.model_dump())
    db.add(column)
    await db.flush()
    events.record(db, "column", column.id, "created", actor)
    await db.commit()
    events.publish("column.created", {"id": column.id, "board_id": board.id})
    return column


async def update_column(
    db: AsyncSession, column_id: int, data: schemas.ColumnUpdate, actor: str = "user"
) -> Column:
    column = await _get_column(db, column_id)
    apply_changes(column, data.model_dump(exclude_unset=True))
    events.record(db, "column", column.id, "updated", actor)
    await db.commit()
    events.publish("column.updated", {"id": column.id, "board_id": column.board_id})
    return column


async def reorder_columns(
    db: AsyncSession, board_id: int, ids: list[int], actor: str = "user"
) -> list[Column]:
    board = await _get_board_by_id(db, board_id)
    columns = await _list_columns(db, board.id)
    if sorted(ids) != sorted(c.id for c in columns):
        raise Invalid("ids must list every column of the board exactly once")
    by_id = {c.id: c for c in columns}
    for i, column_id in enumerate(ids):
        by_id[column_id].position = (i + 1) * STEP
    events.record(db, "board", board.id, "columns_reordered", actor)
    await db.commit()
    events.publish("column.updated", {"board_id": board.id})
    return [by_id[i] for i in ids]


async def delete_column(
    db: AsyncSession, column_id: int, move_to: int | None = None, actor: str = "user"
) -> None:
    """Delete a column. Its tasks are never dropped silently: move them with `move_to`."""
    column = await _get_column(db, column_id)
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
    await db.delete(column)
    events.record(db, "column", column_id, "deleted", actor)
    await db.commit()
    events.publish("column.deleted", {"id": column_id, "board_id": board_id})
