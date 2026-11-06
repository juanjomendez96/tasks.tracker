"""Per-person metrics on the Analytics People tab (TT-024)."""
# ruff: noqa: F811  (the fixtures are imported from test_analytics)

from urllib.parse import urlencode

from app.models import ActivityLog
from tests.test_analytics import (  # noqa: F401  (fixtures)
    _now,
    at,
    project,
    seed,
)


async def log(seed, task, action, when, user, actor="user", payload=None):
    """An activity row by a person (user id), or by Claude on a person's token (actor="claude")."""
    seed.db.add(
        ActivityLog(
            entity_type="task",
            entity_id=task.id,
            action=action,
            actor=actor,
            actor_user_id=user.id if user is not None else None,
            payload=payload or {},
            created_at=at(when),
        )
    )


async def task(seed, created, user, column="Backlog", actor="user", **kw):
    # Seed.task logs `created` without a person: route its log call through ours, which says who.
    async def by(t, action, when, _actor="user", payload=None):
        await log(seed, t, action, when, user, actor, payload)

    seed.log = by
    try:
        return await seed.task(created, column, **kw)
    finally:
        del seed.log  # back to the class method


async def move(seed, t, column, when, user, actor="user"):
    target = seed.columns[column]
    await log(seed, t, "moved", when, user, actor, {"from": t.column_id, "to": target.id})
    t.column_id = target.id


async def people(client, project, expect=200, **params):
    query = urlencode(params)
    r = await client.get(
        f"/api/projects/{project['id']}/analytics/people" + (f"?{query}" if query else "")
    )
    assert r.status_code == expect, r.text
    return r.json()


async def drill(client, project, kpi, expect=200, **params):
    query = urlencode({"kpi": kpi, **params})
    r = await client.get(f"/api/projects/{project['id']}/analytics/tasks?{query}")
    assert r.status_code == expect, r.text
    return r.json()


def row(data, person):
    return next(r for r in data["rows"] if r["person"] == str(person))


async def member(client, project, user, role):
    r = await client.post(
        f"/api/projects/{project['id']}/members", json={"username": user.username, "role": role}
    )
    assert r.status_code == 201, r.text


async def test_done_created_and_commented_per_person(client, project, seed, make_user):
    """TEST-TT-024-01 verifies REQ-TT-024-01: counts, first done entry, Claude row, +N via Claude."""
    eve = await make_user("eve.editor")
    me = client.user
    a = await task(seed, "2026-10-10T09:00:00", eve)
    await move(seed, a, "Done", "2026-10-20T09:00:00", eve)
    b = await task(seed, "2026-10-12T09:00:00", me, actor="claude")  # Claude on my token
    await move(seed, b, "Done", "2026-10-22T09:00:00", me, actor="claude")
    c = await task(seed, "2026-09-01T09:00:00", eve)  # created before the window
    await move(seed, c, "Done", "2026-10-25T09:00:00", eve)
    d = await task(seed, "2026-10-13T09:00:00", me)
    await move(seed, d, "Done", "2026-10-26T09:00:00", eve)  # first done entry: Eve's
    await move(seed, d, "Todo", "2026-10-27T09:00:00", me)
    await move(seed, d, "Done", "2026-10-28T09:00:00", me)
    await log(seed, a, "commented", "2026-10-15T09:00:00", eve)
    await log(seed, a, "commented", "2026-10-16T09:00:00", eve)
    await log(seed, a, "commented", "2026-09-01T09:00:00", eve)  # before the window
    await seed.save()

    data = await people(client, project)
    e = row(data, eve.id)
    assert (e["done"], e["created"], e["commented"], e["via_claude"]) == (3, 1, 2, 0)
    mine = row(data, me.id)
    assert (mine["done"], mine["created"], mine["commented"]) == (0, 1, 0)
    assert mine["via_claude"] == 2  # Claude's done and created on my token
    claude = row(data, "claude")
    assert (claude["done"], claude["created"], claude["username"]) == (1, 1, "Claude")


async def test_reviews_passed_and_sent_back(client, project, seed, db, make_user):
    """TEST-TT-024-02 verifies REQ-TT-024-02: moves out of the review column, picked or default."""
    eve = await make_user("eve.editor")
    a = await task(seed, "2026-10-10T09:00:00", eve, column="Review")
    b = await task(seed, "2026-10-10T09:00:00", eve, column="Review")
    c = await task(seed, "2026-10-10T09:00:00", eve, column="Todo")
    await move(seed, a, "Done", "2026-10-27T09:00:00", eve)  # passed
    await move(seed, b, "In Progress", "2026-10-28T09:00:00", eve)  # sent back
    await move(seed, c, "Review", "2026-10-28T10:00:00", eve)  # into review: not a review
    await seed.save()

    e = row(await people(client, project), eve.id)
    assert (e["reviews_passed"], e["reviews_sent_back"]) == (1, 1)
    picked = row(await people(client, project, review=seed.columns["In Progress"].id), eve.id)
    assert (picked["reviews_passed"], picked["reviews_sent_back"]) == (0, 0)

    seed.columns["Review"].name = "Checking"
    await db.commit()
    e = row(await people(client, project), eve.id)
    assert e["reviews_passed"] is None and e["reviews_sent_back"] is None


async def test_lead_cycle_and_open_created(client, project, seed, make_user):
    """TEST-TT-024-03 verifies REQ-TT-024-03: medians of their done tasks; open created any time."""
    eve = await make_user("eve.editor")
    a = await task(seed, "2026-10-10T00:00:00", eve)
    await move(seed, a, "Todo", "2026-10-12T00:00:00", eve)
    await move(seed, a, "Done", "2026-10-14T00:00:00", eve)  # lead 4 d, cycle 2 d
    b = await task(seed, "2026-10-10T00:00:00", eve)
    await move(seed, b, "Todo", "2026-10-11T00:00:00", eve)
    await move(seed, b, "Done", "2026-10-20T00:00:00", eve)  # lead 10 d, cycle 9 d
    await task(seed, "2026-08-01T00:00:00", eve)  # open, created long before the window
    await task(seed, "2026-10-30T00:00:00", eve)  # open
    await seed.save()

    e = row(await people(client, project), eve.id)
    assert e["lead_median_days"] == 7.0 and e["cycle_median_days"] == 5.5
    assert e["open_created"] == 2
    nobody = row(await people(client, project), client.user.id)
    assert nobody["lead_median_days"] is None and nobody["done"] == 0


async def test_every_number_has_its_list(client, project, seed, make_user):
    """TEST-TT-024-04 verifies REQ-TT-024-04: list length equals the number, for each metric."""
    eve = await make_user("eve.editor")
    a = await task(seed, "2026-10-10T09:00:00", eve, column="Review")
    await move(seed, a, "Done", "2026-10-20T09:00:00", eve)
    b = await task(seed, "2026-10-11T09:00:00", eve)
    await log(seed, b, "commented", "2026-10-15T09:00:00", eve)
    await task(seed, "2026-10-12T09:00:00", client.user, actor="claude")
    await seed.save()

    data = await people(client, project)
    for person in (eve.id, "claude", client.user.id):
        r = row(data, person)
        pairs = {
            "person_done": r["done"],
            "person_created": r["created"],
            "person_commented": r["commented"],
            "person_open_created": r["open_created"],
            "person_reviews": (r["reviews_passed"] or 0) + (r["reviews_sent_back"] or 0),
        }
        for kpi, count in pairs.items():
            listed = await drill(client, project, kpi, person=person)
            assert len(listed) == count, (person, kpi)
    assert [t["key"] for t in await drill(client, project, "person_done", person=eve.id)] == [
        f"{project['key']}-001"
    ]
    await drill(client, project, "person_done", expect=422)  # a person is required


async def test_project_admins_see_everyone(client, project, seed, make_user):
    """TEST-TT-024-05 verifies REQ-TT-024-05: members and active people, disabled ones marked."""
    eve = await make_user("eve.editor")
    gone = await make_user("zed.gone")
    quiet = await make_user("quiet.member")
    await member(client, project, quiet, "reviewer")
    a = await task(seed, "2026-10-10T09:00:00", gone)
    await log(seed, a, "commented", "2026-10-11T09:00:00", eve)
    await seed.save()
    r = await client.patch(f"/api/users/{gone.id}", json={"disabled": True})
    assert r.status_code == 200, r.text

    data = await people(client, project)
    assert "scope" not in data  # TEST-TT-036-02 verifies REQ-TT-036-02: no scope (TT-036)
    names = [r["username"] for r in data["rows"]]
    assert {"eve.editor", "zed.gone", "quiet.member", client.user.username} <= set(names)
    assert row(data, gone.id)["status"] in ("disabled", "removed")
    assert row(data, eve.id)["status"] == "active"
    outsider = await make_user("no.activity")  # neither a member nor active here
    assert str(outsider.id) not in {r["person"] for r in data["rows"]}


async def test_nobody_but_admins_sees_people(client, project, seed, make_user, as_user):
    """TEST-TT-036-01 verifies REQ-TT-036-01: below admin, People is not found, own row included.
    REQ-TT-036-01 supersedes REQ-TT-024-06 (TT-036 reverses TT-024's own-row view)."""
    eve = await make_user("eve.editor")
    rita = await make_user("rita.reviewer")
    otto = await make_user("otto.auditor")
    await member(client, project, eve, "editor")
    await member(client, project, rita, "reviewer")
    await member(client, project, otto, "auditor")
    a = await task(seed, "2026-10-10T09:00:00", eve)
    await move(seed, a, "Done", "2026-10-20T09:00:00", eve)
    await seed.save()

    for user in (eve, rita, otto):
        c = await as_user(user)
        await people(c, project, expect=404)
        await drill(c, project, "person_done", expect=404, person=user.id)
        await drill(c, project, "person_done", expect=404, person=client.user.id)
        await drill(c, project, "person_done", expect=404, person="claude")
        await drill(c, project, "throughput", expect=404)
    assert row(await people(client, project), eve.id)["done"] == 1  # the admin still sees it

    app_auditor = await as_user(await make_user("app.auditor", "auditor"))
    await people(app_auditor, project, expect=404)
    await drill(app_auditor, project, "person_done", expect=404, person=eve.id)
    outsider = await as_user(await make_user("out.sider"))
    await people(outsider, project, expect=404)


async def test_the_project_setting(client, project, make_user, as_user):
    """TEST-TT-024-07 verifies REQ-TT-024-07: on by default, admins turn it off, off is 404."""
    shown = (await client.get(f"/api/projects/{project['id']}")).json()
    assert shown["settings"]["people_metrics"] is True
    eve = await make_user("eve.editor")
    await member(client, project, eve, "editor")
    e = await as_user(eve)
    refused = await e.patch(
        f"/api/projects/{project['id']}", json={"settings": {"people_metrics": False}}
    )
    assert refused.status_code == 403

    r = await client.patch(
        f"/api/projects/{project['id']}", json={"settings": {"people_metrics": False}}
    )
    assert r.status_code == 200 and r.json()["settings"]["people_metrics"] is False
    await people(client, project, expect=404)
    await people(e, project, expect=404)  # TEST-TT-036-02: off is 404 for the admin too
    await drill(client, project, "person_done", expect=404, person=eve.id)

    # Changing another setting keeps this one (settings merge, they are not replaced).
    r = await client.patch(
        f"/api/projects/{project['id']}",
        json={"settings": {"priority_colors": {"high": "#ff0000"}}},
    )
    assert r.status_code == 200, r.text
    assert r.json()["settings"]["people_metrics"] is False
    assert r.json()["settings"]["priority_colors"] == {"high": "#ff0000"}


async def test_rows_are_in_username_order_with_claude_last(client, project, seed, make_user):
    """TEST-TT-024-08 verifies REQ-TT-024-08: order never depends on the numbers."""
    zara = await make_user("zara.busy")
    adam = await make_user("adam.quiet")
    for n in range(3):
        t = await task(seed, f"2026-10-1{n}T09:00:00", zara)
        await move(seed, t, "Done", f"2026-10-2{n}T09:00:00", zara)
    await log(seed, t, "commented", "2026-10-25T09:00:00", adam)
    await seed.save()
    names = [r["username"] for r in (await people(client, project))["rows"]]
    assert names == sorted(names[:-1]) + ["Claude"]
    assert names.index("adam.quiet") < names.index("zara.busy")
