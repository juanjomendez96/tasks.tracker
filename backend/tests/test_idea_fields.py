"""TT-070: custom fields on ideas, from the project's shared field definitions."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from sqlalchemy import select

from app.models import ActivityLog, Idea, Task
from tests.test_permissions import team  # noqa: F401  (fixture)


async def _field(team, label, applies_to=None, type="text", **extra):
    body = {"label": label, "type": type, **extra}
    if applies_to:
        body["applies_to"] = applies_to
    r = await team["pa"].post(f"/api/projects/{team['project']['id']}/fields", json=body)
    assert r.status_code == 201, r.text
    return r.json()


async def _idea(team, who="editor", **extra):
    r = await team[who].post(
        "/api/ideas", json={"project_id": team["project"]["id"], "title": "an idea", **extra}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def _patch(team, idea, fields, who="editor"):
    return await team[who].patch(f"/api/ideas/{idea['id']}", json={"fields": fields})


async def test_a_definition_applies_to_tasks_by_default(team):
    """TEST-TT-070-01 verifies REQ-TT-070-01: default tasks; an ideas field is not a task field
    (board view, task values); only a project admin sets it."""
    pid = team["project"]["id"]
    plain = await _field(team, "Skill")
    assert plain["applies_to"] == "tasks"
    customer = await _field(team, "Customer", "ideas")
    both = await _field(team, "Source", "both")
    assert (customer["applies_to"], both["applies_to"]) == ("ideas", "both")

    board = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    assert [f["key"] for f in board["fields"]] == ["skill", "source"]  # tasks and both
    every = (await team["pa"].get(f"/api/projects/{pid}/fields")).json()
    assert [f["key"] for f in every] == ["skill", "customer", "source"]

    refused = await team["editor"].post(
        "/api/tasks", json={"project_id": pid, "title": "t", "fields": {"customer": "acme"}}
    )
    assert refused.status_code == 422 and "unknown field" in refused.json()["detail"]
    ok = await team["editor"].post(
        "/api/tasks", json={"project_id": pid, "title": "t", "fields": {"source": "web"}}
    )
    assert ok.status_code == 201

    nope = await team["editor"].post(
        f"/api/projects/{pid}/fields", json={"label": "X", "type": "text", "applies_to": "ideas"}
    )
    assert nope.status_code == 403
    assert (
        await team["editor"].patch(f"/api/fields/{both['id']}", json={"applies_to": "ideas"})
    ).status_code == 403
    bad = await team["pa"].post(
        f"/api/projects/{pid}/fields", json={"label": "Y", "type": "text", "applies_to": "nope"}
    )
    assert bad.status_code == 422


async def test_idea_values_are_validated_merged_and_cleared(team):
    """TEST-TT-070-02 verifies REQ-TT-070-02."""
    await _field(team, "Customer", "ideas")
    await _field(team, "Value", "both", type="number")
    await _field(team, "Skill")  # a task field
    await _field(
        team, "Tier", "ideas", type="select", options=[{"value": "gold"}, {"value": "tin"}]
    )

    made = await _idea(team, fields={"customer": "acme"})
    assert made["fields"] == {"customer": "acme"}

    r = await _patch(team, made, {"value": 5})
    assert r.status_code == 200 and r.json()["fields"] == {"customer": "acme", "value": 5}
    r = await _patch(team, made, {"customer": None})
    assert r.json()["fields"] == {"value": 5}

    for bad, message in [
        ({"skill": "x"}, "unknown field"),  # a tasks-only key
        ({"nope": "x"}, "unknown field"),
        ({"value": "high"}, "expects a number"),
        ({"tier": "bronze"}, "must be one of"),
    ]:
        r = await _patch(team, made, bad)
        assert r.status_code == 422 and message in r.json()["detail"], (bad, r.text)
    clear_unknown = await _patch(team, made, {"nope": None})
    assert clear_unknown.status_code == 422
    r = await team["editor"].post(
        "/api/ideas", json={"project_id": team["project"]["id"], "title": "x", "fields": {"a": 1}}
    )
    assert r.status_code == 422

    got = (await team["reviewer"].get(f"/api/ideas/{made['id']}")).json()
    assert got["fields"] == {"value": 5}
    listed = (await team["reviewer"].get(f"/api/ideas?project={team['project']['id']}")).json()
    assert listed[0]["fields"] == {"value": 5}
    assert (await _patch(team, made, None)).status_code == 200  # null means no change


async def test_idea_fields_follow_the_idea_access(team):
    """TEST-TT-070-03 verifies REQ-TT-070-03: write to set, 404 outside the project."""
    await _field(team, "Customer", "ideas")
    idea = await _idea(team)
    assert (await _patch(team, idea, {"customer": "a"}, "reviewer")).status_code == 403
    assert (await _patch(team, idea, {"customer": "a"}, "auditor")).status_code == 403
    assert (await _patch(team, idea, {"customer": "a"}, "outsider")).status_code == 404
    assert (await team["outsider"].get(f"/api/ideas/{idea['id']}")).status_code == 404
    assert (await _patch(team, idea, {"customer": "a"}, "editor")).status_code == 200
    assert (await _patch(team, idea, {"customer": "b"}, "pa")).status_code == 200
    seen = (await team["auditor"].get(f"/api/ideas/{idea['id']}")).json()
    assert seen["fields"] == {"customer": "b"}


async def test_a_real_change_of_idea_fields_is_one_history_row(team, db):
    """TEST-TT-070-04 verifies REQ-TT-070-04."""
    await _field(team, "Customer", "ideas")
    await _field(team, "Value", "ideas", type="number")
    idea = await _idea(team)

    async def rows():
        stmt = select(ActivityLog).where(
            ActivityLog.entity_type == "idea",
            ActivityLog.entity_id == idea["id"],
            ActivityLog.action == "updated",
        )
        return list((await db.scalars(stmt.order_by(ActivityLog.id))).all())

    assert len(await rows()) == 0
    await _patch(team, idea, {"customer": "acme"})
    await _patch(team, idea, {"customer": "acme"})  # the same again
    await _patch(team, idea, {"customer": "zed", "value": 3})
    await _patch(team, idea, {"value": None})
    found = await rows()
    assert [r.payload for r in found] == [
        {"fields": ["customer"]},
        {"fields": ["customer", "value"]},
        {"fields": ["value"]},
    ]
    assert found[0].actor_user_id == team["editor_user"].id


async def test_narrowing_or_deleting_a_field_removes_the_values_it_no_longer_covers(team, db):
    """TEST-TT-070-05 verifies REQ-TT-070-05."""
    pid = team["project"]["id"]
    shared = await _field(team, "Source", "both")
    await _field(team, "Other", "both")
    idea = await _idea(team, fields={"source": "web", "other": "o"})
    task = (
        await team["editor"].post(
            "/api/tasks",
            json={"project_id": pid, "title": "t", "fields": {"source": "web", "other": "o"}},
        )
    ).json()

    async def values():
        i, t = await db.get(Idea, idea["id"]), await db.get(Task, task["id"])
        await db.refresh(i)
        await db.refresh(t)
        return i.fields, t.fields

    # both -> tasks: ideas lose it
    r = await team["pa"].patch(f"/api/fields/{shared['id']}", json={"applies_to": "tasks"})
    assert r.status_code == 200 and r.json()["applies_to"] == "tasks"
    assert await values() == ({"other": "o"}, {"source": "web", "other": "o"})
    # tasks -> ideas: tasks lose it
    await team["pa"].patch(f"/api/fields/{shared['id']}", json={"applies_to": "ideas"})
    assert await values() == ({"other": "o"}, {"other": "o"})
    # widening removes nothing
    await team["pa"].patch(f"/api/fields/{shared['id']}", json={"applies_to": "both"})
    assert await values() == ({"other": "o"}, {"other": "o"})
    # delete strips both sides
    other = next(
        f
        for f in (await team["pa"].get(f"/api/projects/{pid}/fields")).json()
        if f["key"] == "other"
    )
    assert (await team["pa"].delete(f"/api/fields/{other['id']}")).status_code == 204
    assert await values() == ({}, {})


async def test_promotion_copies_the_values_that_apply_to_both(team):
    """TEST-TT-070-06 verifies REQ-TT-070-06."""
    await _field(team, "Customer", "ideas")
    await _field(team, "Source", "both")
    pick = await _field(
        team, "Tier", "both", type="select", options=[{"value": "gold"}, {"value": "tin"}]
    )
    idea = await _idea(team, fields={"customer": "acme", "source": "web", "tier": "gold"})
    one = await team["editor"].post(f"/api/ideas/{idea['id']}/promote", json={})
    assert one.status_code in (200, 201), one.text
    task_ids = [t["id"] for t in one.json()]
    got = (await team["editor"].get(f"/api/tasks/{task_ids[0]}")).json()
    assert got["fields"] == {"source": "web", "tier": "gold"}

    # an option removed since: skipped, promotion still works, for each task of a split
    again = await _idea(team, fields={"source": "web", "tier": "gold"})
    r = await team["pa"].patch(f"/api/fields/{pick['id']}", json={"options": [{"value": "tin"}]})
    assert r.status_code == 200
    split = await team["editor"].post(
        f"/api/ideas/{again['id']}/promote", json={"titles": ["one", "two"]}
    )
    assert split.status_code in (200, 201), split.text
    tasks = split.json()
    assert len(tasks) == 2
    for t in tasks:
        assert (await team["editor"].get(f"/api/tasks/{t['id']}")).json()["fields"] == {
            "source": "web"
        }


async def test_an_ideas_only_key_is_refused_on_task_create_and_update(team):
    """TEST-TT-070-01 verifies REQ-TT-070-01: on create and on update, as an unknown field."""
    pid = team["project"]["id"]
    await _field(team, "Customer", "ideas")
    task = (await team["editor"].post("/api/tasks", json={"project_id": pid, "title": "t"})).json()
    for body in ({"fields": {"customer": "acme"}}, {"fields": {"customer": None}}):
        r = await team["editor"].patch(f"/api/tasks/{task['id']}", json=body)
        assert r.status_code == 422 and "unknown field" in r.json()["detail"], r.text


async def test_the_field_list_of_a_hidden_project_is_a_404(team):
    """TEST-TT-070-03 verifies REQ-TT-070-03: definitions (with applies_to) follow project access."""
    pid = team["project"]["id"]
    await _field(team, "Customer", "ideas")
    assert (await team["outsider"].get(f"/api/projects/{pid}/fields")).status_code == 404
    seen = await team["reviewer"].get(f"/api/projects/{pid}/fields")
    assert seen.status_code == 200 and seen.json()[0]["applies_to"] == "ideas"


async def test_a_field_narrowed_to_ideas_stops_showing_on_cards(team):
    """TEST-TT-070-05 verifies REQ-TT-070-05: show_on_card is reset, so widening later does not
    bring the field back onto task cards."""
    pid = team["project"]["id"]
    field = await _field(team, "Source", "both", show_on_card=True)
    assert field["show_on_card"] is True
    r = await team["pa"].patch(f"/api/fields/{field['id']}", json={"applies_to": "ideas"})
    assert r.json()["show_on_card"] is False
    r = await team["pa"].patch(f"/api/fields/{field['id']}", json={"applies_to": "both"})
    assert r.json()["show_on_card"] is False
    board = (await team["pa"].get(f"/api/projects/{pid}/boards/board")).json()
    assert [f["show_on_card"] for f in board["fields"]] == [False]
    # an explicit value in the same request wins
    again = await team["pa"].patch(
        f"/api/fields/{field['id']}", json={"applies_to": "ideas", "show_on_card": True}
    )
    assert again.json()["show_on_card"] is True


async def test_a_stale_select_value_is_skipped_on_a_single_promotion(team):
    """TEST-TT-070-06 verifies REQ-TT-070-06: one task, an option removed after the value was set."""
    pick = await _field(
        team, "Tier", "both", type="select", options=[{"value": "gold"}, {"value": "tin"}]
    )
    await _field(team, "Source", "both")
    idea = await _idea(team, fields={"tier": "gold", "source": "web"})
    await team["pa"].patch(f"/api/fields/{pick['id']}", json={"options": [{"value": "tin"}]})
    r = await team["editor"].post(f"/api/ideas/{idea['id']}/promote", json={})
    assert r.status_code in (200, 201), r.text
    assert r.json()[0]["fields"] == {"source": "web"}


async def test_a_split_promotion_copies_the_shared_values_to_every_task(team):
    """TEST-TT-070-06 verifies REQ-TT-070-06: each task of a split gets them."""
    await _field(team, "Customer", "ideas")
    await _field(team, "Source", "both")
    idea = await _idea(team, fields={"customer": "acme", "source": "web"})
    r = await team["editor"].post(
        f"/api/ideas/{idea['id']}/promote", json={"titles": ["a", "b", "c"]}
    )
    assert r.status_code in (200, 201), r.text
    assert [t["fields"] for t in r.json()] == [{"source": "web"}] * 3
