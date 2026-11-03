"""Slice 1 of the canvas (TT-011): notes of a project on one canvas."""

import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError

from app.models import ActivityLog
from app.services import events
from tests.test_api import make_project

NOTE = {
    "text": "Try a Kanban for the support team",
    "x": 40.5,
    "y": -20,
    "width": 200,
    "height": 140,
}


async def note(client, project, **extra):
    r = await client.post(f"/api/projects/{project['id']}/notes", json={**NOTE, **extra})
    assert r.status_code == 201, r.text
    return r.json()


async def canvas(client, project):
    r = await client.get(f"/api/projects/{project['id']}/canvas")
    assert r.status_code == 200, r.text
    return r.json()


async def test_create_and_read_a_note_in_its_own_project(client):
    """TEST-TT-011-01 verifies REQ-TT-011-01 and REQ-TT-011-24: a note shows only on its canvas."""
    alpha, beta = await make_project(client, "Alpha"), await make_project(client, "Beta")
    made = await note(client, alpha, color="blue")
    assert made["project_id"] == alpha["id"]
    for key in ("id", "created_at", "updated_at"):
        assert made[key]
    assert (made["text"], made["color"], made["x"], made["y"]) == (NOTE["text"], "blue", 40.5, -20)
    assert (made["width"], made["height"], made["group_id"]) == (200, 140, None)
    assert (made["author"], made["comment_count"]) == ("user", 0)
    assert (made["became_idea_id"], made["became_task_id"]) == (None, None)
    assert [n["id"] for n in (await canvas(client, alpha))["notes"]] == [made["id"]]
    assert (await canvas(client, beta)) == {"notes": [], "groups": []}


@pytest.mark.parametrize(
    "bad",
    [
        {"text": ""},
        {"text": "   "},
        {"text": "x" * 501},
        {"color": "purple"},
        {"x": 100001},
        {"y": -100001},
        {"width": 119},
        {"width": 481},
        {"height": 79},
        {"height": 401},
        {"width": 150.5},
    ],
)
async def test_note_rules_refuse_bad_values_and_store_nothing(client, bad):
    """TEST-TT-011-02 verifies REQ-TT-011-02 and REQ-TT-011-04: 422 and nothing stored."""
    project = await make_project(client)
    r = await client.post(f"/api/projects/{project['id']}/notes", json={**NOTE, **bad})
    assert r.status_code == 422
    assert (await canvas(client, project))["notes"] == []
    made = await note(client, project)
    r = await client.patch(f"/api/notes/{made['id']}", json=bad)
    assert r.status_code == 422
    assert (await canvas(client, project))["notes"][0]["text"] == NOTE["text"]


async def test_note_rejects_nan_and_a_null_text(client):
    """TEST-TT-011-02 verifies REQ-TT-011-02: NaN, infinity and null are refused."""
    project = await make_project(client)
    url = f"/api/projects/{project['id']}/notes"
    for raw in ('{"text": "a", "x": NaN}', '{"text": "a", "y": Infinity}'):
        r = await client.post(url, content=raw, headers={"Content-Type": "application/json"})
        assert r.status_code == 422
    made = await note(client, project)
    assert (await client.patch(f"/api/notes/{made['id']}", json={"text": None})).status_code == 422
    assert (await client.patch(f"/api/notes/{made['id']}", json={"x": None})).status_code == 422


async def test_patch_changes_only_what_is_sent_and_records_one_row(client, db):
    """TEST-TT-011-03 verifies REQ-TT-011-03 and REQ-TT-011-27: one field, one activity row."""
    project = await make_project(client)
    made = await note(client, project)
    r = await client.patch(f"/api/notes/{made['id']}", json={"text": "  New text  "})
    assert r.status_code == 200
    after = r.json()
    assert after["text"] == "New text"
    assert {k: v for k, v in after.items() if k not in ("text", "updated_at")} == {
        k: v for k, v in made.items() if k not in ("text", "updated_at")
    }
    assert (await client.patch(f"/api/notes/{made['id']}", json={"color": "green"})).json()[
        "color"
    ] == "green"
    rows = (
        await db.scalars(
            select(ActivityLog)
            .where(ActivityLog.entity_type == "note", ActivityLog.entity_id == made["id"])
            .order_by(ActivityLog.id)
        )
    ).all()
    assert [r.action for r in rows] == ["created", "updated", "updated"]
    assert rows[1].payload["changed"] == ["text"]
    assert rows[2].payload["changed"] == ["color"]
    assert rows[1].actor == "user" and rows[1].actor_user_id is not None


async def test_move_and_resize_store_new_values(client, db):
    """TEST-TT-011-04 verifies REQ-TT-011-04: x/y and width/height patch apart; a move logs x, y."""
    project = await make_project(client)
    made = await note(client, project)
    moved = (await client.patch(f"/api/notes/{made['id']}", json={"x": 300, "y": 12.25})).json()
    assert (moved["x"], moved["y"], moved["width"], moved["height"]) == (300, 12.25, 200, 140)
    sized = (
        await client.patch(f"/api/notes/{made['id']}", json={"width": 300, "height": 200})
    ).json()
    assert (sized["x"], sized["y"], sized["width"], sized["height"]) == (300, 12.25, 300, 200)
    refused = await client.patch(f"/api/notes/{made['id']}", json={"x": 5, "y": 999999})
    assert refused.status_code == 422
    assert (await canvas(client, project))["notes"][0]["x"] == 300  # kept its old position
    row = (
        await db.scalars(
            select(ActivityLog)
            .where(ActivityLog.entity_type == "note", ActivityLog.action == "updated")
            .order_by(ActivityLog.id)
        )
    ).first()
    assert row.payload["changed"] == ["x", "y"]


async def test_delete_removes_the_note_and_its_comments_but_not_what_it_became(client, db):
    """TEST-TT-011-05 verifies REQ-TT-011-05: the note and its comments go; the idea stays."""
    project = await make_project(client)
    made = await note(client, project)
    await db.execute(
        text("INSERT INTO comments (note_id, author, body) VALUES (:n, 'user', 'hm')"),
        {"n": made["id"]},
    )
    idea = (
        await client.post("/api/ideas", json={"project_id": project["id"], "title": "From a note"})
    ).json()
    await db.execute(
        text("UPDATE notes SET became_idea_id = :i WHERE id = :n"),
        {"i": idea["id"], "n": made["id"]},
    )
    await db.commit()
    assert (await client.delete(f"/api/notes/{made['id']}")).status_code == 204
    assert (await canvas(client, project))["notes"] == []
    assert (await client.delete(f"/api/notes/{made['id']}")).status_code == 404
    assert (await db.scalar(text("SELECT count(*) FROM comments"))) == 0
    assert (await client.get(f"/api/ideas/{idea['id']}")).status_code == 200


async def test_each_change_publishes_its_event(client, monkeypatch):
    """TEST-TT-011-20 verifies REQ-TT-011-12: note.* events carry the project and the note."""
    sent = []
    monkeypatch.setattr(events, "publish", lambda e, d, p=None: sent.append((e, d, p)))
    project = await make_project(client)
    sent.clear()
    made = await note(client, project)
    await client.patch(f"/api/notes/{made['id']}", json={"x": 1})
    await client.delete(f"/api/notes/{made['id']}")
    data = {"project_id": project["id"], "note_id": made["id"]}
    assert sent == [
        ("note.created", data, project["id"]),
        ("note.updated", data, project["id"]),
        ("note.deleted", data, project["id"]),
    ]


async def test_comment_needs_exactly_one_target(client, db):
    """TEST-TT-011-14 verifies REQ-TT-011-19: ck_comments_one_target refuses both and neither."""
    project = await make_project(client)
    made = await note(client, project)
    t = (await client.post("/api/tasks", json={"project_id": project["id"], "title": "t"})).json()
    insert = "INSERT INTO comments (task_id, note_id, author, body) VALUES (:t, :n, 'user', 'x')"
    for values in ({"t": t["id"], "n": made["id"]}, {"t": None, "n": None}):
        with pytest.raises(IntegrityError, match="ck_comments_one_target"):
            await db.execute(text(insert), values)
        await db.rollback()
    await db.execute(text(insert), {"t": t["id"], "n": None})
    await db.execute(text(insert), {"t": None, "n": made["id"]})
    await db.commit()
