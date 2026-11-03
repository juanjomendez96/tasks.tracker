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
