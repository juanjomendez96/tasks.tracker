"""Fixtures for the TT-030 MCP tests: a project of the test admin, and members with a given role."""

import pytest_asyncio


@pytest_asyncio.fixture
async def alpha(client):
    """Project "Alpha" (slug alpha); the test admin is its project admin."""
    return (await client.post("/api/projects", json={"name": "Alpha"})).json()


@pytest_asyncio.fixture
async def member(client, alpha, make_user):
    """`await member("reviewer")`: a new user with that role on Alpha; `member(None)`: an outsider."""
    count = 0

    async def make(role):
        nonlocal count
        count += 1
        user = await make_user(f"person.{count}", "user")
        if role:
            r = await client.post(
                f"/api/projects/{alpha['id']}/members",
                json={"username": user.username, "role": role},
            )
            assert r.status_code == 201, r.text
        return user

    return make
