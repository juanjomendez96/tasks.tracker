async def make_project(client, name="Alpha"):
    r = await client.post("/api/projects", json={"name": name})
    assert r.status_code == 201, r.text
    return r.json()


async def board(client, ref, board="board"):
    return (await client.get(f"/api/projects/{ref}/boards/{board}")).json()


async def test_health_is_open(anon):
    assert (await anon.get("/health")).json() == {"status": "ok"}


async def test_api_requires_token(anon):
    assert (await anon.get("/api/projects")).status_code == 401


async def test_project_gets_default_columns(client):
    project = await make_project(client)
    assert project["slug"] == "alpha"
    b = await board(client, "alpha")  # by slug
    assert [c["name"] for c in b["columns"]] == ["Backlog", "Todo", "In Progress", "Review", "Done"]
    assert b["columns"][-1]["is_done"] is True


async def test_duplicate_slug_rejected(client):
    await make_project(client)
    r = await client.post("/api/projects", json={"name": "Alpha"})
    assert r.status_code == 422


async def test_task_defaults_to_first_column_and_appends(client):
    p = await make_project(client)
    t1 = (await client.post("/api/tasks", json={"project_id": p["id"], "title": "one"})).json()
    t2 = (await client.post("/api/tasks", json={"project_id": p["id"], "title": "two"})).json()
    assert t1["column_id"] == t2["column_id"]
    assert t2["position"] > t1["position"]
    assert t1["source"] == "ui"


async def test_move_between_and_across_columns(client):
    p = await make_project(client)
    cols = (await board(client, p["id"]))["columns"]
    backlog, todo = cols[0]["id"], cols[1]["id"]
    ids = []
    for title in "abc":
        r = await client.post("/api/tasks", json={"project_id": p["id"], "title": title})
        ids.append(r.json()["id"])
    a, b, c = ids

    # move c between a and b
    r = await client.post(
        f"/api/tasks/{c}/move", json={"column_id": backlog, "after_id": a, "before_id": b}
    )
    assert r.status_code == 200
    order = [t["title"] for t in (await board(client, p["id"]))["columns"][0]["tasks"]]
    assert order == ["a", "c", "b"]

    # move a to the top of an empty column, then b above it
    await client.post(f"/api/tasks/{a}/move", json={"column_id": todo})
    await client.post(f"/api/tasks/{b}/move", json={"column_id": todo, "before_id": a})
    todo_tasks = (await board(client, p["id"]))["columns"][1]["tasks"]
    assert [t["title"] for t in todo_tasks] == ["b", "a"]


async def test_move_to_foreign_column_rejected(client):
    p1, p2 = await make_project(client, "One"), await make_project(client, "Two")
    foreign = (await board(client, p2["id"]))["columns"][0]["id"]
    t = (await client.post("/api/tasks", json={"project_id": p1["id"], "title": "x"})).json()
    r = await client.post(f"/api/tasks/{t['id']}/move", json={"column_id": foreign})
    assert r.status_code == 422


async def test_search_by_text_tag_and_column(client):
    p = await make_project(client)
    await client.post(
        "/api/tasks", json={"project_id": p["id"], "title": "Write docs", "tags": ["docs"]}
    )
    await client.post(
        "/api/tasks",
        json={"project_id": p["id"], "title": "Fix bug", "description": "crash on login"},
    )
    assert len((await client.get("/api/tasks", params={"q": "login"})).json()) == 1
    assert len((await client.get("/api/tasks", params={"tag": "docs"})).json()) == 1
    assert len((await client.get("/api/tasks", params={"project": p["id"]})).json()) == 2


async def test_update_and_delete_task(client):
    p = await make_project(client)
    t = (await client.post("/api/tasks", json={"project_id": p["id"], "title": "x"})).json()
    r = await client.patch(f"/api/tasks/{t['id']}", json={"priority": "urgent", "tags": ["a"]})
    assert r.json()["priority"] == "urgent" and r.json()["tags"] == ["a"]
    assert (await client.delete(f"/api/tasks/{t['id']}")).status_code == 204
    assert (await client.get(f"/api/tasks/{t['id']}")).status_code == 404


async def test_promote_idea(client):
    p = await make_project(client)
    idea = (
        await client.post("/api/ideas", json={"title": "Dark mode", "project_id": p["id"]})
    ).json()
    tasks = (await client.post(f"/api/ideas/{idea['id']}/promote", json={})).json()
    assert [t["title"] for t in tasks] == ["Dark mode"]
    assert tasks[0]["idea_id"] == idea["id"]
    ideas = (await client.get("/api/ideas", params={"status": "promoted"})).json()
    assert ideas[0]["id"] == idea["id"] and ideas[0]["task_count"] == 1


async def test_idea_requires_a_project(client):
    r = await client.post("/api/ideas", json={"title": "Orphan"})
    assert r.status_code == 422


async def test_session_lifecycle(client):
    p = await make_project(client)
    t = (await client.post("/api/tasks", json={"project_id": p["id"], "title": "x"})).json()
    body = {"external_session_id": "abc-123", "project_id": p["id"], "title": "Spike"}
    s = (await client.post("/api/sessions", json=body)).json()
    again = (await client.post("/api/sessions", json=body)).json()
    assert again["id"] == s["id"]  # idempotent on external id

    await client.post("/api/sessions/abc-123/notes", json={"text": "found the bug"})
    await client.post(
        "/api/sessions/abc-123/tasks", json={"task_id": t["id"], "relation": "completed"}
    )
    await client.post(
        "/api/sessions/abc-123/tasks", json={"task_id": t["id"], "relation": "completed"}
    )
    await client.post("/api/sessions/abc-123/end", json={"summary": "done"})

    d = (await client.get("/api/sessions/abc-123")).json()
    assert d["summary"] == "done" and d["ended_at"] is not None
    assert d["notes"][0]["text"] == "found the bug"
    assert d["tasks"] == [{"task_id": t["id"], "title": "x", "relation": "completed"}]


async def test_events_published(client):
    import asyncio

    from app.services import events

    gen = events.subscribe()
    pending = asyncio.ensure_future(gen.__anext__())
    await asyncio.sleep(0.05)  # let the subscriber register
    p = await make_project(client)
    got = (await asyncio.wait_for(pending, 1))[0]  # the first of a batch (TT-045)
    assert got["event"] == "project.created" and got["data"]["id"] == p["id"]
    await gen.aclose()
