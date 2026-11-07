"""TT-059: @mentions in task comments, and the in-app notifications they make."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import asyncio
from datetime import timedelta

from sqlalchemy import func, select

from app.models import Notification
from app.services import events, scheduler
from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import _subscribed, _take, a_task, team  # noqa: F401  (fixture)


async def _comment(team, task, body, who="editor"):
    r = await team[who].post(f"/api/tasks/{task['id']}/comments", json={"body": body})
    assert r.status_code == 201, r.text
    return r.json()


async def _mine(team, who, query=""):
    r = await team[who].get(f"/api/me/notifications{query}")
    assert r.status_code == 200, r.text
    return r.json()


async def _count(db):
    return await db.scalar(select(func.count()).select_from(Notification))


async def _disabled_member(team, client, make_user):
    gone = await make_user("gone.member", "user")
    r = await team["pa"].post(
        f"/api/projects/{team['project']['id']}/members",
        json={"username": "gone.member", "role": "editor"},
    )
    assert r.status_code == 201, r.text
    off = await client.patch(f"/api/users/{gone.id}", json={"disabled": True})
    assert off.status_code == 200, off.text
    return gone


async def test_a_mention_notifies_each_person_once(team):
    """TEST-TT-059-01 verifies REQ-TT-059-01: the saved text decides; case, repeats and a trailing
    full stop do not matter; an e-mail address mentions nobody; Claude's comments notify too."""
    task = await a_task(team, "Ship the release")
    comment = await _comment(
        team,
        task,
        "Look @the.reviewer and @The.Reviewer. Ask @the.pa. Not mail@the.auditor though.",
    )
    reviewer = await _mine(team, "reviewer")
    assert reviewer["unread"] == 1
    [item] = reviewer["items"]
    assert item["kind"] == "mention"
    assert item["actor"] == "user"
    assert item["actor_username"] == "the.editor"
    assert item["access"] is True
    assert item["read_at"] is None
    assert item["comment_id"] == comment["id"]
    assert item["task"] == {
        "id": task["id"],
        "key": task["key"],
        "title": "Ship the release",
        "project_slug": team["project"]["slug"],
        "board_slug": "board",
    }
    assert (await _mine(team, "pa"))["unread"] == 1
    assert (await _mine(team, "auditor"))["unread"] == 0

    with acting_as(team["pa_user"]):
        await call("add_comment", task_id=task["key"], text="@the.auditor have a look")
    [by_claude] = (await _mine(team, "auditor"))["items"]
    assert by_claude["actor"] == "claude"
    assert by_claude["actor_username"] == "the.pa"


async def test_mentioning_someone_who_cannot_see_the_task_is_silent(team, client, make_user, db):
    """TEST-TT-059-02 verifies REQ-TT-059-02: outsiders, application auditors, disabled members
    and unknown names: the comment is saved as written and nobody is told."""
    await _disabled_member(team, client, make_user)
    task = await a_task(team)
    body = "@the.outsider @app.auditor @gone.member @nobody.here"
    r = await team["editor"].post(f"/api/tasks/{task['id']}/comments", json={"body": body})
    assert r.status_code == 201, r.text
    assert r.json()["body"] == body
    assert await _count(db) == 0

    # A personal project: only its owner could be told (and the owner is the author here).
    personal = (await team["editor"].get("/api/me/personal")).json()
    mine = await team["editor"].post(
        "/api/tasks", json={"project_id": personal["id"], "title": "private"}
    )
    assert mine.status_code == 201, mine.text
    await _comment(team, mine.json(), "@the.reviewer @the.pa")
    assert await _count(db) == 0


async def test_mentioning_yourself_sends_nothing(team, db):
    """TEST-TT-059-03 verifies REQ-TT-059-03: in the UI and through Claude with your token."""
    task = await a_task(team)
    await _comment(team, task, "note to self, @the.editor")
    with acting_as(team["editor_user"]):
        await call("add_comment", task_id=task["id"], text="@the.editor done")
    assert await _count(db) == 0


async def test_a_person_lists_only_their_own_notifications_newest_first(team):
    """TEST-TT-059-04 verifies REQ-TT-059-04: own rows only, newest first, paged, with the
    unread count of all of them."""
    task = await a_task(team)
    for n in range(3):
        await _comment(team, task, f"{n}: @the.reviewer")
    await _comment(team, task, "@the.pa")
    page = await _mine(team, "reviewer", "?limit=2")
    assert page["unread"] == 3
    ids = [i["id"] for i in page["items"]]
    assert len(ids) == 2 and ids == sorted(ids, reverse=True)
    rest = await _mine(team, "reviewer", f"?limit=2&before={ids[-1]}")
    assert len(rest["items"]) == 1 and rest["items"][0]["id"] < ids[-1]
    pa = await _mine(team, "pa")
    assert len(pa["items"]) == 1 and pa["items"][0]["id"] not in ids
    assert (await _mine(team, "outsider"))["items"] == []
    too_many = await team["reviewer"].get("/api/me/notifications?limit=101")
    assert too_many.status_code == 422


async def test_a_task_you_can_no_longer_see_is_not_named(team):
    """TEST-TT-059-05 verifies REQ-TT-059-05: no key, title or link once access is lost; still
    counted and can be marked read."""
    task = await a_task(team, "Secret plans")
    await _comment(team, task, "@the.reviewer")
    gone = await team["pa"].delete(
        f"/api/projects/{team['project']['id']}/members/{team['reviewer_user'].id}"
    )
    assert gone.status_code == 204, gone.text
    r = await team["reviewer"].get("/api/me/notifications")
    assert "Secret plans" not in r.text and task["key"] not in r.text
    body = r.json()
    assert body["unread"] == 1
    [item] = body["items"]
    assert item["access"] is False
    assert item["task"] is None and item["comment_id"] is None
    read = await team["reviewer"].post("/api/me/notifications/read", json={"ids": [item["id"]]})
    assert read.status_code == 200 and read.json() == {"unread": 0}


async def test_marking_read_touches_only_your_own(team):
    """TEST-TT-059-06 verifies REQ-TT-059-06: ids of others are ignored; `all`; neither is 422."""
    task = await a_task(team)
    await _comment(team, task, "@the.reviewer one")
    await _comment(team, task, "@the.reviewer two")
    await _comment(team, task, "@the.pa")
    [theirs] = (await _mine(team, "pa"))["items"]
    first = (await _mine(team, "reviewer"))["items"][-1]
    r = await team["reviewer"].post(
        "/api/me/notifications/read", json={"ids": [theirs["id"], first["id"]]}
    )
    assert r.status_code == 200 and r.json() == {"unread": 1}
    assert (await _mine(team, "pa"))["unread"] == 1
    read = [i for i in (await _mine(team, "reviewer"))["items"] if i["read_at"]]
    assert [i["id"] for i in read] == [first["id"]]
    r = await team["reviewer"].post("/api/me/notifications/read", json={"all": True})
    assert r.json() == {"unread": 0}
    assert (await _mine(team, "pa"))["unread"] == 1
    bad = await team["reviewer"].post("/api/me/notifications/read", json={})
    assert bad.status_code == 422


async def test_live_notifications_reach_only_the_recipient(team):
    """TEST-TT-059-07 verifies REQ-TT-059-07: the recipient's stream hears it; another member's
    and an outsider's do not."""
    task = await a_task(team)
    streams = {
        name: await _subscribed(team[f"{name}_user"]) for name in ("reviewer", "pa", "outsider")
    }
    await _comment(team, task, "@the.reviewer")
    await asyncio.sleep(0.05)
    events.publish("session.updated", {"id": 0}, None)  # a marker everyone hears

    async def until_marker(stream, first):
        got = await _take(stream, first, 1)
        while "session.updated" not in got[-1]:
            got.append(await asyncio.wait_for(anext(stream), 5))
        return "".join(got)

    heard = {name: await until_marker(*s) for name, s in streams.items()}
    assert "event: notification.created" in heard["reviewer"]
    assert "notification" not in heard["pa"]
    assert "comment.created" in heard["pa"]  # pa does hear the project's own event
    assert "notification" not in heard["outsider"]
    for stream, _ in streams.values():
        await stream.aclose()


async def test_notifications_are_kept_ninety_days(team, db, frozen_clock):
    """TEST-TT-059-08 verifies REQ-TT-059-08: the scheduler's tick deletes rows older than 90 days."""
    task = await a_task(team)
    await _comment(team, task, "@the.reviewer new")
    now = frozen_clock.value
    for days in (89, 91):  # rows written earlier (a session cookie would not last 90 days)
        db.add(
            Notification(
                user_id=team["reviewer_user"].id,
                kind="mention",
                actor="user",
                task_id=task["id"],
                created_at=now - timedelta(days=days),
            )
        )
    await db.commit()
    await scheduler.tick()
    ages = [
        now - row.created_at
        for row in await db.scalars(select(Notification).execution_options(populate_existing=True))
    ]
    assert sorted(a.days for a in ages) == [0, 89]


async def test_claude_lists_its_persons_notifications(team):
    """TEST-TT-059-09 verifies REQ-TT-059-09: own only, with an `unread` flag; reading marks nothing."""
    task = await a_task(team, "Review the plan")
    await _comment(team, task, "@the.reviewer first")
    await _comment(team, task, "@the.reviewer second")
    await _comment(team, task, "@the.pa")
    oldest = (await _mine(team, "reviewer"))["items"][-1]
    await team["reviewer"].post("/api/me/notifications/read", json={"ids": [oldest["id"]]})
    with acting_as(team["reviewer_user"]):
        got = payload(await call("list_notifications"))
        unread = payload(await call("list_notifications", unread_only=True))
    assert got["unread"] == 1
    assert [n["unread"] for n in got["notifications"]] == [True, False]
    assert got["notifications"][0]["task"]["title"] == "Review the plan"
    assert got["notifications"][0]["actor_username"] == "the.editor"
    assert [n["unread"] for n in unread["notifications"]] == [True]
    assert (await _mine(team, "reviewer"))["unread"] == 1  # reading marked nothing
    with acting_as(team["pa_user"]):
        assert len(payload(await call("list_notifications"))["notifications"]) == 1


async def test_who_can_be_mentioned(team, client, make_user):
    """TEST-TT-059-10 verifies REQ-TT-059-10: enabled members of every role; 404 for a task the
    caller cannot see; on a personal project only the owner."""
    await _disabled_member(team, client, make_user)
    task = await a_task(team)
    r = await team["reviewer"].get(f"/api/tasks/{task['id']}/mentionable")
    assert r.status_code == 200, r.text
    assert [p["username"] for p in r.json()] == [
        "the.auditor",
        "the.editor",
        "the.pa",
        "the.reviewer",
    ]
    assert (await team["outsider"].get(f"/api/tasks/{task['id']}/mentionable")).status_code == 404
    personal = (await team["editor"].get("/api/me/personal")).json()
    mine = await team["editor"].post(
        "/api/tasks", json={"project_id": personal["id"], "title": "private"}
    )
    r = await team["editor"].get(f"/api/tasks/{mine.json()['id']}/mentionable")
    assert [p["username"] for p in r.json()] == ["the.editor"]
