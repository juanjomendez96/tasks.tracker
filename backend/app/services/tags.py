"""Tag colours. Tasks keep plain text[] tags; this table only adds a colour per tag name."""

from collections import Counter

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Tag, Task
from app.services import events, projects
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal


async def list_tags_for(db: AsyncSession, principal: Principal, project_id: int) -> list[dict]:
    await projects.get_project(db, principal, project_id)
    return await list_tags(db, project_id)


async def list_tags(db: AsyncSession, project_id: int) -> list[dict]:
    """Tags in use by the project's tasks plus any coloured tag, with usage counts."""
    usage: Counter[str] = Counter()
    for tag_list in await db.scalars(select(Task.tags).where(Task.project_id == project_id)):
        usage.update(tag_list)
    colors = {
        t.name: t.color for t in await db.scalars(select(Tag).where(Tag.project_id == project_id))
    }
    names = sorted(set(usage) | set(colors), key=str.lower)
    return [{"name": n, "color": colors.get(n), "count": usage.get(n, 0)} for n in names]


async def set_color(
    db: AsyncSession, principal: Principal, project_id: int, name: str, data: schemas.TagColorIn
) -> dict:
    project = await projects.get_project(db, principal, project_id, "administer")
    name = name.strip()
    if not name:
        raise Invalid("tag name is empty")
    await db.execute(
        insert(Tag)
        .values(project_id=project.id, name=name, color=data.color)
        .on_conflict_do_update(index_elements=["project_id", "name"], set_={"color": data.color})
    )
    events.record(db, "tag", project.id, "colored", principal, {"name": name})
    await db.commit()
    events.publish("tag.updated", {"project_id": project.id}, project.id)
    return next(t for t in await list_tags(db, project.id) if t["name"] == name)


async def clear_color(db: AsyncSession, principal: Principal, project_id: int, name: str) -> None:
    await projects.get_project(db, principal, project_id, "administer")
    tag = await db.scalar(select(Tag).where(Tag.project_id == project_id, Tag.name == name))
    if tag is None:
        raise NotFound(f"tag {name!r} has no colour")
    await db.delete(tag)
    events.record(db, "tag", project_id, "uncolored", principal, {"name": name})
    await db.commit()
    events.publish("tag.updated", {"project_id": project_id}, project_id)
