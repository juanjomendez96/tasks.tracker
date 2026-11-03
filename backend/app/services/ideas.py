from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Idea, IdeaStatus, Source, Task
from app.services import boards, events, permissions, projects, tasks
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

SORTS = ("newest", "impact", "effort", "quick_wins")
OPEN = (IdeaStatus.new.value, IdeaStatus.exploring.value)


async def get_idea(
    db: AsyncSession, principal: Principal, idea_id: int, action: str = "read"
) -> Idea:
    missing = f"idea {idea_id} not found"
    idea = await db.get(Idea, idea_id)
    if idea is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, idea.project_id, action, missing=missing)
    return idea


async def _task_counts(db: AsyncSession, idea_ids: list[int]) -> dict[int, int]:
    if not idea_ids:
        return {}
    rows = await db.execute(
        select(Task.idea_id, func.count(Task.id))
        .where(Task.idea_id.in_(idea_ids))
        .group_by(Task.idea_id)
    )
    return dict(rows.all())


async def list_ideas(
    db: AsyncSession,
    principal: Principal,
    project_id: int | None = None,
    status: str | None = None,
    tag: str | None = None,
    sort: str = "newest",
) -> list[schemas.IdeaOut]:
    """`status` may be a real status or "open" (new + exploring)."""
    if sort not in SORTS:
        raise Invalid(f"sort must be one of {list(SORTS)}")
    stmt = select(Idea)
    if project_id is not None:
        await projects.get_project(db, principal, project_id)  # not found when not visible
        stmt = stmt.where(Idea.project_id == project_id)
    else:
        stmt = stmt.where(permissions.visible_clause(principal, Idea.project_id))
    if status == "open":
        stmt = stmt.where(Idea.status.in_(OPEN))
    elif status:
        stmt = stmt.where(Idea.status == status)
    if tag:
        stmt = stmt.where(Idea.tags.contains([tag]))
    order = {
        "newest": [Idea.created_at.desc()],
        "impact": [Idea.impact.desc().nulls_last(), Idea.created_at.desc()],
        "effort": [Idea.effort.asc().nulls_last(), Idea.created_at.desc()],
        # High impact for low effort first; ideas missing either score come last.
        "quick_wins": [(Idea.impact - Idea.effort).desc().nulls_last(), Idea.impact.desc()],
    }[sort]
    ideas = list((await db.scalars(stmt.order_by(*order))).all())
    counts = await _task_counts(db, [i.id for i in ideas])
    return [
        schemas.IdeaOut.model_validate(i).model_copy(update={"task_count": counts.get(i.id, 0)})
        for i in ideas
    ]


async def idea_detail(db: AsyncSession, principal: Principal, idea_id: int) -> schemas.IdeaDetail:
    idea = await get_idea(db, principal, idea_id)
    rows = await db.execute(
        select(Task.id, Task.title, Board.slug, Board.name, Column.name)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .where(Task.idea_id == idea.id)
        .order_by(Task.id)
    )
    refs = [
        schemas.IdeaTaskRef(
            id=i, title=title, board_slug=slug, board_name=board_name, column_name=column_name
        )
        for i, title, slug, board_name, column_name in rows
    ]
    base = schemas.IdeaOut.model_validate(idea).model_copy(update={"task_count": len(refs)})
    return schemas.IdeaDetail(**base.model_dump(), tasks=refs)


async def create_idea(db: AsyncSession, principal: Principal, data: schemas.IdeaCreate) -> Idea:
    project = await projects.get_project(db, principal, data.project_id, "write")
    idea = Idea(**{**data.model_dump(), "project_id": project.id})
    db.add(idea)
    await db.flush()
    events.record(db, "idea", idea.id, "created", principal, {"title": idea.title})
    await db.commit()
    events.publish("idea.created", {"id": idea.id, "project_id": project.id}, project.id)
    return idea


async def update_idea(
    db: AsyncSession, principal: Principal, idea_id: int, data: schemas.IdeaUpdate
) -> Idea:
    idea = await get_idea(db, principal, idea_id, "write")
    apply_changes(idea, data.model_dump(exclude_unset=True))
    events.record(db, "idea", idea.id, "updated", principal)
    await db.commit()
    events.publish("idea.updated", {"id": idea.id, "project_id": idea.project_id}, idea.project_id)
    return idea


async def delete_idea(db: AsyncSession, principal: Principal, idea_id: int) -> None:
    idea = await get_idea(db, principal, idea_id, "write")
    project_id = idea.project_id
    await db.delete(idea)  # tasks it produced stay, with idea_id cleared
    events.record(db, "idea", idea_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    events.publish("idea.deleted", {"id": idea_id, "project_id": project_id}, project_id)


def _task_description(idea: Idea) -> str:
    """Single-task promotion carries the whole write-up into the task."""
    sections = [
        ("Problem", idea.problem),
        ("Expected outcome", idea.outcome),
        ("Notes", idea.body),
        ("Links", "\n".join(f"- {link}" for link in idea.links)),
    ]
    return "\n\n".join(f"## {name}\n{text}" for name, text in sections if text.strip())


async def promote_idea(
    db: AsyncSession, principal: Principal, idea_id: int, data: schemas.IdeaPromote
) -> tuple[Idea, list[Task]]:
    """Turn an idea into one task, or into one task per title, on a board of its project."""
    idea = await get_idea(db, principal, idea_id, "write")
    if idea.status == IdeaStatus.discarded.value:
        raise Invalid("this idea is discarded; set it back to new or exploring to promote it")
    board = await boards.get_board_row(db, idea.project_id, data.board_id)
    column = await boards.resolve_column(db, board.id, data.column_id)

    titles = [t.strip() for t in data.titles or [] if t.strip()]
    split = len(titles) > 0
    source = Source.mcp if principal.actor == "claude" else Source.ui
    created: list[Task] = []
    for title in titles or [idea.title]:
        created.append(
            await tasks.create_task(
                db,
                principal,
                schemas.TaskCreate(
                    project_id=idea.project_id,
                    board_id=board.id,
                    column_id=column.id,
                    title=title,
                    description=f"From idea: **{idea.title}**"
                    if split
                    else _task_description(idea),
                    tags=idea.tags,
                    source=source,
                    idea_id=idea.id,
                ),
            )
        )
    idea.status = IdeaStatus.promoted.value
    events.record(db, "idea", idea.id, "promoted", principal, {"task_ids": [t.id for t in created]})
    await db.commit()
    events.publish("idea.updated", {"id": idea.id, "project_id": idea.project_id}, idea.project_id)
    return idea, created
