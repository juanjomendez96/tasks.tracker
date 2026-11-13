from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Idea, IdeaStatus, Source, Task, User
from app.services import boards, events, fields, images, permissions, projects, tasks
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


async def _progress(db: AsyncSession, idea_ids: list[int]) -> dict[int, list[schemas.IdeaTaskRef]]:
    """The tasks each idea was turned into, with board, column and whether it is done, for every
    idea in one query (TT-058). They are in the idea's project, so whoever sees the idea sees them."""
    if not idea_ids:
        return {}
    rows = await db.execute(
        select(Task, Board.slug, Board.name, Column.name, Column.is_done)
        .join(Column, Column.id == Task.column_id)
        .join(Board, Board.id == Column.board_id)
        .where(Task.idea_id.in_(idea_ids))
        .order_by(Task.id)
    )
    found: dict[int, list[schemas.IdeaTaskRef]] = {}
    for task, slug, board_name, column_name, done in rows:
        found.setdefault(task.idea_id, []).append(
            schemas.IdeaTaskRef(
                id=task.id,
                key=task.key,
                title=task.title,
                board_slug=slug,
                board_name=board_name,
                column_name=column_name,
                done=done,
            )
        )
    return found


def _out(idea: Idea, refs: list[schemas.IdeaTaskRef], model=schemas.IdeaOut):
    return model.model_validate(idea).model_copy(
        update={"tasks": refs, "task_count": len(refs), "tasks_done": sum(r.done for r in refs)}
    )


async def _scoped(
    db: AsyncSession,
    principal: Principal,
    stmt: Select,
    project_id: int | None,
    tag: str | None,
    inventor: str | None,
) -> Select:
    """The ideas this person can see (one project or all of them), narrowed by tag and inventor (a
    username, TT-058). The list and the counts share it, so a tab's count matches its rows."""
    if project_id is not None:
        await projects.get_project(db, principal, project_id)  # not found when not visible
        stmt = stmt.where(Idea.project_id == project_id)
    else:
        stmt = stmt.where(permissions.visible_clause(principal, Idea.project_id))
    if tag:
        stmt = stmt.where(Idea.tags.contains([tag]))
    if inventor:
        named = select(User.id).where(User.username == inventor.strip().lower())
        stmt = stmt.where(Idea.inventor_id == named.scalar_subquery())
    return stmt


async def list_ideas(
    db: AsyncSession,
    principal: Principal,
    project_id: int | None = None,
    status: str | None = None,
    tag: str | None = None,
    sort: str = "newest",
    inventor: str | None = None,
) -> list[schemas.IdeaOut]:
    """`status` may be a real status or "open" (new + exploring)."""
    if sort not in SORTS:
        raise Invalid(f"sort must be one of {list(SORTS)}")
    stmt = await _scoped(db, principal, select(Idea), project_id, tag, inventor)
    if status == "open":
        stmt = stmt.where(Idea.status.in_(OPEN))
    elif status:
        stmt = stmt.where(Idea.status == status)
    order = {
        "newest": [Idea.created_at.desc()],
        "impact": [Idea.impact.desc().nulls_last(), Idea.created_at.desc()],
        "effort": [Idea.effort.asc().nulls_last(), Idea.created_at.desc()],
        # High impact for low effort first; ideas missing either score come last.
        "quick_wins": [(Idea.impact - Idea.effort).desc().nulls_last(), Idea.impact.desc()],
    }[sort]
    ideas = list((await db.scalars(stmt.order_by(*order))).all())
    await annotate(db, ideas)
    progress = await _progress(db, [i.id for i in ideas])
    return [_out(i, progress.get(i.id, [])) for i in ideas]


async def counts(
    db: AsyncSession,
    principal: Principal,
    project_id: int | None = None,
    tag: str | None = None,
    inventor: str | None = None,
) -> schemas.IdeaCountsOut:
    """How many ideas per status (plus open, all and done) the person can see (TT-058)."""
    grouped = await _scoped(
        db, principal, select(Idea.status, func.count()), project_id, tag, inventor
    )
    per_status = dict((await db.execute(grouped.group_by(Idea.status))).all())
    # Done: promoted, with tasks, none of them outside a done column.
    finished = (
        select(Task.idea_id)
        .join(Column, Column.id == Task.column_id)
        .group_by(Task.idea_id)
        .having(func.bool_and(Column.is_done))
    )
    done = await _scoped(
        db, principal, select(func.count()).select_from(Idea), project_id, tag, inventor
    )
    done = done.where(Idea.status == IdeaStatus.promoted.value, Idea.id.in_(finished))
    out = schemas.IdeaCountsOut(**per_status, done=await db.scalar(done) or 0)
    out.open = out.new + out.exploring
    out.all = sum(per_status.values())
    return out


async def idea_detail(db: AsyncSession, principal: Principal, idea_id: int) -> schemas.IdeaDetail:
    idea = await get_idea(db, principal, idea_id)
    await annotate(db, [idea])
    progress = await _progress(db, [idea.id])
    return _out(idea, progress.get(idea.id, []), schemas.IdeaDetail)


async def create_idea(db: AsyncSession, principal: Principal, data: schemas.IdeaCreate) -> Idea:
    project = await projects.get_project(db, principal, data.project_id, "write")
    values = data.model_dump(exclude={"inventor_id", "fields"})
    values["fields"] = fields.validate_values(
        await fields.list_defs(db, project.id, "ideas"), data.fields
    )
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
    changed_fields: list[str] = []
    if "fields" in changes:  # null for the whole dict means no change; a null value clears a key
        patch = changes.pop("fields") or {}
        merged = fields.merge_values(
            await fields.list_defs(db, idea.project_id, "ideas"), idea.fields, patch
        )
        changed_fields = sorted(
            k for k in {*merged, *idea.fields} if merged.get(k) != idea.fields.get(k)
        )
        if changed_fields:
            idea.fields = merged
    if "inventor_id" in changes:
        wanted = changes.pop("inventor_id")
        if wanted != idea.inventor_id:  # the same person again is no change
            user = None if wanted is None else await _inventor(db, idea.project_id, wanted)
            idea.inventor_user = user
            _record_inventor(db, principal, idea)
    if changes or changed_fields or not data.model_fields_set & {"inventor_id", "fields"}:
        apply_changes(idea, changes)
        events.record(
            db,
            "idea",
            idea.id,
            "updated",
            principal,
            {"fields": changed_fields} if changed_fields else {},
        )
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
    await images.purge(db)  # its images go with it (TT-071); promoted tasks have their own copies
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
    shared = fields.copyable(await fields.list_defs(db, idea.project_id), idea.fields)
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
                    fields=shared,
                ),
            )
        )
    if not split:  # the task's text is the idea's: it gets its own copies of the images (TT-071)
        task = created[0]
        task.description = await images.copy_for_task(db, idea, task, task.description)
    idea.status = IdeaStatus.promoted.value
    events.record(db, "idea", idea.id, "promoted", principal, {"task_ids": [t.id for t in created]})
    await db.commit()
    events.publish("idea.updated", {"id": idea.id, "project_id": idea.project_id}, idea.project_id)
    return idea, created
