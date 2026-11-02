from tests.test_api import board, make_project


async def idea(client, project_id, title="Idea", **extra):
    r = await client.post("/api/ideas", json={"project_id": project_id, "title": title, **extra})
    assert r.status_code == 201, r.text
    return r.json()


async def test_idea_detail_fields_and_validation(client):
    p = await make_project(client)
    i = await idea(
        client,
        p["id"],
        problem="slow",
        outcome="fast",
        impact=5,
        effort=2,
        links=["https://a.b"],
        tags=["perf"],
    )
    assert (i["problem"], i["outcome"], i["impact"], i["effort"], i["links"]) == (
        "slow",
        "fast",
        5,
        2,
        ["https://a.b"],
    )
    for bad in ({"impact": 0}, {"impact": 6}, {"effort": 9}):
        r = await client.post("/api/ideas", json={"project_id": p["id"], "title": "x", **bad})
        assert r.status_code == 422, bad
    assert (
        await client.post("/api/ideas", json={"project_id": 999, "title": "x"})
    ).status_code == 404


async def test_edit_and_filter_ideas(client):
    p1, p2 = await make_project(client, "One"), await make_project(client, "Two")
    a = await idea(client, p1["id"], "a", tags=["x"])
    await idea(client, p2["id"], "b")
    await client.patch(f"/api/ideas/{a['id']}", json={"status": "exploring", "problem": "why"})
    assert [
        i["title"] for i in (await client.get("/api/ideas", params={"project": p1["id"]})).json()
    ] == ["a"]
    assert len((await client.get("/api/ideas", params={"status": "open"})).json()) == 2
    assert len((await client.get("/api/ideas", params={"status": "exploring"})).json()) == 1
    assert len((await client.get("/api/ideas", params={"tag": "x"})).json()) == 1
    assert (await client.get("/api/ideas", params={"sort": "bogus"})).status_code == 422


async def test_quick_wins_sort_order(client):
    p = await make_project(client)
    await idea(client, p["id"], "unrated")
    await idea(client, p["id"], "big but hard", impact=5, effort=5)  # score 0
    await idea(client, p["id"], "quick win", impact=5, effort=1)  # score 4
    await idea(client, p["id"], "small easy", impact=2, effort=1)  # score 1
    titles = lambda r: [i["title"] for i in r.json()]
    assert titles(await client.get("/api/ideas", params={"sort": "quick_wins"})) == [
        "quick win",
        "small easy",
        "big but hard",
        "unrated",
    ]
    # ties fall back to newest first
    assert titles(await client.get("/api/ideas", params={"sort": "impact"}))[:3] == [
        "quick win",
        "big but hard",
        "small easy",
    ]
    assert titles(await client.get("/api/ideas", params={"sort": "effort"}))[:2] == [
        "small easy",
        "quick win",
    ]


async def test_promote_single_task_carries_the_writeup(client):
    p = await make_project(client)
    sprint = (await client.post(f"/api/projects/{p['id']}/boards", json={"name": "Sprint"})).json()
    col = (await board(client, p["id"], "sprint"))["columns"][2]
    i = await idea(
        client,
        p["id"],
        "Cache",
        problem="slow page",
        outcome="<100ms",
        body="try redis",
        links=["https://redis.io"],
        tags=["perf"],
    )
    created = (
        await client.post(
            f"/api/ideas/{i['id']}/promote", json={"board_id": sprint["id"], "column_id": col["id"]}
        )
    ).json()
    assert len(created) == 1
    t = created[0]
    assert t["column_id"] == col["id"] and t["tags"] == ["perf"] and t["idea_id"] == i["id"]
    for text in (
        "## Problem\nslow page",
        "## Expected outcome\n<100ms",
        "## Notes\ntry redis",
        "- https://redis.io",
    ):
        assert text in t["description"]


async def test_promote_split_into_several_tasks_and_follow_links(client):
    p = await make_project(client)
    sprint = (await client.post(f"/api/projects/{p['id']}/boards", json={"name": "Sprint"})).json()
    i = await idea(client, p["id"], "Big thing")
    r = await client.post(
        f"/api/ideas/{i['id']}/promote",
        json={"board_id": sprint["id"], "titles": ["Design it", "  Build it ", "", "Ship it"]},
    )
    assert [t["title"] for t in r.json()] == ["Design it", "Build it", "Ship it"]
    assert all("From idea: **Big thing**" in t["description"] for t in r.json())

    detail = (await client.get(f"/api/ideas/{i['id']}")).json()
    assert detail["status"] == "promoted" and detail["task_count"] == 3
    assert {(t["board_slug"], t["column_name"]) for t in detail["tasks"]} == {("sprint", "Backlog")}

    # promoting again adds more tasks and keeps the status
    again = await client.post(f"/api/ideas/{i['id']}/promote", json={"titles": ["Follow-up"]})
    assert again.status_code == 200
    assert (await client.get(f"/api/ideas/{i['id']}")).json()["task_count"] == 4


async def test_promote_rejections(client):
    p1, p2 = await make_project(client, "One"), await make_project(client, "Two")
    i = await idea(client, p1["id"])
    other_board = (await board(client, p2["id"]))["board"]
    r = await client.post(f"/api/ideas/{i['id']}/promote", json={"board_id": other_board["id"]})
    assert r.status_code == 404  # not a board of the idea's project
    await client.patch(f"/api/ideas/{i['id']}", json={"status": "discarded"})
    assert (await client.post(f"/api/ideas/{i['id']}/promote", json={})).status_code == 422


async def test_deleting_an_idea_keeps_its_tasks(client):
    p = await make_project(client)
    i = await idea(client, p["id"])
    t = (await client.post(f"/api/ideas/{i['id']}/promote", json={})).json()[0]
    assert (await client.delete(f"/api/ideas/{i['id']}")).status_code == 204
    assert (await client.get(f"/api/tasks/{t['id']}")).json()["idea_id"] is None
