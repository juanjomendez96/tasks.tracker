"""TT-056: column rules, conditions a task must meet before it can move into a column."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from app.mcp_server import mcp
from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)


# --- helpers -------------------------------------------------------------------------------------
def col(team, name: str) -> int:
    return next(c["id"] for c in team["board"]["columns"] if c["name"] == name)


async def set_rules(team, rules: dict, who="pa", board_id=None):
    return await team[who].put(
        f"/api/boards/{board_id or team['board_id']}/rules", json={"rules": rules}
    )


async def turn_on(team, rules: dict, board_id=None):
    r = await set_rules(team, rules, board_id=board_id)
    assert r.status_code == 200, r.text
    return r.json()


async def new_task(team, title="work", who="editor", **extra):
    r = await team[who].post(
        "/api/tasks", json={"project_id": team["project"]["id"], "title": title, **extra}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def move(team, task, column: int, who="editor", **extra):
    return await team[who].post(
        f"/api/tasks/{task['id']}/move", json={"column_id": column, **extra}
    )


async def refused(team, task, column: int, reason: str, who="editor"):
    r = await move(team, task, column, who)
    assert r.status_code == 422, r.text
    assert reason in r.json()["detail"], r.json()["detail"]
    return r.json()["detail"]


async def allowed(team, task, column: int, who="editor"):
    r = await move(team, task, column, who)
    assert r.status_code == 200, r.text
    return r.json()


async def patch(team, task, who="editor", **data):
    r = await team[who].patch(f"/api/tasks/{task['id']}", json=data)
    assert r.status_code == 200, r.text
    return r.json()


async def other_board(team):
    r = await team["pa"].post(
        f"/api/projects/{team['project']['id']}/boards", json={"name": "Bugs"}
    )
    assert r.status_code == 201, r.text
    board = r.json()
    view = (
        await team["pa"].get(f"/api/projects/{team['project']['id']}/boards/{board['slug']}")
    ).json()
    return board, {c["name"]: c["id"] for c in view["columns"]}


# --- Rules as configuration ------------------------------------------------------------------
async def test_project_admins_set_rules_and_bad_rules_are_refused(team):
    """TEST-TT-056-01 verifies REQ-TT-056-01: stored per board, returned with it, validated; admins only."""
    done, review = col(team, "Done"), col(team, "Review")
    pid = team["project"]["id"]
    assert (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()["board"][
        "rules"
    ] == {}

    wanted = {
        "output": {"columns": [done]},
        "description": {"columns": [review, done], "value": 20},
        "allowed_from": {"columns": [done], "value": [review]},
        "roles": {"columns": [done], "value": ["admin", "reviewer"]},
    }
    body = await turn_on(team, wanted)
    assert body["rules"]["output"] == {"columns": [done], "value": None}
    assert body["rules"]["description"] == {"columns": [review, done], "value": 20}
    assert body["rules"]["roles"]["value"] == ["admin", "reviewer"]
    view = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    assert view["board"]["rules"] == body["rules"]
    listed = (await team["editor"].get(f"/api/projects/{pid}/boards")).json()
    assert listed[0]["rules"] == body["rules"]

    _, elsewhere = await other_board(team)
    bad = [
        {"nope": {"columns": [done]}},
        {"output": {"columns": [elsewhere["Done"]]}},
        {"output": {"columns": []}},
        {"output": {"columns": [done], "value": 3}},
        {"description": {"columns": [done], "value": -1}},
        {"dates": {"columns": [done], "value": "soon"}},
        {"tag": {"columns": [done], "value": "bug"}},
        {"fields": {"columns": [done], "value": ["no_such_field"]}},
        {"fields": {"columns": [done], "value": []}},
        {"allowed_from": {"columns": [done], "value": []}},
        {"allowed_from": {"columns": [done], "value": [elsewhere["Todo"]]}},
        {"per_person": {"columns": [done], "value": 0}},
        {"roles": {"columns": [done], "value": ["boss"]}},
        {"roles": {"columns": [done], "value": []}},
    ]
    for rules in bad:
        r = await set_rules(team, rules)
        assert r.status_code == 422, (rules, r.text)
    assert (await set_rules(team, {}, who="editor")).status_code == 403
    assert (await set_rules(team, {}, who="outsider")).status_code == 404
    view = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    assert view["board"]["rules"] == body["rules"]  # nothing changed


async def _rule_rows(team):
    rows = (await team["pa"].get(f"/api/projects/{team['project']['id']}/activity")).json()
    return [r for r in rows if r["action"] == "rules_changed"]


async def test_a_change_of_rules_is_recorded(team):
    """TEST-TT-056-02 verifies REQ-TT-056-02: one row per change, none for the same rules again."""
    done, review = col(team, "Done"), col(team, "Review")
    await turn_on(team, {"output": {"columns": [done]}})
    await turn_on(team, {"output": {"columns": [done]}})
    assert len(await _rule_rows(team)) == 1
    await turn_on(team, {"output": {"columns": [review, done]}, "comment": {"columns": [done]}})
    await turn_on(team, {"comment": {"columns": [done]}})
    rows = await _rule_rows(team)
    assert len(rows) == 3
    newest, middle, first = (r["summary"] for r in rows)
    # The wording is TT-067's (REQ-TT-067-05): labels, columns and values.
    assert "Turned on Output for Done" in first
    assert "turned on comment" in middle.lower() and "output: added review" in middle.lower()
    assert "turned off output" in newest.lower()
    assert rows[0]["entity_type"] == "board" and rows[0]["actor_name"] == "the.pa"


async def test_a_deleted_column_drops_out_of_the_rules(team):
    """TEST-TT-056-03 verifies REQ-TT-056-03: removed from columns and sources; empty rules go."""
    todo, review, done = col(team, "Todo"), col(team, "Review"), col(team, "Done")
    await turn_on(
        team,
        {
            "output": {"columns": [review, done]},
            "allowed_from": {"columns": [done], "value": [todo, review]},
            "comment": {"columns": [review]},
        },
    )
    assert (await team["pa"].delete(f"/api/columns/{review}")).status_code == 204
    view = (await team["pa"].get(f"/api/projects/{team['project']['id']}/boards/board")).json()
    assert view["board"]["rules"] == {
        "output": {"columns": [done], "value": None},
        "allowed_from": {"columns": [done], "value": [todo]},
    }
    assert (await team["pa"].delete(f"/api/columns/{todo}")).status_code == 204
    view = (await team["pa"].get(f"/api/projects/{team['project']['id']}/boards/board")).json()
    assert view["board"]["rules"] == {"output": {"columns": [done], "value": None}}


# --- The check -------------------------------------------------------------------------------
async def test_every_way_into_a_column_is_checked(team):
    """TEST-TT-056-04 verifies REQ-TT-056-04: same board, another board, create, promote; one
    message with every unmet rule; nothing changes; reorders and earlier tasks are left alone."""
    todo, done = col(team, "Todo"), col(team, "Done")
    early, early2 = await new_task(team, "already done"), await new_task(team, "also done")
    await allowed(team, early, done)
    await allowed(team, early2, done)
    await turn_on(team, {"output": {"columns": [done]}, "assignee": {"columns": [done]}})

    task = await new_task(team)
    detail = await refused(team, task, done, "add an output")
    assert detail == f"Can't move {task['key']} to Done: add an output; assign it to someone"
    still = (await team["editor"].get(f"/api/tasks/{task['id']}")).json()
    assert still["column_id"] == task["column_id"]

    # D2: tasks already in Done stay, and reordering them is no move into the column.
    r = await move(team, early, done, after_id=early2["id"])
    assert r.status_code == 200, r.text

    # Another board: its own rules decide.
    bugs, cols = await other_board(team)
    await turn_on(team, {"output": {"columns": [cols["Done"]]}}, board_id=bugs["id"])
    await refused(team, task, cols["Done"], "add an output")
    await allowed(team, task, cols["Todo"])

    # Creating straight into a column, and promoting an idea into it.
    before = len(
        (
            await team["editor"].get("/api/tasks", params={"project_id": team["project"]["id"]})
        ).json()
    )
    r = await team["editor"].post(
        "/api/tasks",
        json={"project_id": team["project"]["id"], "title": "straight in", "column_id": done},
    )
    assert r.status_code == 422 and "add an output" in r.json()["detail"], r.text
    assert "Can't create" in r.json()["detail"]
    idea = (
        await team["editor"].post(
            "/api/ideas", json={"project_id": team["project"]["id"], "title": "Idea"}
        )
    ).json()
    r = await team["editor"].post(
        f"/api/ideas/{idea['id']}/promote", json={"board_id": team["board_id"], "column_id": done}
    )
    assert r.status_code == 422 and "add an output" in r.json()["detail"], r.text
    after = len(
        (
            await team["editor"].get("/api/tasks", params={"project_id": team["project"]["id"]})
        ).json()
    )
    assert after == before
    await allowed(team, (await new_task(team, "fine")), todo)


async def test_nobody_can_override_a_rule(team, client):
    """TEST-TT-056-05 verifies REQ-TT-056-05: application admin, project admin, editor and Claude
    all get the same refusal."""
    done = col(team, "Done")
    r = await team["pa"].post(
        f"/api/projects/{team['project']['id']}/members",
        json={"username": client.username, "role": "admin"},
    )
    assert r.status_code == 201, r.text
    await turn_on(team, {"output": {"columns": [done]}})
    task = await new_task(team)
    team["app_admin"] = client
    for who in ("editor", "pa", "app_admin"):
        await refused(team, task, done, "add an output", who=who)
    with acting_as(team["pa_user"]), pytest.raises(ToolError, match="add an output"):
        await call("move_task", task_id=task["key"], column="Done")


# --- The 19 rules ----------------------------------------------------------------------------
async def test_rule_01_output(team):
    """TEST-TT-056-06 verifies REQ-TT-056-06."""
    done = col(team, "Done")
    await turn_on(team, {"output": {"columns": [done]}})
    task = await new_task(team)
    await refused(team, task, done, "add an output")
    await patch(team, task, output="Shipped")
    await allowed(team, task, done)
    await turn_on(team, {})
    await allowed(team, await new_task(team), done)


async def test_rule_02_assignee(team):
    """TEST-TT-056-07 verifies REQ-TT-056-07."""
    doing = col(team, "In Progress")
    await turn_on(team, {"assignee": {"columns": [doing]}})
    task = await new_task(team)
    await refused(team, task, doing, "assign it to someone")
    await patch(team, task, assignee_id=team["editor_user"].id)
    await allowed(team, task, doing)
    await turn_on(team, {})
    await allowed(team, await new_task(team), doing)


async def test_rule_03_description(team):
    """TEST-TT-056-08 verifies REQ-TT-056-08: any text without a minimum; the minimum when set."""
    review, done = col(team, "Review"), col(team, "Done")
    await turn_on(team, {"description": {"columns": [review]}})
    task = await new_task(team)
    await refused(team, task, review, "add a description")
    await patch(team, task, description="   ")
    await refused(team, task, review, "add a description")
    await patch(team, task, description="Short")
    await allowed(team, task, review)
    await turn_on(team, {"description": {"columns": [done], "value": 20}})
    await refused(team, task, done, "write a description of at least 20 characters")
    await patch(team, task, description="Long enough to say what to do.")
    await allowed(team, task, done)
    await turn_on(team, {})
    await allowed(team, await new_task(team), review)


async def test_rule_04_dates(team):
    """TEST-TT-056-09 verifies REQ-TT-056-09: due, start or both."""
    todo, doing, review = col(team, "Todo"), col(team, "In Progress"), col(team, "Review")
    await turn_on(
        team,
        {
            "dates": {"columns": [todo], "value": "due"},
        },
    )
    task = await new_task(team)
    await refused(team, task, todo, "set a due date")
    await patch(team, task, due_date="2026-12-01")
    await allowed(team, task, todo)
    await turn_on(team, {"dates": {"columns": [doing], "value": "start"}})
    await refused(team, task, doing, "set a start date")
    await patch(team, task, start_date="2026-11-20")
    await allowed(team, task, doing)
    await turn_on(team, {"dates": {"columns": [review], "value": "both"}})
    other = await new_task(team, due_date="2026-12-01")
    await refused(team, other, review, "set a start date and a due date")
    await allowed(team, task, review)
    await turn_on(team, {})
    await allowed(team, other, review)


async def test_rule_05_priority(team):
    """TEST-TT-056-10 verifies REQ-TT-056-10: medium, the default, does not count as chosen."""
    todo = col(team, "Todo")
    await turn_on(team, {"priority": {"columns": [todo]}})
    task = await new_task(team)
    await refused(team, task, todo, "choose a priority other than medium")
    await patch(team, task, priority="low")
    await allowed(team, task, todo)
    await turn_on(team, {})
    await allowed(team, await new_task(team), todo)


async def test_rule_06_tag(team):
    """TEST-TT-056-11 verifies REQ-TT-056-11: any tag, or one of a list."""
    todo, doing = col(team, "Todo"), col(team, "In Progress")
    await turn_on(team, {"tag": {"columns": [todo]}})
    task = await new_task(team)
    await refused(team, task, todo, "add a tag")
    await patch(team, task, tags=["chore"])
    await allowed(team, task, todo)
    await turn_on(team, {"tag": {"columns": [doing], "value": ["bug", "feature"]}})
    await refused(team, task, doing, "add one of the tags bug, feature")
    await patch(team, task, tags=["chore", "bug"])
    await allowed(team, task, doing)
    await turn_on(team, {})
    await allowed(team, await new_task(team), todo)


async def test_rule_07_milestone(team):
    """TEST-TT-056-12 verifies REQ-TT-056-12."""
    done = col(team, "Done")
    milestone = (
        await team["pa"].post(
            f"/api/projects/{team['project']['id']}/milestones",
            json={"name": "Beta", "target_date": "2026-12-31"},
        )
    ).json()
    await turn_on(team, {"milestone": {"columns": [done]}})
    task = await new_task(team)
    await refused(team, task, done, "put it in a milestone")
    await patch(team, task, who="pa", milestone_id=milestone["id"])
    await allowed(team, task, done)
    await turn_on(team, {})
    await allowed(team, await new_task(team), done)


async def test_rule_08_custom_fields(team):
    """TEST-TT-056-13 verifies REQ-TT-056-13: every listed field needs a value; deleted fields
    no longer count."""
    review = col(team, "Review")
    pid = team["project"]["id"]
    field = (
        await team["pa"].post(
            f"/api/projects/{pid}/fields", json={"label": "Skill", "type": "text"}
        )
    ).json()
    await turn_on(team, {"fields": {"columns": [review], "value": [field["key"]]}})
    task = await new_task(team)
    await refused(team, task, review, "fill in Skill")
    await patch(team, task, fields={field["key"]: "python"})
    await allowed(team, task, review)
    assert (await team["pa"].delete(f"/api/fields/{field['id']}")).status_code == 204
    await allowed(team, await new_task(team), review)
    await turn_on(team, {})
    await allowed(team, await new_task(team), review)


async def test_rule_09_pull_request(team):
    """TEST-TT-056-14 verifies REQ-TT-056-14."""
    review = col(team, "Review")
    await turn_on(team, {"pull_request": {"columns": [review]}})
    task = await new_task(team)
    await refused(team, task, review, "link a pull request")
    await patch(team, task, pull_requests=["https://github.com/acme/app/pull/1"])
    await allowed(team, task, review)
    await turn_on(team, {})
    await allowed(team, await new_task(team), review)


async def test_rule_10_comment(team):
    """TEST-TT-056-15 verifies REQ-TT-056-15."""
    done = col(team, "Done")
    await turn_on(team, {"comment": {"columns": [done]}})
    task = await new_task(team)
    await refused(team, task, done, "add a comment")
    r = await team["editor"].post(f"/api/tasks/{task['id']}/comments", json={"body": "Found it"})
    assert r.status_code == 201, r.text
    await allowed(team, task, done)
    await turn_on(team, {})
    await allowed(team, await new_task(team), done)


async def test_rule_11_not_blocked(team):
    """TEST-TT-056-16 verifies REQ-TT-056-16: an open blocker refuses; a done one does not."""
    review, done = col(team, "Review"), col(team, "Done")
    task, blocker = await new_task(team, "blocked"), await new_task(team, "blocker")
    r = await team["editor"].post(
        f"/api/tasks/{task['id']}/links", json={"other_id": blocker["id"], "kind": "blocked_by"}
    )
    assert r.status_code == 201, r.text
    await turn_on(team, {"not_blocked": {"columns": [review]}})
    await refused(team, task, review, "finish the tasks that block it")
    await allowed(team, blocker, done)
    await allowed(team, task, review)
    await allowed(team, blocker, col(team, "Todo"))  # the blocker is open again
    await turn_on(team, {})
    await allowed(team, task, done)


async def test_rule_12_subtasks_done(team):
    """TEST-TT-056-17 verifies REQ-TT-056-17."""
    review, done = col(team, "Review"), col(team, "Done")
    parent = await new_task(team, "parent")
    child = await new_task(team, "child", parent_id=parent["id"])
    await turn_on(team, {"subtasks_done": {"columns": [review]}})
    await refused(team, parent, review, "close its 1 open subtask")
    await allowed(team, child, done)
    await allowed(team, parent, review)
    await allowed(team, child, col(team, "Todo"))
    await turn_on(team, {})
    await allowed(team, parent, done)


async def test_rule_13_parent_not_done(team):
    """TEST-TT-056-18 verifies REQ-TT-056-18."""
    review, done = col(team, "Review"), col(team, "Done")
    parent = await new_task(team, "parent")
    child = await new_task(team, "child", parent_id=parent["id"])
    await allowed(team, parent, done)
    await turn_on(team, {"parent_not_done": {"columns": [review]}})
    await refused(team, child, review, "its parent is already done")
    await allowed(team, parent, col(team, "Todo"))
    await allowed(team, child, review)
    await allowed(team, parent, done)
    await turn_on(team, {})
    await allowed(team, child, col(team, "In Progress"))


async def test_rule_14_allowed_from(team):
    """TEST-TT-056-19 verifies REQ-TT-056-19: only from the listed columns; a new task comes from
    nowhere."""
    review, done = col(team, "Review"), col(team, "Done")
    await turn_on(team, {"allowed_from": {"columns": [done], "value": [review]}})
    task = await new_task(team)
    await refused(team, task, done, "it can only come from Review")
    await allowed(team, task, review)
    await allowed(team, task, done)
    r = await team["editor"].post(
        "/api/tasks", json={"project_id": team["project"]["id"], "title": "x", "column_id": done}
    )
    assert r.status_code == 422 and "it can only come from Review" in r.json()["detail"]
    await turn_on(team, {})
    await allowed(team, await new_task(team), done)


async def test_rule_15_no_reopening(team):
    """TEST-TT-056-20 verifies REQ-TT-056-20: no way out of the listed columns, not even to
    another board."""
    todo, done = col(team, "Todo"), col(team, "Done")
    task = await new_task(team)
    await allowed(team, task, done)
    await turn_on(team, {"no_reopening": {"columns": [done]}})
    await refused(team, task, todo, "tasks cannot leave Done")
    _, cols = await other_board(team)
    await refused(team, task, cols["Todo"], "tasks cannot leave Done")
    other = await new_task(team)
    await allowed(team, other, todo)  # leaving another column is fine
    await turn_on(team, {})
    await allowed(team, task, todo)


async def test_rule_16_hard_wip_limit(team):
    """TEST-TT-056-21 verifies REQ-TT-056-21: the limit refuses instead of warning."""
    doing = col(team, "In Progress")
    first, second = await new_task(team, "first"), await new_task(team, "second")
    await allowed(team, first, doing)
    await turn_on(team, {"hard_wip": {"columns": [doing]}})
    await allowed(team, second, doing)  # no limit set: nothing to enforce
    await allowed(team, second, col(team, "Todo"))
    r = await team["pa"].patch(f"/api/columns/{doing}", json={"wip_limit": 1})
    assert r.status_code == 200, r.text
    await refused(team, second, doing, "In Progress is at its limit of 1")
    await turn_on(team, {})
    await allowed(team, second, doing)  # over the limit: a warning only, as before


async def test_rule_17_per_person_limit(team):
    """TEST-TT-056-22 verifies REQ-TT-056-22: per assignee; unassigned tasks have no limit."""
    doing = col(team, "In Progress")
    editor_id, pa_id = team["editor_user"].id, team["pa_user"].id
    first = await new_task(team, "first", assignee_id=editor_id)
    await allowed(team, first, doing)
    await turn_on(team, {"per_person": {"columns": [doing], "value": 1}})
    second = await new_task(team, "second", assignee_id=editor_id)
    await refused(team, second, doing, "its assignee already has 1 task in In Progress")
    await allowed(team, await new_task(team, "pa's", assignee_id=pa_id), doing)
    await allowed(team, await new_task(team, "nobody's"), doing)
    await turn_on(team, {})
    await allowed(team, second, doing)


async def test_rule_18_roles(team):
    """TEST-TT-056-23 verifies REQ-TT-056-23: the mover's role on the board."""
    done = col(team, "Done")
    await turn_on(team, {"roles": {"columns": [done], "value": ["admin"]}})
    task = await new_task(team)
    await refused(team, task, done, "only admins can move tasks into Done")
    with (
        acting_as(team["editor_user"]),
        pytest.raises(ToolError, match="only admins can move tasks into Done"),
    ):
        await call("move_task", task_id=task["key"], column="Done")
    await allowed(team, task, done, who="pa")
    await turn_on(team, {"roles": {"columns": [done], "value": ["admin", "reviewer"]}})
    other = await new_task(team)
    await refused(team, other, done, "only admins and reviewers can move tasks into Done")
    await turn_on(team, {})
    await allowed(team, other, done)


async def test_rule_19_not_the_assignee(team):
    """TEST-TT-056-24 verifies REQ-TT-056-24: four eyes; Claude counts as its owner."""
    review = col(team, "Review")
    await turn_on(team, {"not_assignee": {"columns": [review]}})
    task = await new_task(team, assignee_id=team["editor_user"].id)
    await refused(team, task, review, "someone other than its assignee must move it")
    with (
        acting_as(team["editor_user"]),
        pytest.raises(ToolError, match="someone other than its assignee"),
    ):
        await call("move_task", task_id=task["key"], column="Review")
    await allowed(team, task, review, who="pa")
    await turn_on(team, {})
    await allowed(team, task, col(team, "Done"))


# --- What the viewer and Claude see ----------------------------------------------------------
def _task_in(view, task_id):
    return next(t for c in view["columns"] for t in c["tasks"] if t["id"] == task_id)


async def test_the_board_says_which_columns_a_task_may_not_enter(team):
    """TEST-TT-056-25 verifies REQ-TT-056-25: per task, per column, for the viewer."""
    review, done = col(team, "Review"), col(team, "Done")
    pid = team["project"]["id"]
    task = await new_task(team, assignee_id=team["editor_user"].id)
    view = (await team["editor"].get(f"/api/projects/{pid}/boards/board")).json()
    assert _task_in(view, task["id"])["refused"] == {}

    await turn_on(team, {"output": {"columns": [done]}, "not_assignee": {"columns": [review]}})
    view = (await team["editor"].get(f"/api/projects/{pid}/boards/board")).json()
    assert _task_in(view, task["id"])["refused"] == {
        str(review): ["someone other than its assignee must move it"],
        str(done): ["add an output"],
    }
    view = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    assert _task_in(view, task["id"])["refused"] == {str(done): ["add an output"]}


async def test_claude_reads_the_rules_and_cannot_change_them(team):
    """TEST-TT-056-26 verifies REQ-TT-056-26: rules and refusals in get_board, ToolError on a
    refused move or create, and no tool that changes rules."""
    done = col(team, "Done")
    await turn_on(team, {"output": {"columns": [done]}})
    task = await new_task(team)
    with acting_as(team["pa_user"]):
        board = payload(await call("get_board", project=team["project"]["slug"]))
        assert board["board"]["rules"] == {"output": {"columns": [done], "value": None}}
        listed = next(t for c in board["columns"] for t in c["tasks"] if t["id"] == task["id"])
        assert listed["refused"] == {str(done): ["add an output"]}
        with pytest.raises(ToolError, match=f"Can't move {task['key']} to Done: add an output"):
            await call("move_task", task_id=task["key"], column="Done")
        with pytest.raises(ToolError, match="add an output"):
            await call("create_task", project=team["project"]["slug"], title="x", column="Done")
    tools = await mcp.list_tools()
    move_args = next(t for t in tools if t.name == "move_task").input_schema["properties"]
    assert "task_id" in move_args  # the schemas are read for real
    for tool in tools:
        assert "rule" not in tool.name
        assert "rules" not in (tool.input_schema or {}).get("properties", {}), tool.name


# --- TT-067: one save, one row with the full diff; the history; every way in -----------------
async def test_one_save_with_several_changes_writes_one_row_with_the_full_diff(team):
    """TEST-TT-067-05 verifies REQ-TT-067-05: rules on, off and changed (columns and value) in one
    `rules_changed` row, with column names as they were, and a sentence that says all of it."""
    todo, prog, review = col(team, "Todo"), col(team, "In Progress"), col(team, "Review")
    await turn_on(
        team,
        {
            "assignee": {"columns": [todo]},
            "hard_wip": {"columns": [review]},
            "per_person": {"columns": [prog], "value": 3},
        },
    )
    before = len(await _rule_rows(team))
    await turn_on(
        team,
        {
            "description": {"columns": [todo, prog], "value": 20},
            "assignee": {"columns": [todo, prog]},
            "per_person": {"columns": [prog], "value": 2},
        },
    )
    rows = await _rule_rows(team)
    assert len(rows) == before + 1
    assert rows[0]["summary"] == (
        "Turned on Description (at least 20 characters) for Todo, In Progress; "
        "Assignee: added In Progress; Per-person limit: 2 per person instead of 3 per person; "
        "turned off Hard limit on Review (board)"
    )
    # Renaming a column later does not rewrite what was recorded.
    r = await team["pa"].patch(f"/api/columns/{prog}", json={"name": "Doing"})
    assert r.status_code == 200, r.text
    assert (await _rule_rows(team))[0]["summary"] == rows[0]["summary"]


async def test_a_board_lists_its_recent_rule_changes(team):
    """TEST-TT-067-06 verifies REQ-TT-067-06: newest first, who and when, a limit, 404 for outsiders."""
    done, review = col(team, "Done"), col(team, "Review")
    await turn_on(team, {"output": {"columns": [done]}})
    await turn_on(team, {"output": {"columns": [done, review]}})
    await turn_on(team, {})
    bugs, cols = await other_board(team)
    await turn_on(team, {"comment": {"columns": [cols["Done"]]}}, board_id=bugs["id"])

    url = f"/api/boards/{team['board_id']}/rules/changes"
    r = await team["editor"].get(url)
    assert r.status_code == 200, r.text
    rows = r.json()
    assert [row["summary"] for row in rows] == [
        "Turned off Output on Review, Done (board)",
        "Output: added Review (board)",
        "Turned on Output for Done (board)",
    ]
    assert {row["actor_name"] for row in rows} == {"the.pa"}
    assert all(row["created_at"] for row in rows)
    assert len((await team["editor"].get(url, params={"limit": 2})).json()) == 2
    assert (await team["editor"].get(url, params={"limit": 21})).status_code == 422
    assert (await team["outsider"].get(url)).status_code == 404


async def test_every_way_into_a_ruled_column_is_refused(team):
    """TEST-TT-067-08 verifies REQ-TT-067-10: with "assignee" on Todo and every column after it,
    an unassigned task gets in by no REST route or MCP tool, and nothing changes."""
    names = ["Todo", "In Progress", "Review", "Done"]
    await turn_on(team, {"assignee": {"columns": [col(team, n) for n in names]}})
    bugs, cols = await other_board(team)
    await turn_on(team, {"assignee": {"columns": [cols[n] for n in names]}}, board_id=bugs["id"])
    pid, slug = team["project"]["id"], team["project"]["slug"]
    reason = "assign it to someone"

    async def count():
        return len((await team["pa"].get("/api/tasks", params={"project_id": pid})).json())

    task = await new_task(team, "unassigned")  # Backlog: no rule
    start = await count()
    for name in names:  # REST move, same board (skipping is no way round: every column is ruled)
        await refused(team, task, col(team, name), reason)
        await refused(team, task, cols[name], reason)  # REST move to another board
    with acting_as(team["pa_user"]):
        for name in names:
            with pytest.raises(ToolError, match=reason):
                await call("move_task", task_id=task["key"], column=name)
            with pytest.raises(ToolError, match=reason):
                await call("move_task", task_id=task["key"], column=name, board=bugs["slug"])
            with pytest.raises(ToolError, match=reason):
                await call("create_task", project=slug, title="x", column=name)
    still = (await team["pa"].get(f"/api/tasks/{task['id']}")).json()
    assert still["column_id"] == task["column_id"]

    for name in names:  # REST create straight into the column
        r = await team["editor"].post(
            "/api/tasks", json={"project_id": pid, "title": "in", "column_id": col(team, name)}
        )
        assert r.status_code == 422 and reason in r.json()["detail"], r.text

    idea = (await team["editor"].post("/api/ideas", json={"project_id": pid, "title": "I"})).json()
    r = await team["editor"].post(
        f"/api/ideas/{idea['id']}/promote",
        json={"board_id": team["board_id"], "column_id": col(team, "In Progress")},
    )
    assert r.status_code == 422 and reason in r.json()["detail"], r.text
    note = (await team["editor"].post(f"/api/projects/{pid}/notes", json={"text": "A note"})).json()
    r = await team["editor"].post(
        f"/api/notes/{note['id']}/to-task", json={"board": "board", "column": "In Progress"}
    )
    assert r.status_code == 422 and reason in r.json()["detail"], r.text
    with acting_as(team["pa_user"]):
        with pytest.raises(ToolError, match=reason):
            await call("promote_idea", idea_id=idea["id"], column="Review")
        with pytest.raises(ToolError, match=reason):
            await call("note_to_task", note=note["id"], board=bugs["slug"], column="Done")
    assert await count() == start
    idea_now = (await team["editor"].get(f"/api/ideas/{idea['id']}")).json()
    assert idea_now["status"] != "promoted"

    # Assigned, the same task gets in.
    await patch(team, task, assignee_id=team["editor_user"].id)
    await allowed(team, task, col(team, "In Progress"))
