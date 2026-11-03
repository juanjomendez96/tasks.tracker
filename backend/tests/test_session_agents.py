"""TT-027: background agents (subagents) recorded as sessions under the session that started them."""

SID = "00893aaf-19fa-41d2-8238-13269b9b3ca0"
AGENT = "a1b2c3d4e5f6a7b8"  # the shape of a Claude Code agent_id


async def _project(client, name="Alpha"):
    r = await client.post(
        "/api/projects", json={"name": name, "first_admin_username": client.username}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def test_an_agent_is_a_session_under_its_parent(client):
    """TEST-TT-027-01 verifies REQ-TT-027-01: parent link, agent type, the parent's project."""
    project = await _project(client)
    parent = await client.post(
        "/api/sessions",
        json={"external_session_id": SID, "project_id": project["id"], "cwd": "/repo"},
    )
    assert parent.status_code == 201, parent.text
    r = await client.post(
        "/api/sessions",
        json={
            "external_session_id": AGENT,
            "parent_session_id": SID,
            "agent_type": "general-purpose",
            "cwd": "/repo",
            "git_branch": "main",
            "start_source": "subagent",
        },
    )
    assert r.status_code == 201, r.text
    agent = r.json()
    assert agent["parent_id"] == parent.json()["id"]
    assert agent["agent_type"] == "general-purpose"
    assert agent["project_id"] == project["id"]  # inherited from the parent
    assert parent.json()["parent_id"] is None and parent.json()["agent_type"] is None
    listed = {s["external_session_id"]: s for s in (await client.get("/api/sessions")).json()}
    assert listed[AGENT]["parent_id"] == parent.json()["id"]


async def test_a_parent_must_exist_and_be_yours(client, make_user, as_user):
    """TEST-TT-027-01 verifies REQ-TT-027-01: unknown parent 404, someone else's 403, nothing kept."""
    missing = await client.post(
        "/api/sessions", json={"external_session_id": AGENT, "parent_session_id": "nope"}
    )
    assert missing.status_code == 404
    await client.post("/api/sessions", json={"external_session_id": SID})
    other = await as_user(await make_user("other.admin", "admin"))
    theirs = await other.post(
        "/api/sessions", json={"external_session_id": AGENT, "parent_session_id": SID}
    )
    assert theirs.status_code == 403
    ids = [s["external_session_id"] for s in (await client.get("/api/sessions")).json()]
    assert AGENT not in ids


async def test_an_agent_ends_with_where_it_worked(client):
    """TEST-TT-027-02 verifies REQ-TT-027-02: the end stores the worktree, branch, commit and
    transcript path; a normal end without them keeps the start values."""
    await client.post("/api/sessions", json={"external_session_id": SID, "cwd": "/repo"})
    await client.post(
        "/api/sessions",
        json={"external_session_id": AGENT, "parent_session_id": SID, "cwd": "/repo"},
    )
    r = await client.post(
        f"/api/sessions/{AGENT}/end",
        json={
            "reason": "subagent_stop",
            "cwd": "/repo-tt-099",
            "git_branch": "fix/tt-099-thing",
            "git_commit": "abc1234",
            "transcript_path": f"/home/me/.claude/projects/repo/{SID}/subagents/agent-{AGENT}.jsonl",
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["cwd"], body["git_branch"], body["git_commit"]) == (
        "/repo-tt-099",
        "fix/tt-099-thing",
        "abc1234",
    )
    assert body["transcript_path"].endswith(f"agent-{AGENT}.jsonl")
    assert body["status"] == "ended" and body["end_reason"] == "subagent_stop"
    plain = (await client.post(f"/api/sessions/{SID}/end", json={"reason": "other"})).json()
    assert plain["cwd"] == "/repo"
