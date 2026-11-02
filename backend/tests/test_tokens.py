"""Slice 5: personal API tokens for REST and MCP (TT-007)."""

import asyncio
import json
from datetime import timedelta

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.main import app
from app.mcp_server import build_app, mcp
from app.models import ActivityLog, ApiToken
from tests.conftest import PASSWORD


async def new_token(session_client, name="Claude on my laptop", **body):
    r = await session_client.post("/api/tokens", json={"name": name, **body})
    assert r.status_code == 201, r.text
    return r.json()


def bearer(value):
    return AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
        headers={"Authorization": f"Bearer {value}"},
    )


async def mcp_call(value, tool, arguments=None):
    """A real MCP request over HTTP, through the same ASGI app the server mounts."""
    inner = build_app()
    transport = ASGITransport(app=inner)
    async with (
        mcp.session_manager.run(),
        AsyncClient(transport=transport, base_url="http://localhost:8000") as c,
    ):
        r = await c.post(
            "/mcp",
            headers={
                "Authorization": f"Bearer {value}",
                "Accept": "application/json, text/event-stream",
                "Content-Type": "application/json",
            },
            json={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": {"name": tool, "arguments": arguments or {}},
            },
        )
    return r


def mcp_result(response):
    """The JSON-RPC message of a response sent either as JSON or as one SSE event."""
    body = response.text
    if body.startswith(("event:", "data:")) or "\ndata:" in body:
        body = next(line[5:] for line in body.splitlines() if line.startswith("data:"))
    return json.loads(body)


async def test_token_is_shown_once_and_stored_hashed(client, db):
    """TEST-TT-007-43 verifies REQ-TT-007-43: the value appears once; only a hash is kept."""
    made = await new_token(client)
    assert made["token"].startswith("tt_") and len(made["token"]) >= 40
    assert made["token_prefix"] == made["token"][:8]
    listed = (await client.get("/api/tokens")).json()
    assert [t["id"] for t in listed] == [made["id"]] and "token" not in listed[0]
    row = await db.scalar(select(ApiToken))
    assert made["token"] not in {str(v) for v in row.__dict__.values()}
    assert len(row.token_hash) == 64
    # A token cannot mint tokens (a stolen token must not be able to make itself permanent).
    async with bearer(made["token"]) as c:
        assert (await c.post("/api/tokens", json={"name": "more"})).status_code == 403
    gone = await client.delete(f"/api/tokens/{made['id']}")
    assert gone.status_code == 204
    assert (await client.get("/api/tokens")).json()[0]["revoked_at"] is not None
    async with bearer(made["token"]) as c:
        assert (await c.get("/api/projects")).status_code == 401


async def test_expiry_date_must_be_in_the_future(client, frozen_clock):
    """TEST-TT-007-43 verifies REQ-TT-007-43: an optional expiry date."""
    past = (frozen_clock.value - timedelta(days=1)).isoformat()
    assert (
        await client.post("/api/tokens", json={"name": "x", "expires_at": past})
    ).status_code == 422
    soon = (frozen_clock.value + timedelta(days=1)).isoformat()
    assert (
        await client.post("/api/tokens", json={"name": "x", "expires_at": soon})
    ).status_code == 201


async def test_a_token_acts_as_its_user_with_its_roles(client, make_user, as_user):
    """TEST-TT-007-44 verifies REQ-TT-007-44: an editor's token edits tasks, not projects."""
    editor = await make_user("the.editor")
    me = await as_user(editor)
    project = (
        await client.post(
            "/api/projects", json={"name": "Alpha", "first_admin_username": "admin.test"}
        )
    ).json()
    await client.post(
        f"/api/projects/{project['id']}/members", json={"username": "the.editor", "role": "editor"}
    )
    token = (await new_token(me))["token"]
    async with bearer(token) as c:  # no cookie, no CSRF header: a token needs neither
        made = await c.post("/api/tasks", json={"project_id": project["id"], "title": "by token"})
        assert made.status_code == 201
        assert (await c.post("/api/projects", json={"name": "Nope"})).status_code == 403
    activity = await client.get(f"/api/tasks/{made.json()['id']}/activity")
    assert (
        activity.json()[0]["actor_name"] == "the.editor" and activity.json()[0]["actor"] == "user"
    )


async def test_bad_tokens_are_refused_on_rest(client, make_user, as_user, frozen_clock, db):
    """TEST-TT-007-44 verifies REQ-TT-007-44: unknown, expired, revoked, disabled all give 401."""
    user = await make_user("tokenholder")
    me = await as_user(user)
    expiring = await new_token(me, expires_at=(frozen_clock.value + timedelta(hours=1)).isoformat())
    revoked = await new_token(me)
    await me.delete(f"/api/tokens/{revoked['id']}")
    disabled_user = await make_user("soon.gone")
    gone = await new_token(await as_user(disabled_user))
    await client.patch(f"/api/users/{disabled_user.id}", json={"disabled": True})
    frozen_clock.advance(hours=1, seconds=1)
    for value in (expiring["token"], revoked["token"], gone["token"], "tt_notarealtoken", ""):
        async with bearer(value) as c:
            assert (await c.get("/api/projects")).status_code == 401, value[:8]
    async with bearer("test-token") as c:  # the old shared token is gone
        assert (await c.get("/api/projects")).status_code == 401
    assert PASSWORD


async def test_the_token_works_on_mcp_as_claude_and_bad_ones_do_not(client, make_user, as_user, db):
    """TEST-TT-007-44 verifies REQ-TT-007-44: the same token on /mcp; actions are Claude's."""
    token = (await new_token(client))["token"]
    ok = await mcp_call(token, "create_project", {"name": "Via Claude"})
    assert ok.status_code == 200, ok.text
    assert mcp_result(ok)["result"]["isError"] is False
    row = await db.scalar(select(ActivityLog).where(ActivityLog.action == "created"))
    assert row.actor == "claude" and row.actor_user_id == client.user.id
    for value in ("tt_notarealtoken", "", "test-token"):
        assert (await mcp_call(value, "list_projects")).status_code == 401
    await client.delete("/api/tokens/1")
    assert (await mcp_call(token, "list_projects")).status_code == 401
    # A user who may not do it is refused by the same rules as on REST.
    plain = await make_user("plain.user")
    plain_token = (await new_token(await as_user(plain)))["token"]
    refused = await mcp_call(plain_token, "create_project", {"name": "Not allowed"})
    result = mcp_result(refused)["result"]
    assert result["isError"] is True and "only application admins" in json.dumps(result)


async def test_tokens_are_never_accepted_in_the_url(client):
    """TEST-TT-007-45 verifies REQ-TT-007-45: ?token= is ignored; the cookie opens the stream."""
    token = (await new_token(client))["token"]
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as anon:
        assert (await anon.get("/api/events", params={"token": token})).status_code == 401
        assert (await anon.get("/api/projects", params={"token": token})).status_code == 401
    # With the session cookie the stream stays open: the request does not come back.
    with pytest.raises(TimeoutError):
        async with asyncio.timeout(0.5):
            async with client.stream("GET", "/api/events") as stream:
                assert stream.status_code == 200
                async for _ in stream.aiter_lines():
                    pass
