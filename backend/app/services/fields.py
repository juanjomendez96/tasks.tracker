"""Custom task fields: defined per project, shared by all its boards, values live in Task.fields."""

from datetime import date
from typing import Any

from sqlalchemy import Text, cast, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import FieldApplies, FieldDefinition, FieldType, Idea, Task
from app.services import events, permissions, projects
from app.services.common import apply_changes
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal


async def list_fields(
    db: AsyncSession, principal: Principal, project_id: int
) -> list[FieldDefinition]:
    await projects.get_project(db, principal, project_id)
    return await list_defs(db, project_id, None)


async def list_defs(
    db: AsyncSession, project_id: int, kind: str | None = FieldApplies.tasks.value
) -> list[FieldDefinition]:
    """The project's definitions that apply to `kind` ("tasks" by default, "ideas"; None for all,
    TT-070). "both" applies to either."""
    stmt = (
        select(FieldDefinition)
        .where(FieldDefinition.project_id == project_id)
        .order_by(FieldDefinition.position, FieldDefinition.id)
    )
    if kind is not None:
        stmt = stmt.where(FieldDefinition.applies_to.in_([kind, FieldApplies.both.value]))
    return list((await db.scalars(stmt)).all())


async def resolve(
    db: AsyncSession, principal: Principal, project_id: int, ref: int | str
) -> FieldDefinition:
    """A field of the project by its key or its id (MCP tools name fields by key)."""
    for field in await list_fields(db, principal, project_id):
        if ref in (field.key, field.id, str(field.id)):
            return field
    raise NotFound(f"field {ref!r} not found")


def _key(label: str) -> str:
    return projects.slugify(label).replace("-", "_")


async def create_field(
    db: AsyncSession, principal: Principal, project_id: int, data: schemas.FieldCreate
) -> FieldDefinition:
    project = await projects.get_project(db, principal, project_id, "administer")
    key = data.key or _key(data.label)
    existing = await list_defs(db, project.id, None)
    if any(f.key == key for f in existing):
        raise Invalid(f"field {key!r} already exists in this project")
    if data.type == FieldType.select and not data.options:
        raise Invalid("select fields need at least one option")
    if data.type != FieldType.select and data.options:
        raise Invalid("only select fields take options")
    field = FieldDefinition(
        project_id=project.id,
        key=key,
        label=data.label,
        type=data.type.value,
        options=[o.model_dump() for o in data.options],
        position=(max((f.position for f in existing), default=0)) + projects.STEP,
        show_on_card=data.show_on_card and _covers(data.applies_to.value, FieldApplies.tasks.value),
        applies_to=data.applies_to.value,
    )
    db.add(field)
    await db.flush()
    events.record(db, "field", field.id, "created", principal, {"key": key})
    await db.commit()
    events.publish("field.created", {"id": field.id, "project_id": project.id}, project.id)
    return field


async def _get_field(
    db: AsyncSession, principal: Principal, field_id: int, action: str
) -> FieldDefinition:
    missing = f"field {field_id} not found"
    field = await db.get(FieldDefinition, field_id)
    if field is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, field.project_id, action, missing=missing)
    return field


async def update_field(
    db: AsyncSession, principal: Principal, field_id: int, data: schemas.FieldUpdate
) -> FieldDefinition:
    field = await _get_field(db, principal, field_id, "administer")
    changes = data.model_dump(exclude_unset=True)
    if changes.get("options") is not None:
        if field.type != FieldType.select.value:
            raise Invalid("only select fields take options")
        if not changes["options"]:
            raise Invalid("select fields need at least one option")
    if changes.get("applies_to") is None:
        changes.pop("applies_to", None)
    else:
        new = changes["applies_to"].value
        await _strip_uncovered(db, field, new)
        if not _covers(new, FieldApplies.tasks.value) and "show_on_card" not in changes:
            changes["show_on_card"] = (
                False  # a field no card can show must not come back on widening
            )
    apply_changes(field, changes)
    events.record(db, "field", field.id, "updated", principal)
    await db.commit()
    events.publish(
        "field.updated", {"id": field.id, "project_id": field.project_id}, field.project_id
    )
    return field


def _covers(applies_to: str, kind: str) -> bool:
    return applies_to in (kind, FieldApplies.both.value)


async def _strip(db: AsyncSession, model: type[Task] | type[Idea], field: FieldDefinition) -> None:
    await db.execute(
        update(model)
        .where(model.project_id == field.project_id)
        .values(fields=model.fields.op("-")(cast(field.key, Text)))
    )


async def _strip_uncovered(db: AsyncSession, field: FieldDefinition, new: str) -> None:
    """Remove the field's values from tasks or ideas it covered and no longer does (TT-070)."""
    for kind, model in ((FieldApplies.tasks.value, Task), (FieldApplies.ideas.value, Idea)):
        if _covers(field.applies_to, kind) and not _covers(new, kind):
            await _strip(db, model, field)


async def delete_field(db: AsyncSession, principal: Principal, field_id: int) -> None:
    """Delete a field definition and strip its values from the project's tasks and ideas."""
    field = await _get_field(db, principal, field_id, "administer")
    await _strip(db, Task, field)
    await _strip(db, Idea, field)
    project_id = field.project_id
    await db.delete(field)
    events.record(db, "field", field_id, "deleted", principal, {"project_id": project_id})
    await db.commit()
    events.publish("field.deleted", {"id": field_id, "project_id": project_id}, project_id)


def _check(definition: FieldDefinition, value: Any) -> Any:
    """Validate one value against its definition and return its stored form."""
    kind, label = definition.type, definition.key
    if kind == FieldType.text.value:
        if not isinstance(value, str):
            raise Invalid(f"field {label!r} expects text")
        return value
    if kind == FieldType.url.value:
        if not isinstance(value, str) or not value.startswith(("http://", "https://")):
            raise Invalid(f"field {label!r} expects a URL starting with http:// or https://")
        return value
    if kind == FieldType.number.value:
        if isinstance(value, bool) or not isinstance(value, int | float):
            raise Invalid(f"field {label!r} expects a number")
        return value
    if kind == FieldType.checkbox.value:
        if not isinstance(value, bool):
            raise Invalid(f"field {label!r} expects true or false")
        return value
    if kind == FieldType.date.value:
        try:
            return date.fromisoformat(str(value)).isoformat()
        except ValueError:
            raise Invalid(f"field {label!r} expects a date like 2026-12-31") from None
    if kind == FieldType.select.value:
        allowed = [o["value"] for o in definition.options]
        if value not in allowed:
            raise Invalid(f"field {label!r} must be one of {allowed}, got {value!r}")
        return value
    raise Invalid(f"field {label!r} has unknown type {kind!r}")


def validate_values(definitions: list[FieldDefinition], values: dict[str, Any]) -> dict[str, Any]:
    """Validate non-null values for a task; unknown keys are an error (typos must not vanish)."""
    by_key = {d.key: d for d in definitions}
    clean: dict[str, Any] = {}
    for key, value in values.items():
        if key not in by_key:
            raise Invalid(f"unknown field {key!r}; defined fields: {sorted(by_key) or 'none'}")
        clean[key] = _check(by_key[key], value)
    return clean


def merge_values(
    definitions: list[FieldDefinition], current: dict[str, Any], changes: dict[str, Any]
) -> dict[str, Any]:
    """Apply a partial update: null clears a field, other values are validated and set."""
    merged = dict(current)
    for key in (k for k, v in changes.items() if v is None):
        if key not in {d.key for d in definitions}:
            raise Invalid(f"unknown field {key!r}")
        merged.pop(key, None)
    merged.update(validate_values(definitions, {k: v for k, v in changes.items() if v is not None}))
    return merged


def copyable(definitions: list[FieldDefinition], values: dict[str, Any]) -> dict[str, Any]:
    """An idea's values that a task made from it takes along (TT-070): the definitions that apply
    to both, and only values that still pass (a select option may have been removed since)."""
    kept: dict[str, Any] = {}
    for definition in definitions:
        if definition.applies_to != FieldApplies.both.value or definition.key not in values:
            continue
        try:
            kept[definition.key] = _check(definition, values[definition.key])
        except Invalid:
            continue
    return kept
