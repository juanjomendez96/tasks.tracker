"""Column rules (TT-056, ADR-0014): conditions a task must meet before it can move into a column.

A board stores its rules as `{rule id: {"columns": [column ids], "value": ...}}`; a rule that is off is
absent. The 19 rules are one table, `RULES`, of small predicates that return the reason a move breaks
them. `check` refuses such a move with every reason at once, and `refusals` tells each task of a board
which columns it may not enter, for the person looking. Nobody can override a rule (D1): the only way
past one is to turn it off.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import schemas
from app.models import Board, Column, Comment, MemberRole, Priority, Task
from app.services import events, fields, links, permissions
from app.services.errors import Invalid, NotFound
from app.services.principal import Principal


# --- What a predicate reads --------------------------------------------------------------------
@dataclass
class Facts:
    """Loaded in bulk for a set of tasks and the board they may enter."""

    user_id: int | None  # who moves (Claude's moves count as its owner's: same user id)
    role: str | None  # their role on the target board
    names: dict[int, str]  # column id -> name
    counts: dict[int, int]  # column id -> tasks in it
    per_person: dict[tuple[int, int], int]  # (column id, assignee id) -> tasks
    comments: dict[int, int]  # task id -> comments
    parent_done: set[int]  # parents that sit in a done column
    labels: dict[str, str]  # custom field key -> label (deleted fields are absent)


@dataclass
class Move:
    task: Task
    target: Column
    source_id: int | None  # None: a new task, which comes from nowhere
    value: Any  # the rule's value
    facts: Facts


def _plural(n: int, word: str) -> str:
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def _and(words: list[str]) -> str:
    return words[0] if len(words) == 1 else f"{', '.join(words[:-1])} and {words[-1]}"


def _empty(value: Any) -> bool:
    """A custom field without a value: never set, blank, or an unticked checkbox."""
    return value is None or value is False or (isinstance(value, str) and not value.strip())


# --- The predicates: the reason a move breaks the rule, else None ---------------------------
DATES = {
    "due": (("due_date",), "set a due date"),
    "start": (("start_date",), "set a start date"),
    "both": (("start_date", "due_date"), "set a start date and a due date"),
}


def _output(m: Move) -> str | None:
    return None if m.task.output.strip() else "add an output"


def _assignee(m: Move) -> str | None:
    return None if m.task.assignee_id is not None else "assign it to someone"


def _description(m: Move) -> str | None:
    text = m.task.description.strip()
    if m.value and len(text) < m.value:
        return f"write a description of at least {m.value} characters"
    return None if text else "add a description"


def _dates(m: Move) -> str | None:
    keys, reason = DATES[m.value]
    return None if all(getattr(m.task, k) is not None for k in keys) else reason


def _priority(m: Move) -> str | None:
    default = Priority.medium.value
    return None if m.task.priority != default else f"choose a priority other than {default}"


def _tag(m: Move) -> str | None:
    if m.value:
        return (
            None if set(m.value) & set(m.task.tags) else f"add one of the tags {', '.join(m.value)}"
        )
    return None if m.task.tags else "add a tag"


def _milestone(m: Move) -> str | None:
    return None if m.task.milestone_id is not None else "put it in a milestone"


def _fields(m: Move) -> str | None:
    labels = m.facts.labels
    missing = [labels[k] for k in m.value if k in labels and _empty(m.task.fields.get(k))]
    return f"fill in {', '.join(missing)}" if missing else None


def _pull_request(m: Move) -> str | None:
    return None if m.task.pull_requests else "link a pull request"


def _comment(m: Move) -> str | None:
    return None if m.facts.comments.get(m.task.id) else "add a comment"


def _not_blocked(m: Move) -> str | None:
    return "finish the tasks that block it" if m.task.blocked else None


def _subtasks_done(m: Move) -> str | None:
    still = m.task.subtask_count - m.task.subtasks_done
    return f"close its {_plural(still, 'open subtask')}" if still else None


def _parent_not_done(m: Move) -> str | None:
    return "its parent is already done" if m.task.parent_id in m.facts.parent_done else None


def _allowed_from(m: Move) -> str | None:
    if m.source_id in m.value:
        return None
    return f"it can only come from {_and([m.facts.names.get(c, '?') for c in m.value])}"


def _no_reopening(m: Move) -> str | None:
    return f"tasks cannot leave {m.facts.names.get(m.source_id, 'that column')}"


def _hard_wip(m: Move) -> str | None:
    limit = m.target.wip_limit
    if limit is None or m.facts.counts.get(m.target.id, 0) < limit:
        return None
    return f"{m.target.name} is at its limit of {limit}"


def _per_person(m: Move) -> str | None:
    held = m.facts.per_person.get((m.target.id, m.task.assignee_id), 0)
    if m.task.assignee_id is None or held < m.value:
        return None
    return f"its assignee already has {_plural(m.value, 'task')} in {m.target.name}"


def _roles(m: Move) -> str | None:
    if m.facts.role in m.value:
        return None
    return f"only {_and([f'{r}s' for r in m.value])} can move tasks into {m.target.name}"


def _not_assignee(m: Move) -> str | None:
    mine = m.task.assignee_id is not None and m.task.assignee_id == m.facts.user_id
    return "someone other than its assignee must move it" if mine else None


# --- Values: each rule's validator -----------------------------------------------------------
@dataclass
class Scope:
    """What a rule's value may name: the board's columns and the project's custom fields."""

    column_ids: set[int]
    field_keys: set[str]


def _no_value(value: Any, _: Scope) -> None:
    if value is not None:
        raise Invalid("takes no value")


def _min_length(value: Any, _: Scope) -> int | None:
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise Invalid("the minimum length is a whole number, 0 or more")
    return value


def _which_dates(value: Any, _: Scope) -> str:
    if value not in DATES:
        raise Invalid(f"the value is one of {', '.join(DATES)}")
    return value


def _strings(value: Any) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
        raise Invalid("the value is a list of names")
    return list(dict.fromkeys(v.strip() for v in value if v.strip()))


def _tags(value: Any, _: Scope) -> list[str]:
    return [] if value is None else _strings(value)


def _field_keys(value: Any, scope: Scope) -> list[str]:
    keys = _strings(value if value is not None else [])
    if not keys:
        raise Invalid("name at least one custom field")
    unknown = [k for k in keys if k not in scope.field_keys]
    if unknown:
        raise Invalid(f"no custom field {unknown[0]!r} in this project")
    return keys


def _columns(value: Any, scope: Scope) -> list[int]:
    if not isinstance(value, list) or not all(type(v) is int for v in value) or not value:
        raise Invalid("name at least one column of this board")
    ids = list(dict.fromkeys(value))
    if any(c not in scope.column_ids for c in ids):
        raise Invalid("a column is not on this board")
    return ids


def _limit(value: Any, _: Scope) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        raise Invalid("the limit is a whole number, 1 or more")
    return value


def _roles_value(value: Any, _: Scope) -> list[str]:
    roles = _strings(value if value is not None else [])
    known = [r.value for r in MemberRole]
    if not roles or any(r not in known for r in roles):
        raise Invalid(f"the value lists roles out of {', '.join(known)}")
    return [r for r in known if r in roles]


# --- The table -------------------------------------------------------------------------------
@dataclass(frozen=True)
class Rule:
    label: str  # as the editor shows it (frontend/src/lib/columnRules.ts; a test compares them)
    check: Callable[[Move], str | None]
    value: Callable[[Any, Scope], Any] = _no_value
    leaving: bool = (
        False  # its columns are the ones a task may not leave (read on the source board)
    )


# In the ticket's order, which is also the order of the reasons in a refusal.
RULES: dict[str, Rule] = {
    "output": Rule("Output", _output),
    "assignee": Rule("Assignee", _assignee),
    "description": Rule("Description", _description, _min_length),
    "dates": Rule("Dates", _dates, _which_dates),
    "priority": Rule("Priority", _priority),
    "tag": Rule("Tag", _tag, _tags),
    "milestone": Rule("Milestone", _milestone),
    "fields": Rule("Custom fields", _fields, _field_keys),
    "pull_request": Rule("Pull request", _pull_request),
    "comment": Rule("Comment", _comment),
    "not_blocked": Rule("Not blocked", _not_blocked),
    "subtasks_done": Rule("Subtasks done", _subtasks_done),
    "parent_not_done": Rule("Parent not done", _parent_not_done),
    "allowed_from": Rule("Allowed from", _allowed_from, _columns),
    "no_reopening": Rule("No reopening", _no_reopening, leaving=True),
    "hard_wip": Rule("Hard limit", _hard_wip),
    "per_person": Rule("Per-person limit", _per_person, _limit),
    "roles": Rule("Roles", _roles, _roles_value),
    "not_assignee": Rule("Not the assignee", _not_assignee),
}


def unmet(
    task: Task,
    target: Column,
    source_id: int | None,
    rules: dict,
    source_rules: dict,
    facts: Facts,
) -> list[str]:
    """Every reason the move of `task` from `source_id` into `target` breaks a rule that is on."""
    if source_id == target.id:
        return []  # a reorder inside a column is no move (D2, D8)
    reasons = []
    for rule_id, rule in RULES.items():
        conf = (source_rules if rule.leaving else rules).get(rule_id)
        where = source_id if rule.leaving else target.id
        if conf is None or where not in conf["columns"]:
            continue
        reason = rule.check(Move(task, target, source_id, conf.get("value"), facts))
        if reason:
            reasons.append(reason)
    return reasons


# --- Configuration -----------------------------------------------------------------------------
def validate(rules: dict[str, schemas.ColumnRule], scope: Scope) -> dict:
    """The rules to store; unknown rules, columns, fields, roles or bad values are an error."""
    out = {}
    for rule_id, conf in rules.items():
        rule = RULES.get(rule_id)
        if rule is None:
            raise Invalid(f"unknown column rule {rule_id!r}")
        try:
            columns = _columns(conf.columns, scope)
            value = rule.value(conf.value, scope)
        except Invalid as exc:
            raise Invalid(f"column rule {rule_id!r}: {exc}") from None
        out[rule_id] = {"columns": columns, "value": value}
    return out


async def set_rules(
    db: AsyncSession, principal: Principal, board_id: int, rules: dict[str, schemas.ColumnRule]
) -> Board:
    """Replace a board's rules (project admins). A real change is one `rules_changed` row."""
    missing = f"board {board_id} not found"
    board = await db.get(Board, board_id)
    if board is None:
        raise NotFound(missing)
    await permissions.authorize(db, principal, board.project_id, "administer", missing=missing)
    columns = (
        await db.execute(
            select(Column.id, Column.name)
            .where(Column.board_id == board.id)
            .order_by(Column.position)
        )
    ).all()
    labels = {f.key: f.label for f in await fields.list_defs(db, board.project_id)}
    new = validate(rules, Scope({c.id for c in columns}, set(labels)))
    old = board.rules or {}
    change = {
        "on": [r for r in RULES if r in new and r not in old],
        "off": [r for r in RULES if r in old and r not in new],
        "changed": [r for r in RULES if r in new and r in old and new[r] != old[r]],
    }
    board.rules = new
    if any(change.values()):
        # TT-067: the whole difference in words, with the names as they are now (D5).
        change["diff"] = diff(old, new, {c.id: c.name for c in columns}, labels)
        events.record(db, "board", board.id, "rules_changed", principal, change)
    await db.commit()
    events.publish(
        "board.updated", {"id": board.id, "project_id": board.project_id}, board.project_id
    )
    return board


def drop_column(rules: dict, column_id: int) -> dict:
    """The rules without a deleted column; a rule left with no columns or sources is removed."""
    out = {}
    for rule_id, conf in rules.items():
        columns = [c for c in conf["columns"] if c != column_id]
        value = conf.get("value")
        if rule_id == "allowed_from":
            value = [c for c in value if c != column_id]
            if not value:
                continue
        if columns:
            out[rule_id] = {"columns": columns, "value": value}
    return out


def _value_text(rule_id: str, value: Any, names: dict[int, str], labels: dict[str, str]):
    """A rule's value in words, as the editor says it (`valueText` in lib/columnRules.ts)."""
    match rule_id:
        case "description":
            return f"at least {value} characters" if value else None
        case "dates":
            return {"due": "a due date", "start": "a start date"}.get(value, "both dates")
        case "tag":
            return ", ".join(value) if value else "any tag"
        case "fields":
            return ", ".join(labels.get(k, k) for k in value)
        case "allowed_from":
            return "from " + ", ".join(n for c, n in names.items() if c in value)
        case "per_person":
            return f"{value} per person"
        case "roles":
            return ", ".join(f"{r}s" for r in value)
    return None


def diff(old: dict, new: dict, names: dict[int, str], labels: dict[str, str]) -> list[dict]:
    """What a save changed, rule by rule in words: turned on (columns, value), changed (columns
    added and removed, value before and after), turned off (columns). `names` is in board order."""

    def cols(ids) -> list[str]:
        return [n for c, n in names.items() if c in ids]

    def text(rule_id, conf):
        return _value_text(rule_id, conf.get("value"), names, labels)

    on, changed, off = [], [], []
    for r in RULES:
        if r in new and r not in old:
            on.append({"rule": r, "on": True, "columns": cols(new[r]["columns"]),
                       "value": text(r, new[r])})  # fmt: skip
        elif r in old and r not in new:
            off.append({"rule": r, "off": True, "columns": cols(old[r]["columns"])})
        elif r in new:
            before, after = set(old[r]["columns"]), set(new[r]["columns"])
            entry = {"rule": r, "added": cols(after - before), "removed": cols(before - after)}
            if text(r, old[r]) != text(r, new[r]):
                entry["value"] = [text(r, old[r]), text(r, new[r])]
            if entry["added"] or entry["removed"] or "value" in entry:
                changed.append(entry)
    return on + changed + off


def _diff_part(d: dict) -> str:
    label = RULES[d["rule"]].label if d["rule"] in RULES else d["rule"]
    if d.get("on"):
        value = f" ({d['value']})" if d.get("value") else ""
        return f"turned on {label}{value} for {', '.join(d['columns'])}"
    if d.get("off"):
        return f"turned off {label} on {', '.join(d['columns'])}"
    what = [f"{verb} {', '.join(d[key])}" for key, verb in (("added", "added"),
            ("removed", "removed")) if d.get(key)]  # fmt: skip
    if d.get("value"):
        before, after = d["value"]
        what.append(f"{after or 'no value'} instead of {before or 'no value'}")
    return f"{label}: {', '.join(what)}"


def changed_sentence(payload: dict) -> str:
    """ "Turned on Output for Done; Assignee: added In Progress; turned off Roles on Done", for the
    project activity. Rows from before TT-067 have no `diff` and keep their short sentence."""
    if payload.get("diff"):
        text = "; ".join(_diff_part(d) for d in payload["diff"])
        return text[0].upper() + text[1:]
    parts = [
        f"{verb} {', '.join(r.replace('_', ' ') for r in payload[key])}"
        for key, verb in (("on", "turned on"), ("off", "turned off"), ("changed", "changed"))
        if payload.get(key)
    ]
    text = "; ".join(parts) or "changed the column rules"
    return text[0].upper() + text[1:]


# --- The check and the refusals --------------------------------------------------------------
async def _facts(
    db: AsyncSession,
    principal: Principal,
    board: Board,
    tasks: list[Task],
    exclude: int | None = None,
) -> Facts:
    """What the predicates read about `tasks` entering a column of `board`, in a few queries.
    `exclude`: a task already counted where it is going (a new one, flushed into its column)."""
    columns = list(await db.scalars(select(Column).where(Column.board_id == board.id)))
    stmt = (
        select(Task.column_id, Task.assignee_id, func.count())
        .where(Task.column_id.in_([c.id for c in columns]))
        .group_by(Task.column_id, Task.assignee_id)
    )
    if exclude is not None:
        stmt = stmt.where(Task.id != exclude)
    counts: dict[int, int] = {}
    per_person: dict[tuple[int, int], int] = {}
    for column_id, assignee_id, n in await db.execute(stmt):
        counts[column_id] = counts.get(column_id, 0) + n
        if assignee_id is not None:
            per_person[(column_id, assignee_id)] = n
    ids = [t.id for t in tasks]
    comments = dict(
        (
            await db.execute(
                select(Comment.task_id, func.count())
                .where(Comment.task_id.in_(ids))
                .group_by(Comment.task_id)
            )
        ).all()
    )
    parents = {t.parent_id for t in tasks if t.parent_id is not None}
    parent_done = set(
        await db.scalars(
            select(Task.id)
            .join(Column, Column.id == Task.column_id)
            .where(Task.id.in_(parents), Column.is_done.is_(True))
        )
    )
    return Facts(
        user_id=principal.user_id,
        role=await permissions.role_for(db, principal, board.project_id, board.id),
        names={c.id: c.name for c in columns},
        counts=counts,
        per_person=per_person,
        comments=comments,
        parent_done=parent_done,
        labels={f.key: f.label for f in await fields.list_defs(db, board.project_id)},
    )


async def check(
    db: AsyncSession, principal: Principal, task: Task, target: Column, source_id: int | None
) -> None:
    """Refuse the move of `task` into `target` (from `source_id`; None for a new task) when it
    breaks a rule that is on: one `Invalid` naming every unmet rule. Nobody is exempt (D1)."""
    if source_id == target.id:
        return
    board = await db.get(Board, target.board_id)
    source = await db.get(Column, source_id) if source_id is not None else None
    source_rules = board.rules
    if source is not None and source.board_id != board.id:
        source_rules = (await db.get(Board, source.board_id)).rules
    if not board.rules and not source_rules.get("no_reopening"):
        return
    await links.annotate(db, [task])
    facts = await _facts(db, principal, board, [task], exclude=task.id)
    if source is not None:
        facts.names.setdefault(source.id, source.name)
    reasons = unmet(task, target, source_id, board.rules, source_rules, facts)
    if reasons:
        what = f"move {task.key} to" if source is not None else f"create “{task.title}” in"
        raise Invalid(f"Can't {what} {target.name}: {'; '.join(reasons)}")


async def refusals(db: AsyncSession, principal: Principal, board: Board, tasks: list[Task]) -> None:
    """Set `refused` on each task of the board: the other columns it may not enter, and why, for
    this person (D5). The same predicates as `check`, so the board and a move always agree."""
    if not board.rules:
        return
    facts = await _facts(db, principal, board, tasks)
    for task in tasks:
        task.refused = {
            column.id: reasons
            for column in board.columns
            if (reasons := unmet(task, column, task.column_id, board.rules, board.rules, facts))
        }
