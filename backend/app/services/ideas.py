from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Idea, IdeaStatus, Source, Task, User
from app.services import boards, events, permissions, projects, tasks
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal

SORTS = ("newest", "impact", "effort", "quick_wins")
OPEN = (IdeaStatus.new.value, IdeaStatus.exploring.value)
NOT_INVENTOR = "this person cannot be the inventor here: only members of the project can"


async def _inventor(db: AsyncSession, project_id: int, user_id: int) -> User:
    """The user to name as inventor, if they are a member of the project and their account is
    enabled (TT-047). One message for every refusal, so it does not tell whether an account exists."""
    user = await db.get(User, user_id)
    if (
        user is None
        or user.disabled_at is not None
        or user_id not in await permissions.readers(db, project_id)
    ):
        raise Invalid(NOT_INVENTOR)
    return user


async def resolve_inventor(db: AsyncSession, principal: Principal, ref: str) -> int | None:
    """MCP's `inventor`: "" (nobody), "me", or a username. An unknown username gets the same
    answer as a person who may not be named."""
    ref = ref.strip().lower()
    if not ref:
        return None
    if ref == "me":
        return principal.user_id
    user_id = await db.scalar(select(User.id).where(User.username == ref))
    if user_id is None:
        raise Invalid(NOT_INVENTOR)
    return user_id


def _record_inventor(db: AsyncSession, principal: Principal, idea: Idea) -> None:
    events.record(db, "idea", idea.id, "inventor_changed", principal, {"inventor": idea.inventor})


async def annotate(db: AsyncSession, ideas: list[Idea]) -> None:
    """Set `inventor_access`: whether each inventor can still see the idea's project (TT-047)."""
    named = {(i.project_id, i.inventor_id) for i in ideas if i.inventor_id is not None}
    seeing = await permissions.who_can_see(db, named)
    for idea in ideas:
        idea.inventor_access = (
            idea.inventor_id is None or (idea.project_id, idea.inventor_id) in seeing
        )


async def inventors(
    db: AsyncSession, principal: Principal, idea_id: int
) -> list[schemas.CandidateOut]:
    """Who can be named as the idea's inventor (TT-047): the project's members, enabled."""
    idea = await get_idea(db, principal, idea_id)
    ids = await permissions.readers(db, idea.project_id)
    rows = await db.scalars(
        select(User).where(User.id.in_(ids), User.disabled_at.is_(None)).order_by(User.username)
    )
    return [
        schemas.CandidateOut(id=u.id, username=u.username, display_name=u.display_name)
        for u in rows
    ]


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
    await annotate(db, ideas)
    counts = await _task_counts(db, [i.id for i in ideas])
    return [
        schemas.IdeaOut.model_validate(i).model_copy(update={"task_count": counts.get(i.id, 0)})
        for i in ideas
    ]


async def idea_detail(db: AsyncSession, principal: Principal, idea_id: int) -> schemas.IdeaDetail:
    idea = await get_idea(db, principal, idea_id)
    await annotate(db, [idea])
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
    values = data.model_dump(exclude={"inventor_id"})
    if "inventor_id" not in data.model_fields_set:  # the creator came up with it (TT-047)
        inventor = await db.get(User, principal.user_id)
    elif data.inventor_id is not None:
        inventor = await _inventor(db, project.id, data.inventor_id)
    else:
        inventor = None
    idea = Idea(**{**values, "project_id": project.id}, inventor_user=inventor)
    db.add(idea)
    await db.flush()
    events.record(db, "idea", idea.id, "created", principal, {"title": idea.title})
    if inventor is not None:
        _record_inventor(db, principal, idea)
    await db.commit()
    await annotate(db, [idea])
    events.publish("idea.created", {"id": idea.id, "project_id": project.id}, project.id)
    return idea


async def update_idea(
    db: AsyncSession, principal: Principal, idea_id: int, data: schemas.IdeaUpdate
) -> Idea:
    idea = await get_idea(db, principal, idea_id, "write")
    changes = data.model_dump(exclude_unset=True)
    if "inventor_id" in changes:
        wanted = changes.pop("inventor_id")
        if wanted != idea.inventor_id:  # the same person again is no change
            user = None if wanted is None else await _inventor(db, idea.project_id, wanted)
            idea.inventor_user = user
            _record_inventor(db, principal, idea)
    if changes or "inventor_id" not in data.model_fields_set:  # as before TT-047
        apply_changes(idea, changes)
        events.record(db, "idea", idea.id, "updated", principal)
    await db.commit()
    await annotate(db, [idea])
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
