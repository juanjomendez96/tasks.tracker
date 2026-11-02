import os

# Must happen before any `app` import: point the app at a dedicated test database.
_base = os.environ.get("DATABASE_URL", "postgresql+asyncpg://tracker:tracker@db:5432/tracker")
TEST_DB = "tracker_test"
os.environ["DATABASE_URL"] = _base.rsplit("/", 1)[0] + f"/{TEST_DB}"
os.environ["TRACKER_TOKEN"] = "test-token"

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.db import Base, SessionLocal, engine
from app.main import app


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


@pytest_asyncio.fixture(autouse=True)
async def _clean():
    yield
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    async with engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": "Bearer test-token"},
    ) as c:
        yield c


@pytest_asyncio.fixture
async def db():
    async with SessionLocal() as session:
        yield session


@pytest.fixture
def anon():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
