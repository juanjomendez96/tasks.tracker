from tests.test_api import board, make_project
from tests.test_links import link, task


async def test_project_gets_a_key_from_its_name(client):
    assert (await make_project(client, "Tasks Tracker"))["key"] == "TT"
    assert (await make_project(client, "Portfolio"))["key"] == "POR"
    # A taken prefix gets a number instead of failing.
    assert (await make_project(client, "Team Tools"))["key"] == "TT2"


async def test_keys_count_per_project_not_per_board(client):
    a = await make_project(client, "Alpha Beta")
    b = await make_project(client, "Gamma")
    second = (await client.post(f"/api/projects/{a['id']}/boards", json={"name": "Second"})).json()
    first_col = (await board(client, a["id"]))["columns"][0]["id"]
    other_col = (await board(client, a["id"], second["slug"]))["columns"][0]["id"]

    t1 = await task(client, a["id"], "one", first_col)
    t2 = await task(client, a["id"], "two", other_col)  # another board, same sequence
    t3 = await task(client, b["id"], "three")
    assert [t1["key"], t2["key"], t3["key"]] == ["AB-001", "AB-002", "GAM-001"]
    assert [t1["number"], t2["number"], t3["number"]] == [1, 2, 1]


async def test_numbers_are_not_reused_after_a_delete(client):
    project = await make_project(client, "Alpha Beta")
    first = await task(client, project["id"], "one")
    await client.delete(f"/api/tasks/{first['id']}")
    assert (await task(client, project["id"], "two"))["key"] == "AB-002"


async def test_key_can_be_changed_but_not_to_a_taken_one(client):
    a = await make_project(client, "Alpha Beta")
    b = await make_project(client, "Gamma")
    t = await task(client, a["id"], "one")
    assert (await client.patch(f"/api/projects/{a['id']}", json={"key": "alp"})).json()[
        "key"
    ] == "ALP"
    assert (await client.get(f"/api/tasks/{t['id']}")).json()["key"] == "ALP-001"
    clash = await client.patch(f"/api/projects/{b['id']}", json={"key": "ALP"})
    assert clash.status_code == 422
    assert (await client.patch(f"/api/projects/{b['id']}", json={"key": "1x"})).status_code == 422


async def test_search_finds_a_task_by_its_key(client):
    project = await make_project(client, "Alpha Beta")
    await task(client, project["id"], "something")
    target = await task(client, project["id"], "unrelated title")
    found = (await client.get("/api/tasks", params={"q": "ab-2"})).json()
    assert [t["id"] for t in found] == [target["id"]]
    refs = (
        await client.get(f"/api/projects/{project['id']}/task-refs", params={"q": "AB-002"})
    ).json()
    assert [r["key"] for r in refs] == ["AB-002"]


async def test_links_name_tasks_by_key(client):
    project = await make_project(client, "Alpha Beta")
    a = await task(client, project["id"], "A")
    b = await task(client, project["id"], "B")
    await link(client, a["id"], b["id"], "blocks")
    other = (await client.get(f"/api/tasks/{a['id']}/links")).json()[0]["other"]
    assert other["key"] == "AB-002"
