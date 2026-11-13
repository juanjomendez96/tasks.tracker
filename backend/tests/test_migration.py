"""Migration 0010 on a database that already holds data (the rehearsal as a test)."""

import os
import subprocess
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from tests.conftest import _base

SCRATCH = "tracker_migration_test"
BACKEND = Path(__file__).resolve().parents[1]
URL = _base.rsplit("/", 1)[0] + f"/{SCRATCH}"
CHECKSUM = text(
    "SELECT md5(coalesce(string_agg(concat_ws('|', id, entity_type, entity_id, action, actor, "
    "payload::text, created_at::text), ';' ORDER BY id), '')) FROM activity_log"
)


def alembic(*args: str) -> None:
    env = {**os.environ, "DATABASE_URL": URL}
    done = subprocess.run(
        ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
    )
    assert done.returncode == 0, done.stderr


async def test_migration_keeps_existing_history_and_round_trips():
    """TEST-TT-007-53 verifies REQ-TT-007-53: legacy activity rows are byte-identical after 0010."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{SCRATCH}"'))
        await conn.execute(text(f'CREATE DATABASE "{SCRATCH}"'))
    await admin.dispose()
    alembic("upgrade", "0009")
    engine = create_async_engine(URL)
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO projects (id, slug, key, name, description, color, icon, archived, "
                "settings, task_counter) VALUES (1, 'old', 'OLD', 'Old', '', '#fff', 'x', false, "
                "'{}', 0)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO activity_log (entity_type, entity_id, action, actor, payload) "
                "VALUES ('project', 1, 'created', 'user', '{}'), ('task', 4, 'moved', 'claude', "
                '\'{"from": 1, "to": 2}\')'
            )
        )
        before = await conn.scalar(CHECKSUM)
    alembic("upgrade", "head")
    async with engine.connect() as conn:
        assert await conn.scalar(CHECKSUM) == before
        assert (
            await conn.scalar(text("SELECT count(*) FROM activity_log WHERE actor_user_id IS NULL"))
            == 2
        )
        assert await conn.scalar(text("SELECT count(*) FROM users")) == 0
    alembic("downgrade", "0009")
    alembic("upgrade", "head")
    async with engine.connect() as conn:
        assert await conn.scalar(CHECKSUM) == before
    await engine.dispose()


async def test_roadmap_migration_keeps_tasks_and_adds_nullable_columns():
    """TEST-TT-010-32 verifies REQ-TT-010-31: 0011 changes no task row and round-trips."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    scratch = SCRATCH + "_roadmap"
    url = _base.rsplit("/", 1)[0] + f"/{scratch}"
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{scratch}"'))
        await conn.execute(text(f'CREATE DATABASE "{scratch}"'))
    await admin.dispose()

    def run(*args: str) -> None:
        env = {**os.environ, "DATABASE_URL": url}
        done = subprocess.run(
            ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
        )
        assert done.returncode == 0, done.stderr

    run("upgrade", "0010")
    engine = create_async_engine(url)
    tasks_checksum = text(
        "SELECT md5(coalesce(string_agg(concat_ws('|', id, project_id, number, column_id, title, "
        "due_date, position, created_at::text), ';' ORDER BY id), '')) FROM tasks"
    )
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO projects (id, slug, key, name, description, color, icon, archived, "
                "settings, task_counter) VALUES (1, 'old', 'OLD', 'Old', '', '#fff', 'x', false, "
                "'{}', 2)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO boards (id, project_id, name, slug, position) VALUES (1, 1, 'B', 'b', 1)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO columns (id, board_id, name, position, is_done) "
                "VALUES (1, 1, 'Todo', 1, false)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO tasks (project_id, number, column_id, title, description, priority, tags, "
                "source, position, due_date) VALUES "
                "(1, 1, 1, 'one', '', 'high', '{a}', 'ui', 1, '2026-12-01'), "
                "(1, 2, 1, 'two', '', 'low', '{}', 'mcp', 2, NULL)"
            )
        )
        before = await conn.scalar(tasks_checksum)
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert await conn.scalar(tasks_checksum) == before
        nullable = dict(
            (
                await conn.execute(
                    text(
                        "SELECT column_name, is_nullable FROM information_schema.columns "
                        "WHERE table_name = 'tasks' AND column_name IN ('milestone_id', 'start_date')"
                    )
                )
            ).all()
        )
        assert nullable == {"milestone_id": "YES", "start_date": "YES"}
        assert (
            await conn.scalar(text("SELECT count(*) FROM tasks WHERE start_date IS NOT NULL")) == 0
        )
        assert await conn.scalar(text("SELECT count(*) FROM milestones")) == 0
    run("downgrade", "0010")
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert await conn.scalar(tasks_checksum) == before
    await engine.dispose()


async def test_canvas_migration_keeps_every_comment_and_guards_the_downgrade():
    """TEST-TT-011-22 verifies REQ-TT-011-32; TEST-TT-011-15 verifies REQ-TT-011-20 (with the
    unchanged test_comments.py): comments keep task_id and the downgrade stops while note
    comments exist, changing nothing."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    scratch = SCRATCH + "_canvas"
    url = _base.rsplit("/", 1)[0] + f"/{scratch}"
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{scratch}"'))
        await conn.execute(text(f'CREATE DATABASE "{scratch}"'))
    await admin.dispose()

    def run(*args: str) -> subprocess.CompletedProcess:
        env = {**os.environ, "DATABASE_URL": url}
        return subprocess.run(
            ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
        )

    def ok(*args: str) -> None:
        done = run(*args)
        assert done.returncode == 0, done.stderr

    ok("upgrade", "0011")
    engine = create_async_engine(url)
    comments_checksum = text(
        "SELECT md5(coalesce(string_agg(concat_ws('|', id, task_id, author, body, created_at::text), "
        "';' ORDER BY id), '')) FROM comments"
    )
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO projects (id, slug, key, name, description, color, icon, archived, "
                "settings, task_counter) VALUES (1, 'old', 'OLD', 'Old', '', '#fff', 'x', false, "
                "'{}', 2)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO boards (id, project_id, name, slug, position) VALUES (1, 1, 'B', 'b', 1)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO columns (id, board_id, name, position, is_done) "
                "VALUES (1, 1, 'Todo', 1, false)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO tasks (project_id, number, column_id, title, description, priority, tags, "
                "source, position) VALUES (1, 1, 1, 'one', '', 'high', '{a}', 'ui', 1), "
                "(1, 2, 1, 'two', '', 'low', '{}', 'mcp', 2)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO comments (task_id, author, body) VALUES (1, 'user', 'first'), "
                "(1, 'claude', 'second'), (2, 'user', 'third')"
            )
        )
        before = await conn.scalar(comments_checksum)
    ok("upgrade", "head")
    async with engine.begin() as conn:
        assert await conn.scalar(comments_checksum) == before
        assert await conn.scalar(text("SELECT count(*) FROM comments WHERE note_id IS NULL")) == 3
        await conn.execute(
            text(
                "INSERT INTO notes (id, project_id, text, x, y, width, height, author) "
                "VALUES (1, 1, 'idea', 0, 0, 200, 140, 'user')"
            )
        )
        await conn.execute(
            text("INSERT INTO comments (note_id, author, body) VALUES (1, 'user', 'on a note')")
        )
    refused = run("downgrade", "0011")
    assert refused.returncode != 0 and "comments on canvas notes exist" in refused.stderr
    async with engine.connect() as conn:  # nothing changed
        assert await conn.scalar(text("SELECT count(*) FROM comments")) == 4
        assert await conn.scalar(text("SELECT count(*) FROM notes")) == 1
    async with engine.begin() as conn:
        await conn.execute(text("DELETE FROM notes"))  # takes the note's comment with it
    ok("downgrade", "0011")
    async with engine.connect() as conn:
        assert await conn.scalar(comments_checksum) == before
    ok("upgrade", "head")
    async with engine.connect() as conn:
        assert await conn.scalar(comments_checksum) == before
    drift = run("check")
    assert drift.returncode == 0, drift.stderr + drift.stdout
    await engine.dispose()


async def test_inventor_migration_backfills_from_the_created_row():
    """TEST-TT-047-07 verifies REQ-TT-047-07: 0019 names the acting user of each idea's `created`
    row, leaves the others empty, changes no activity row, and round-trips."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    scratch = SCRATCH + "_inventor"
    url = _base.rsplit("/", 1)[0] + f"/{scratch}"
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{scratch}"'))
        await conn.execute(text(f'CREATE DATABASE "{scratch}"'))
    await admin.dispose()

    def run(*args: str) -> None:
        env = {**os.environ, "DATABASE_URL": url}
        done = subprocess.run(
            ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
        )
        assert done.returncode == 0, done.stderr + done.stdout

    run("upgrade", "0018")
    engine = create_async_engine(url)
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO users (id, username, password_hash) VALUES (1, 'ana', 'x'), "
                "(2, 'ben', 'x')"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO projects (id, slug, key, name, description, color, icon, archived, "
                "settings, task_counter) VALUES (1, 'old', 'OLD', 'Old', '', '#fff', 'x', false, "
                "'{}', 0)"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO ideas (id, project_id, title, body, tags, status) VALUES "
                "(1, 1, 'by ana', '', '{}', 'new'), (2, 1, 'by ben', '', '{}', 'new'), "
                "(3, 1, 'before accounts', '', '{}', 'new'), (4, 1, 'no row', '', '{}', 'new')"
            )
        )
        await conn.execute(
            text(
                "INSERT INTO activity_log (entity_type, entity_id, action, actor, actor_user_id, "
                "payload) VALUES "
                "('idea', 1, 'created', 'user', 1, '{}'), "
                "('idea', 1, 'updated', 'user', 2, '{}'), "
                "('idea', 2, 'created', 'claude', 2, '{}'), "
                "('idea', 3, 'created', 'user', NULL, '{}'), "
                "('task', 4, 'created', 'user', 1, '{}')"
            )
        )
        before = await conn.scalar(CHECKSUM)
    run("upgrade", "head")
    inventors = text("SELECT id, inventor_id FROM ideas ORDER BY id")
    expected = [(1, 1), (2, 2), (3, None), (4, None)]
    async with engine.connect() as conn:
        assert (await conn.execute(inventors)).all() == expected
        assert await conn.scalar(CHECKSUM) == before
    run("downgrade", "0018")
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert (await conn.execute(inventors)).all() == expected
        assert await conn.scalar(CHECKSUM) == before
    await engine.dispose()


async def test_notifications_migration_creates_the_table_and_round_trips():
    """TEST-TT-059-13 verifies REQ-TT-059-13: 0022 creates `notifications`; downgrade drops it."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    scratch = SCRATCH + "_notifications"
    url = _base.rsplit("/", 1)[0] + f"/{scratch}"
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{scratch}"'))
        await conn.execute(text(f'CREATE DATABASE "{scratch}"'))
    await admin.dispose()

    def run(*args: str) -> None:
        env = {**os.environ, "DATABASE_URL": url}
        done = subprocess.run(
            ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
        )
        assert done.returncode == 0, done.stderr + done.stdout

    columns = text(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'notifications' "
        "ORDER BY column_name"
    )
    expected = [
        "actor",
        "actor_user_id",
        "comment_id",
        "created_at",
        "id",
        "kind",
        "read_at",
        "task_id",
        "user_id",
    ]
    engine = create_async_engine(url)
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert [r[0] for r in await conn.execute(columns)] == expected
    run("downgrade", "0021")
    async with engine.connect() as conn:
        assert (await conn.execute(columns)).all() == []
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert [r[0] for r in await conn.execute(columns)] == expected
    await engine.dispose()


async def test_images_migration_creates_the_table_and_round_trips():
    """TEST-TT-071-15 verifies REQ-TT-071-15: 0024 creates `images`; downgrade drops it."""
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    scratch = SCRATCH + "_images"
    url = _base.rsplit("/", 1)[0] + f"/{scratch}"
    async with admin.connect() as conn:
        await conn.execute(text(f'DROP DATABASE IF EXISTS "{scratch}"'))
        await conn.execute(text(f'CREATE DATABASE "{scratch}"'))
    await admin.dispose()

    def run(*args: str) -> None:
        env = {**os.environ, "DATABASE_URL": url}
        done = subprocess.run(
            ["alembic", *args], cwd=BACKEND, env=env, capture_output=True, text=True, check=False
        )
        assert done.returncode == 0, done.stderr + done.stdout

    columns = text(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'images' "
        "ORDER BY column_name"
    )
    expected = [
        "content_type",
        "created_at",
        "height",
        "id",
        "idea_id",
        "size",
        "task_id",
        "uploaded_by",
        "width",
    ]
    engine = create_async_engine(url)
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert [r[0] for r in await conn.execute(columns)] == expected
    run("downgrade", "0023")
    async with engine.connect() as conn:
        assert (await conn.execute(columns)).all() == []
    run("upgrade", "head")
    async with engine.connect() as conn:
        assert [r[0] for r in await conn.execute(columns)] == expected
    await engine.dispose()
