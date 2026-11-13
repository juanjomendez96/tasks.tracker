import os
import re


def worker_database(worker: str | None) -> str:
    """The test database of a pytest-xdist worker (`gw0` -> `tracker_test_gw0`), so parallel
    workers never empty each other's tables (TT-039). Without xdist: `tracker_test`."""
    if not worker:
        return "tracker_test"
    if not re.fullmatch(r"gw\d+", worker):
        raise ValueError(f"unexpected xdist worker id {worker!r}")
    return f"tracker_test_{worker}"


def database_urls(env, worker: str | None) -> tuple[str, str]:
    """(the URL the run started with, this process's test database URL). The xdist controller
    imports this module first and rewrites DATABASE_URL; its workers inherit that, so the original
    is kept in TRACKER_TEST_ADMIN_URL and used to create the worker databases (TT-039)."""
    default = "postgresql+asyncpg://tracker:tracker@db:5432/tracker"
    admin = env.get("TRACKER_TEST_ADMIN_URL") or env.get("DATABASE_URL", default)
    return admin, admin.rsplit("/", 1)[0] + f"/{worker_database(worker)}"


# Must happen before any `app` import: point the app at a dedicated test database.
TEST_DB = worker_database(os.environ.get("PYTEST_XDIST_WORKER"))
_base, os.environ["DATABASE_URL"] = database_urls(os.environ, os.environ.get("PYTEST_XDIST_WORKER"))
os.environ["TRACKER_TEST_ADMIN_URL"] = _base
os.environ["TRACKER_SECRET_KEY"] = "dGVzdC1zZWNyZXQta2V5LXRlc3Qtc2VjcmV0LWtleSE="  # 32 bytes
os.environ["TRACKER_ADMIN_USERNAME"] = ""
os.environ["TRACKER_ADMIN_PASSWORD"] = ""
os.environ["TRACKER_ADMIN_TOTP_SECRET"] = ""
os.environ["TRACKER_SCHEDULER"] = "off"  # tests call scheduler.tick() themselves

import pytest
import pytest_asyncio
from argon2 import PasswordHasher
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.auth import SESSION_COOKIE
from app.db import Base, SessionLocal, engine
from app.main import app
from app.services import clock, passwords, users

# Cheap Argon2 parameters keep the suite fast; the hashes are still Argon2id.
passwords.hasher = PasswordHasher(time_cost=1, memory_cost=8, parallelism=1)

PASSWORD = "correct horse battery"


@pytest_asyncio.fixture(scope="session", autouse=True)
async def _database():
    admin = create_async_engine(_base, isolation_level="AUTOCOMMIT")
    async with admin.connect() as conn:
        exists = await conn.scalar(
            text("SELECT 1 FROM pg_database WHERE datname=:n"), {"n": TEST_DB}
        )
        if not exists:
            await conn.execute(text(f'CREATE DATABASE "{TEST_DB}"'))
    await admin.dispose()
    async with engine.begin() as conn:
        # Start from an empty schema: drop_all cannot cope with tables left by an older model.
        await conn.execute(text("DROP SCHEMA public CASCADE"))
        await conn.execute(text("CREATE SCHEMA public"))
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest.fixture(autouse=True)
def images_dir(tmp_path, monkeypatch):
    """Each test's image files go to its own directory, never the `images` volume (TT-071)."""
    from app.config import settings

    folder = tmp_path / "images"
    monkeypatch.setattr(settings, "tracker_images_dir", str(folder))
    return folder


@pytest_asyncio.fixture(autouse=True)
async def _clean():
    yield
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    async with engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


class Client(AsyncClient):
    """A signed-in client. Creating a project also names its first project admin: tests that just
    say {"name": ...} get the client's own user (pass None for a project with no admin, TT-026)."""

    username = ""
    user = None

    async def request(self, method, url, **kwargs):
        body = kwargs.get("json")
        if method == "POST" and str(url) == "/api/projects" and isinstance(body, dict):
            kwargs["json"] = {"first_admin_username": self.username, **body}
        return await super().request(method, url, **kwargs)


@pytest_asyncio.fixture
async def client():
    """The usual caller: an application admin signed in with a session cookie."""
    from app.services import auth

    async with SessionLocal() as session:
        admin = await users.add_user(session, "admin.test", PASSWORD, "admin")
        await session.commit()
        new = await auth.create_session(session, admin)
    c = Client(
        transport=ASGITransport(app=app),
        base_url="http://test",
        cookies={SESSION_COOKIE: new.token},
        headers={"X-CSRF-Token": new.csrf_token},
    )
    c.username, c.user = admin.username, admin
    async with c:
        yield c


@pytest_asyncio.fixture
async def db():
    async with SessionLocal() as session:
        yield session


@pytest.fixture
def anon():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


@pytest.fixture
def frozen_clock(monkeypatch):
    """A clock the test can move: `frozen_clock.advance(seconds=5)`."""
    from datetime import UTC, datetime, timedelta

    class Frozen:
        value = datetime.now(UTC)

        def advance(self, **kwargs):
            self.value += timedelta(**kwargs)

    frozen = Frozen()
    monkeypatch.setattr(clock, "now", lambda: frozen.value)
    return frozen


@pytest_asyncio.fixture
async def make_user(db):
    """Create an account directly: `await make_user("alice", "auditor")`."""

    async def make(username="alice.example", role="user", password=PASSWORD, **kwargs):
        user = await users.add_user(db, username, password, role, **kwargs)
        await db.commit()
        return user

    return make


def totp_code(secret: str, at, offset: int = 0) -> str:
    """The authenticator app's six digits for the 30 s step of `at` (plus `offset` steps)."""
    import pyotp

    return pyotp.TOTP(secret).at(at, counter_offset=offset)


@pytest_asyncio.fixture
async def give_totp(db):
    """Give a user a confirmed authenticator; returns its base32 secret."""

    async def give(user, secret="JBSWY3DPEHPK3PXP"):
        from app.models import TotpCredential
        from app.services import crypto

        db.add(
            TotpCredential(
                user_id=user.id,
                secret_encrypted=crypto.encrypt(secret),
                confirmed_at=clock.now(),
            )
        )
        await db.commit()
        return secret

    return give


@pytest_asyncio.fixture
async def as_user(db):
    """A client signed in as `user` (session cookie + CSRF header): `c = await as_user(alice)`."""
    from app.services import auth

    clients = []

    async def make(user):
        new = await auth.create_session(db, user)
        c = AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://test",
            cookies={SESSION_COOKIE: new.token},
            headers={"X-CSRF-Token": new.csrf_token},
        )
        clients.append(c)
        return c

    yield make
    for c in clients:
        await c.aclose()


@pytest_asyncio.fixture
async def claude_acts_as_the_admin(client):
    """MCP tools run as the user whose personal token Claude holds: here the test admin."""
    from app.services.principal import Principal
    from tests import mcp_helpers

    mcp_helpers._who[:] = [Principal(client.user.id, client.username, "admin", "claude")]
