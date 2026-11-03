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
    assert made["author_name"] == client.username  # REQ-TT-011-17: the person who made it
    assert (await canvas(client, alpha))["notes"][0]["author_name"] == client.username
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


# --- groups -------------------------------------------------------------------------
GROUP = {"title": "Support ideas", "color": "blue", "x": 100, "y": 100, "width": 400, "height": 300}


async def group(client, project, **extra):
    r = await client.post(f"/api/projects/{project['id']}/note-groups", json={**GROUP, **extra})
    assert r.status_code == 201, r.text
    return r.json()


async def test_groups_are_created_renamed_resized_and_deleted_keeping_their_notes(client):
    """TEST-TT-011-06 verifies REQ-TT-011-06 and REQ-TT-011-09: delete ungroups, never deletes."""
    project = await make_project(client)
    made = await group(client, project)
    assert {k: made[k] for k in GROUP} == GROUP and made["project_id"] == project["id"]
    n = await note(client, project, x=120, y=140, group_id=made["id"])
    assert n["group_id"] == made["id"]
    patched = await client.patch(f"/api/note-groups/{made['id']}", json={"title": "Renamed"})
    assert patched.status_code == 200 and patched.json()["title"] == "Renamed"
    assert patched.json()["width"] == 400  # untouched
    resized = (
        await client.patch(
            f"/api/note-groups/{made['id']}", json={"width": 600, "height": 500, "color": "pink"}
        )
    ).json()
    assert (resized["width"], resized["height"], resized["color"]) == (600, 500, "pink")
    for bad in ({"title": "x" * 81}, {"width": 159}, {"height": 2001}, {"x": 100001}):
        r = await client.patch(f"/api/note-groups/{made['id']}", json=bad)
        assert r.status_code == 422
    assert (await client.delete(f"/api/note-groups/{made['id']}")).status_code == 204
    after = await canvas(client, project)
    assert after["groups"] == []
    assert [(x["id"], x["x"], x["y"], x["group_id"]) for x in after["notes"]] == [
        (n["id"], 120, 140, None)
    ]
    assert (await client.delete(f"/api/note-groups/{made['id']}")).status_code == 404


async def test_moving_a_group_moves_its_notes_in_one_step(client, db):
    """TEST-TT-011-07 verifies REQ-TT-011-07: same delta for members, others stay, all or none."""
    project = await make_project(client)
    g = await group(client, project)
    inside = await note(client, project, x=110, y=120, group_id=g["id"])
    inside2 = await note(client, project, x=300, y=200, group_id=g["id"])
    outside = await note(client, project, x=110, y=120)
    moved = await client.patch(f"/api/note-groups/{g['id']}", json={"x": 150, "y": 70})
    assert moved.status_code == 200 and (moved.json()["x"], moved.json()["y"]) == (150, 70)
    pos = {n["id"]: (n["x"], n["y"]) for n in (await canvas(client, project))["notes"]}
    assert pos[inside["id"]] == (160, 90)  # moved by (+50, -30)
    assert pos[inside2["id"]] == (350, 170)
    assert pos[outside["id"]] == (110, 120)
    rows = (
        await db.scalars(
            select(ActivityLog).where(
                ActivityLog.entity_type == "note_group", ActivityLog.action == "updated"
            )
        )
    ).all()
    assert len(rows) == 1 and rows[0].payload["notes_moved"] == 2
    # a move that would push a member out of range changes nothing at all
    far = await client.patch(f"/api/note-groups/{g['id']}", json={"x": 99999})
    assert far.status_code == 422
    again = {n["id"]: (n["x"], n["y"]) for n in (await canvas(client, project))["notes"]}
    assert again == pos
    assert (await canvas(client, project))["groups"][0]["x"] == 150


async def test_membership_is_set_on_a_patch_and_stays_in_the_project(client):
    """TEST-TT-011-08 verifies REQ-TT-011-08 and REQ-TT-011-31: group_id set/cleared; foreign 422."""
    alpha, beta = await make_project(client, "Alpha"), await make_project(client, "Beta")
    g, other = await group(client, alpha), await group(client, beta)
    n = await note(client, alpha)
    into = await client.patch(f"/api/notes/{n['id']}", json={"group_id": g["id"]})
    assert into.json()["group_id"] == g["id"]
    out = await client.patch(f"/api/notes/{n['id']}", json={"group_id": None, "x": 900})
    assert (out.json()["group_id"], out.json()["x"]) == (None, 900)
    refused = await client.patch(f"/api/notes/{n['id']}", json={"group_id": other["id"]})
    assert refused.status_code == 422
    made = await client.post(
        f"/api/projects/{alpha['id']}/notes", json={**NOTE, "group_id": other["id"]}
    )
    assert made.status_code == 422
    assert (await client.patch(f"/api/note-groups/{other['id']}", json={"x": 1})).status_code == 200
    assert (await canvas(client, alpha))["groups"][0]["id"] == g["id"]


# --- turning a note into an idea or a task --------------------------------------------
async def test_make_idea_takes_the_first_line_as_title_and_all_text_as_problem(client):
    """TEST-TT-011-09 verifies REQ-TT-011-14: defaults, overrides, the link on the note."""
    project = await make_project(client)
    long_line = "L" * 400
    n = await note(client, project, text=f"{long_line}\nsecond line")
    r = await client.post(f"/api/notes/{n['id']}/to-idea", json={})
    assert r.status_code == 201, r.text
    idea = r.json()
    assert idea["title"] == "L" * 300 and idea["problem"] == f"{long_line}\nsecond line"
    assert idea["status"] == "new" and idea["project_id"] == project["id"]
    assert (await canvas(client, project))["notes"][0]["became_idea_id"] == idea["id"]
    listed = (await client.get(f"/api/ideas?project={project['id']}")).json()
    assert [i["id"] for i in listed] == [idea["id"]]
    chosen = (
        await client.post(
            f"/api/notes/{n['id']}/to-idea", json={"title": "Better title", "problem": "Why"}
        )
    ).json()
    assert (chosen["title"], chosen["problem"]) == ("Better title", "Why")
    blank_first = await note(client, project, text="\n\n  Hello there\nmore")
    assert (await client.post(f"/api/notes/{blank_first['id']}/to-idea", json={})).json()[
        "title"
    ] == "Hello there"


async def test_make_task_lands_on_the_chosen_board_and_stays_in_the_project(client):
    """TEST-TT-011-10 verifies REQ-TT-011-15 and REQ-TT-011-31: first column, key, foreign board."""
    alpha, beta = await make_project(client, "Alpha"), await make_project(client, "Beta")
    boards = (await client.get(f"/api/projects/{alpha['id']}/boards")).json()
    other_boards = (await client.get(f"/api/projects/{beta['id']}/boards")).json()
    n = await note(client, alpha, text="Fix the login page\nIt is slow on phones")
    refused = await client.post(
        f"/api/notes/{n['id']}/to-task", json={"board": other_boards[0]["id"]}
    )
    assert refused.status_code == 422
    assert (await client.post(f"/api/notes/{n['id']}/to-task", json={})).status_code == 422
    r = await client.post(f"/api/notes/{n['id']}/to-task", json={"board": boards[0]["id"]})
    assert r.status_code == 201, r.text
    task = r.json()
    assert task["title"] == "Fix the login page" and task["key"].endswith("-001")
    assert task["description"] == "Fix the login page\nIt is slow on phones"
    view = (await client.get(f"/api/projects/{alpha['id']}/boards/{boards[0]['slug']}")).json()
    assert task["column_id"] == view["columns"][0]["id"]
    seen = (await canvas(client, alpha))["notes"][0]
    assert (seen["became_task_id"], seen["became_task_key"]) == (task["id"], task["key"])
    assert seen["became_task_board"] == boards[0]["slug"]  # so the note can link to the task
    second_column = view["columns"][1]["id"]
    again = await client.post(
        f"/api/notes/{n['id']}/to-task",
        json={"board": boards[0]["slug"], "column": second_column, "title": "Custom"},
    )
    assert again.json()["column_id"] == second_column and again.json()["title"] == "Custom"


async def test_converting_again_replaces_only_that_kinds_link_and_deleting_clears_it(client):
    """TEST-TT-011-11 verifies REQ-TT-011-16: one link per kind; a deleted target clears it."""
    project = await make_project(client)
    board_id = (await client.get(f"/api/projects/{project['id']}/boards")).json()[0]["id"]
    n = await note(client, project)
    idea = (await client.post(f"/api/notes/{n['id']}/to-idea", json={})).json()
    first = (await client.post(f"/api/notes/{n['id']}/to-task", json={"board": board_id})).json()
    second = (await client.post(f"/api/notes/{n['id']}/to-task", json={"board": board_id})).json()
    seen = (await canvas(client, project))["notes"][0]
    assert (seen["became_idea_id"], seen["became_task_id"]) == (idea["id"], second["id"])
    assert (await client.get(f"/api/tasks/{first['id']}")).status_code == 200  # still there
    assert (await client.delete(f"/api/tasks/{second['id']}")).status_code == 204
    seen = (await canvas(client, project))["notes"][0]
    assert (seen["became_idea_id"], seen["became_task_id"], seen["became_task_key"]) == (
        idea["id"],
        None,
        None,
    )
    assert (await client.delete(f"/api/ideas/{idea['id']}")).status_code == 204
    assert (await canvas(client, project))["notes"][0]["became_idea_id"] is None


# --- comments on notes -----------------------------------------------------------------
async def test_a_note_comment_counts_stays_off_tasks_and_is_recorded(client, db):
    """TEST-TT-011-13 verifies REQ-TT-011-18 and REQ-TT-011-27: stored with note_id, counted."""
    project = await make_project(client)
    n = await note(client, project)
    t = (await client.post("/api/tasks", json={"project_id": project["id"], "title": "t"})).json()
    await client.post(f"/api/tasks/{t['id']}/comments", json={"body": "on the task"})
    r = await client.post(f"/api/notes/{n['id']}/comments", json={"body": "Worth a **try**"})
    assert r.status_code == 201, r.text
    made = r.json()
    assert (made["note_id"], made["task_id"], made["author"]) == (n["id"], None, "user")
    assert (
        await client.post(f"/api/notes/{n['id']}/comments", json={"body": "  "})
    ).status_code == 422
    listed = (await client.get(f"/api/notes/{n['id']}/comments")).json()
    assert [c["body"] for c in listed] == ["Worth a **try**"]
    assert [c["body"] for c in (await client.get(f"/api/tasks/{t['id']}/comments")).json()] == [
        "on the task"
    ]
    assert (await canvas(client, project))["notes"][0]["comment_count"] == 1
    row = await db.scalar(
        select(ActivityLog).where(
            ActivityLog.entity_type == "note", ActivityLog.action == "commented"
        )
    )
    assert row.entity_id == n["id"] and row.payload["project_id"] == project["id"]
    assert (await client.delete(f"/api/comments/{made['id']}")).status_code == 204
    assert (await canvas(client, project))["notes"][0]["comment_count"] == 0
    assert (await client.get("/api/notes/99999/comments")).status_code == 404


async def test_comment_events_name_the_note(client, monkeypatch):
    """TEST-TT-011-20 verifies REQ-TT-011-12: comment events carry note_id (task ones task_id)."""
    sent = []
    monkeypatch.setattr(events, "publish", lambda e, d, p=None: sent.append((e, d, p)))
    project = await make_project(client)
    n = await note(client, project)
    sent.clear()
    made = (await client.post(f"/api/notes/{n['id']}/comments", json={"body": "hi"})).json()
    await client.delete(f"/api/comments/{made['id']}")
    data = {"project_id": project["id"], "note_id": n["id"]}
    assert sent == [
        ("comment.created", data, project["id"]),
        ("comment.deleted", data, project["id"]),
    ]


async def test_note_changes_show_in_the_project_activity(client):
    """TEST-TT-011-13 verifies REQ-TT-011-27: note and group rows are in the project's feed."""
    project = await make_project(client)
    n = await note(client, project)
    g = await group(client, project)
    await client.delete(f"/api/notes/{n['id']}")
    feed = (await client.get(f"/api/projects/{project['id']}/activity")).json()
    kinds = {(r["entity_type"], r["action"]) for r in feed}
    assert {("note", "created"), ("note", "deleted"), ("note_group", "created")} <= kinds
    assert g["id"]


async def test_markup_in_a_note_is_stored_as_plain_text(client):
    """TEST-TT-011-33 verifies REQ-TT-011-30: the server keeps the text as typed, never as HTML."""
    project = await make_project(client)
    text_ = '<script>alert(1)</script> <img src=x onerror="alert(2)">'
    made = await note(client, project, text=text_)
    assert (await canvas(client, project))["notes"][0]["text"] == made["text"] == text_
