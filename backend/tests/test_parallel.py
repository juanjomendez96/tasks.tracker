"""Running the suites in parallel (TT-039)."""

import asyncio

import pytest

from app import schemas
from app.db import SessionLocal
from app.services import projects
from app.services.principal import Principal
from tests.conftest import database_urls, worker_database


def test_each_xdist_worker_gets_its_own_database():
    """TEST-TT-039-01 verifies REQ-TT-039-01."""
    assert worker_database(None) == "tracker_test"
    assert worker_database("") == "tracker_test"
    assert worker_database("gw0") == "tracker_test_gw0"
    assert worker_database("gw11") == "tracker_test_gw11"
    for bad in ("master", 'gw1"; DROP', "gw"):
        with pytest.raises(ValueError):
            worker_database(bad)


def test_workers_create_their_database_through_the_original_url():
    """TEST-TT-039-01 verifies REQ-TT-039-01: the xdist controller imports this conftest first and
    points DATABASE_URL at `tracker_test`; its workers inherit that environment, so they must reach
    the server through the URL the run started with, not through `tracker_test` (missing in CI)."""
    started = {"DATABASE_URL": "postgresql+asyncpg://u:p@h:5432/tracker"}
    admin, test = database_urls(started, None)
    assert admin == "postgresql+asyncpg://u:p@h:5432/tracker"
    assert test == "postgresql+asyncpg://u:p@h:5432/tracker_test"

    inherited = {"DATABASE_URL": test, "TRACKER_TEST_ADMIN_URL": admin}
    assert database_urls(inherited, "gw1") == (
        admin,
        "postgresql+asyncpg://u:p@h:5432/tracker_test_gw1",
    )


async def test_projects_created_at_the_same_moment_get_distinct_keys(client):
    """TEST-TT-039-04 verifies REQ-TT-039-04: both names derive ABO; neither request fails."""
    admin = Principal(client.user.id, client.username, "admin", "ui")

    async def create(name):
        async with SessionLocal() as db:
            project = await projects.create_project(db, admin, schemas.ProjectCreate(name=name))
            return project.key

    keys = await asyncio.gather(create("Alpha Beta One"), create("Alpha Beta Other"))
    assert sorted(keys) == ["ABO", "ABO2"]


async def test_personal_projects_made_at_the_same_moment_get_distinct_keys(client, make_user):
    """TEST-TT-039-04 verifies REQ-TT-039-04 for personal projects (TT-041): both usernames derive
    SAMENAME, and neither request fails."""
    first = await make_user("same.name1", "user")
    second = await make_user("same.name2", "user")

    async def personal(user):
        async with SessionLocal() as db:
            who = Principal(user.id, user.username, user.app_role, "ui")
            return (await projects.ensure_personal(db, who)).key

    keys = await asyncio.gather(personal(first), personal(second))
    assert sorted(keys) == ["SAMENAME", "SAMENAME2"]
