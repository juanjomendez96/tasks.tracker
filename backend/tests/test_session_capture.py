"""TT-025: Claude Code sessions captured by hooks, with the real session id, owner and status."""

from datetime import timedelta

from sqlalchemy import select

from app.models import ClaudeSession

SID = "00893aaf-19fa-41d2-8238-13269b9b3ca0"  # the shape of a Claude Code session id


async def _project(client, name="Alpha"):
    r = await client.post(
        "/api/projects", json={"name": name, "first_admin_username": client.username}
    )
    assert r.status_code == 201, r.text
    return r.json()


def _start(**extra):
    return {
        "external_session_id": SID,
        "cwd": "/repo",
        "transcript_path": f"/home/me/.claude/projects/repo/{SID}.jsonl",
        "git_branch": "main",
        "git_commit": "abc1234",
        "model": "claude-opus-5-5",
        "claude_code_version": "3.1.0",
        "start_source": "startup",
        **extra,
    }


async def test_start_stores_the_hook_fields_and_the_owner(client, db):
    """TEST-TT-025-02 verifies REQ-TT-025-02 (fields) and TEST-TT-025-06 verifies REQ-TT-025-06 (owner)."""
    r = await client.post("/api/sessions", json=_start(web_session_id="session_01Kz"))
    assert r.status_code == 201, r.text
    body = r.json()
    for key in (
        "transcript_path",
        "git_commit",
        "claude_code_version",
        "start_source",
        "web_session_id",
    ):
        assert body[key] == _start(web_session_id="session_01Kz")[key]
    assert body["status"] == "open" and body["end_reason"] is None
    row = await db.scalar(select(ClaudeSession).where(ClaudeSession.external_session_id == SID))
    assert row.user_id == client.user.id


async def test_start_twice_is_one_record_and_a_resume_reopens_it(client):
    """TEST-TT-025-02 verifies REQ-TT-025-02."""
    first = (await client.post("/api/sessions", json=_start())).json()
    await client.post(f"/api/sessions/{SID}/notes", json={"text": "kept"})
    await client.post(
        f"/api/sessions/{SID}/end", json={"summary": "half way", "reason": "prompt_input_exit"}
    )
    again = (
        await client.post("/api/sessions", json=_start(start_source="resume", git_commit="def5678"))
    ).json()
    assert again["id"] == first["id"]
    assert again["ended_at"] is None and again["end_reason"] is None
    assert again["start_source"] == "resume" and again["git_commit"] == "def5678"
    assert again["summary"] == "half way" and len(again["notes"]) == 1


async def test_end_records_the_reason_and_keeps_the_first_end(client):
    """TEST-TT-025-03 verifies REQ-TT-025-03."""
    await client.post("/api/sessions", json=_start())
    one = (
        await client.post(
            f"/api/sessions/{SID}/end", json={"summary": "all done", "reason": "other"}
        )
    ).json()
    two = (await client.post(f"/api/sessions/{SID}/end", json={"reason": "logout"})).json()
    assert one["end_reason"] == "other" and two["end_reason"] == "other"
    assert one["ended_at"] == two["ended_at"] and two["summary"] == "all done"
    assert two["status"] == "ended"


async def test_activity_moves_last_active_forward_only(client, frozen_clock):
    """TEST-TT-025-04 verifies REQ-TT-025-04."""
    await client.post("/api/sessions", json=_start())
    frozen_clock.advance(minutes=5)
    a = (await client.post(f"/api/sessions/{SID}/activity")).json()["last_active_at"]
    frozen_clock.advance(minutes=-30)  # a late or out-of-order report
    b = (await client.post(f"/api/sessions/{SID}/activity")).json()["last_active_at"]
    assert a == b


async def test_status_turns_not_closed_after_12_hours_without_activity(client, db):
    """TEST-TT-025-05 verifies REQ-TT-025-05 (11 h 59 min open, 12 h 01 min not closed)."""
    from app.services import clock

    await client.post("/api/sessions", json=_start())

    async def last_active(ago: timedelta):
        row = await db.scalar(select(ClaudeSession).where(ClaudeSession.external_session_id == SID))
        row.last_active_at = row.started_at = clock.now() - ago
        await db.commit()

    await last_active(timedelta(hours=11, minutes=59))
    assert (await client.get(f"/api/sessions/{SID}")).json()["status"] == "open"
    assert [
        s["external_session_id"]
        for s in (await client.get("/api/sessions", params={"status": "open"})).json()
    ] == [SID]
    await last_active(timedelta(hours=12, minutes=1))
    assert (await client.get(f"/api/sessions/{SID}")).json()["status"] == "not_closed"
    assert (await client.get("/api/sessions", params={"status": "open"})).json() == []
    assert len((await client.get("/api/sessions", params={"status": "not_closed"})).json()) == 1
    await client.post(f"/api/sessions/{SID}/activity")
    assert (await client.get(f"/api/sessions/{SID}")).json()["status"] == "open"


async def test_only_the_owner_writes_and_sessions_without_a_project_are_private(
    client, make_user, as_user
):
    """TEST-TT-025-06 verifies REQ-TT-025-06."""
    alpha = await _project(client)
    bob = await as_user(await make_user("bob.example"))
    eve = await as_user(await make_user("eve.example"))
    auditor = await as_user(await make_user("aud.example", "auditor"))
    assert (
        await client.post(
            f"/api/projects/{alpha['id']}/members",
            json={"username": "bob.example", "role": "editor"},
        )
    ).status_code == 201

    # A session in a project: members read it, only the owner writes to it.
    assert (
        await client.post("/api/sessions", json=_start(project_id=alpha["id"]))
    ).status_code == 201
    assert (await bob.get(f"/api/sessions/{SID}")).status_code == 200
    for path, body in (
        ("notes", {"text": "x"}),
        ("end", {}),
        ("activity", None),
        ("tasks", {"task_id": 1}),
    ):
        r = await bob.post(
            f"/api/sessions/{SID}/{path}", **({"json": body} if body is not None else {})
        )
        assert r.status_code == 403, (path, r.text)
    assert (await bob.post("/api/sessions", json=_start())).status_code == 403  # no taking it over
    assert (await eve.get(f"/api/sessions/{SID}")).status_code == 404  # not a member

    # A session without a project: its owner and application admins only.
    other = "11111111-2222-3333-4444-555555555555"
    assert (
        await bob.post("/api/sessions", json=_start(external_session_id=other))
    ).status_code == 201
    assert (await bob.get(f"/api/sessions/{other}")).status_code == 200
    assert (await client.get(f"/api/sessions/{other}")).status_code == 200  # app admin
    assert (await eve.get(f"/api/sessions/{other}")).status_code == 404
    assert other not in [s["external_session_id"] for s in (await eve.get("/api/sessions")).json()]
    assert other in [s["external_session_id"] for s in (await bob.get("/api/sessions")).json()]

    # Auditors cannot start sessions (existing rule).
    third = "99999999-2222-3333-4444-555555555555"
    assert (
        await auditor.post("/api/sessions", json=_start(external_session_id=third))
    ).status_code == 403


async def test_tasks_claude_touches_are_linked_to_the_owners_latest_open_session(
    client, db, make_user
):
    """TEST-TT-025-07 verifies REQ-TT-025-07."""
    from app import schemas
    from app.models import SessionTask
    from app.services import comments, tasks
    from app.services.principal import Principal

    alpha = await _project(client)
    board = (await client.get(f"/api/projects/{alpha['id']}/boards/board")).json()
    done = next(c["id"] for c in board["columns"] if c["is_done"])
    me = client.user
    claude = Principal(user_id=me.id, username=me.username, app_role="admin", channel="claude")
    ui = Principal(user_id=me.id, username=me.username, app_role="admin", channel="ui")

    async def links(task_id):
        rows = await db.execute(
            select(ClaudeSession.external_session_id, SessionTask.relation)
            .join(ClaudeSession, ClaudeSession.id == SessionTask.session_id)
            .where(SessionTask.task_id == task_id)
        )
        return sorted(rows.all())

    # No open session: changes work and link nothing.
    lone = await tasks.create_task(
        db, claude, schemas.TaskCreate(project_id=alpha["id"], title="Before")
    )
    assert await links(lone.id) == []

    older, newer = "aaaaaaaa-0000-0000-0000-000000000001", "bbbbbbbb-0000-0000-0000-000000000002"
    await client.post("/api/sessions", json=_start(external_session_id=older))
    await client.post("/api/sessions", json=_start(external_session_id=newer))
    await client.post(f"/api/sessions/{older}/activity")  # the older one was active last

    t = await tasks.create_task(
        db, claude, schemas.TaskCreate(project_id=alpha["id"], title="Made by Claude")
    )
    await tasks.update_task(db, claude, t.id, schemas.TaskUpdate(title="Renamed"))
    await tasks.update_task(
        db, claude, t.id, schemas.TaskUpdate(title="Renamed again")
    )  # once per relation
    await comments.add_comment(db, claude, t.id, schemas.CommentCreate(body="found it"))
    await tasks.add_pull_request(db, claude, t.id, "https://github.com/o/r/pull/1")
    await tasks.move_task(db, claude, t.id, schemas.TaskMove(column_id=done))
    assert await links(t.id) == [(older, "completed"), (older, "created"), (older, "worked_on")]

    # The web UI, or another person, links nothing.
    by_ui = await tasks.create_task(
        db, ui, schemas.TaskCreate(project_id=alpha["id"], title="By hand")
    )
    assert await links(by_ui.id) == []
    other = await make_user("other.example", "admin")
    them = Principal(user_id=other.id, username=other.username, app_role="admin", channel="claude")
    await client.post(
        f"/api/projects/{alpha['id']}/members", json={"username": "other.example", "role": "editor"}
    )
    theirs = await tasks.create_task(
        db, them, schemas.TaskCreate(project_id=alpha["id"], title="Theirs")
    )
    assert await links(theirs.id) == []

    # A session past the 12 h window receives no links.
    from app.services import clock

    for sid in (older, newer):
        row = await db.scalar(select(ClaudeSession).where(ClaudeSession.external_session_id == sid))
        row.last_active_at = row.started_at = clock.now() - timedelta(hours=13)
    await db.commit()
    late = await tasks.create_task(
        db, claude, schemas.TaskCreate(project_id=alpha["id"], title="Late")
    )
    assert await links(late.id) == []


async def test_a_task_lists_the_sessions_that_touched_it(client, make_user, as_user):
    """TEST-TT-025-15 verifies REQ-TT-025-15 (the list behind the task dialog)."""
    from app import schemas
    from app.db import SessionLocal
    from app.services import tasks
    from app.services.principal import Principal

    alpha = await _project(client)
    await client.post("/api/sessions", json=_start(project_id=alpha["id"], title="First"))
    me = client.user
    claude = Principal(user_id=me.id, username=me.username, app_role="admin", channel="claude")
    async with SessionLocal() as db:
        t = await tasks.create_task(
            db, claude, schemas.TaskCreate(project_id=alpha["id"], title="T")
        )
    rows = (await client.get(f"/api/tasks/{t.id}/sessions")).json()
    assert [(r["external_session_id"], r["relation"], r["status"]) for r in rows] == [
        (SID, "created", "open")
    ]
    plain = (
        await client.post("/api/tasks", json={"project_id": alpha["id"], "title": "Plain"})
    ).json()
    assert (await client.get(f"/api/tasks/{plain['id']}/sessions")).json() == []
    outsider = await as_user(await make_user("out.example"))
    assert (await outsider.get(f"/api/tasks/{t.id}/sessions")).status_code == 404
