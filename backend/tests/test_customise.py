from tests.test_api import board, make_project


async def define(client, project_id, label, type, **extra):
    return await client.post(
        f"/api/projects/{project_id}/fields", json={"label": label, "type": type, **extra}
    )


async def task(client, project_id, **extra):
    r = await client.post("/api/tasks", json={"project_id": project_id, "title": "t", **extra})
    return r


async def test_field_definition_rules(client):
    p = await make_project(client)
    ok = await define(client, p["id"], "Skill practised", "select", options=[{"value": "fastapi"}])
    assert ok.status_code == 201 and ok.json()["key"] == "skill_practised"
    assert (
        await define(client, p["id"], "Skill practised", "text")
    ).status_code == 422  # duplicate key
    assert (await define(client, p["id"], "Level", "select")).status_code == 422  # needs options
    assert (
        await define(client, p["id"], "Notes", "text", options=[{"value": "x"}])
    ).status_code == 422


async def test_task_field_values_are_validated(client):
    p = await make_project(client)
    await define(
        client, p["id"], "Skill", "select", options=[{"value": "fastapi"}, {"value": "react"}]
    )
    await define(client, p["id"], "Estimate", "number")
    await define(client, p["id"], "Repo", "url")
    await define(client, p["id"], "Due soon", "checkbox")
    await define(client, p["id"], "Start", "date")

    good = {
        "skill": "react",
        "estimate": 3.5,
        "repo": "https://x.dev",
        "due_soon": True,
        "start": "2026-12-31",
    }
    r = await task(client, p["id"], fields=good)
    assert r.status_code == 201 and r.json()["fields"] == good

    for bad in (
        {"skill": "cobol"},
        {"estimate": "three"},
        {"estimate": True},
        {"repo": "x.dev"},
        {"due_soon": "yes"},
        {"start": "tomorrow"},
        {"nonsense": 1},
    ):
        assert (await task(client, p["id"], fields=bad)).status_code == 422, bad


async def test_update_merges_fields_and_null_clears(client):
    p = await make_project(client)
    await define(client, p["id"], "Estimate", "number")
    await define(client, p["id"], "Repo", "url")
    t = (await task(client, p["id"], fields={"estimate": 2})).json()
    r = await client.patch(f"/api/tasks/{t['id']}", json={"fields": {"repo": "https://a.b"}})
    assert r.json()["fields"] == {"estimate": 2, "repo": "https://a.b"}
    r = await client.patch(f"/api/tasks/{t['id']}", json={"fields": {"estimate": None}})
    assert r.json()["fields"] == {"repo": "https://a.b"}
    assert (
        await client.patch(f"/api/tasks/{t['id']}", json={"fields": {"typo": 1}})
    ).status_code == 422
    # editing other attributes leaves fields alone
    r = await client.patch(f"/api/tasks/{t['id']}", json={"title": "renamed"})
    assert r.json()["fields"] == {"repo": "https://a.b"}


async def test_deleting_a_field_strips_its_values(client):
    p = await make_project(client)
    keep = (await define(client, p["id"], "Estimate", "number")).json()
    gone = (await define(client, p["id"], "Repo", "url")).json()
    t = (await task(client, p["id"], fields={"estimate": 1, "repo": "https://a.b"})).json()
    assert (await client.delete(f"/api/fields/{gone['id']}")).status_code == 204
    assert (await client.get(f"/api/tasks/{t['id']}")).json()["fields"] == {"estimate": 1}
    view = await board(client, p["id"])
    assert [f["key"] for f in view["fields"]] == [keep["key"]]


async def test_field_update_and_select_options(client):
    p = await make_project(client)
    f = (await define(client, p["id"], "Skill", "select", options=[{"value": "a"}])).json()
    r = await client.patch(
        f"/api/fields/{f['id']}",
        json={
            "options": [{"value": "a", "color": "#112233"}, {"value": "b"}],
            "show_on_card": True,
        },
    )
    assert r.json()["show_on_card"] is True and r.json()["options"][0]["color"] == "#112233"
    assert (await client.patch(f"/api/fields/{f['id']}", json={"options": []})).status_code == 422
    text = (await define(client, p["id"], "Notes", "text")).json()
    assert (
        await client.patch(f"/api/fields/{text['id']}", json={"options": [{"value": "x"}]})
    ).status_code == 422


async def test_search_by_priority_and_field(client):
    p = await make_project(client)
    await define(
        client, p["id"], "Skill", "select", options=[{"value": "fastapi"}, {"value": "react"}]
    )
    await task(client, p["id"], priority="urgent", fields={"skill": "fastapi"})
    await task(client, p["id"], priority="low", fields={"skill": "react"})
    await task(client, p["id"])
    found = (await client.get("/api/tasks", params={"fields": '{"skill": "react"}'})).json()
    assert [t["priority"] for t in found] == ["low"]
    assert len((await client.get("/api/tasks", params={"priority": "urgent"})).json()) == 1
    assert (await client.get("/api/tasks", params={"fields": "[1]"})).status_code == 422


async def test_tag_colours(client):
    p = await make_project(client)
    await task(client, p["id"], tags=["backend", "ai"])
    await task(client, p["id"], tags=["backend"])
    r = await client.put(f"/api/projects/{p['id']}/tags/backend", json={"color": "#00aa88"})
    assert r.json() == {"name": "backend", "color": "#00aa88", "count": 2}
    assert (
        await client.put(f"/api/projects/{p['id']}/tags/backend", json={"color": "green"})
    ).status_code == 422
    tags = {t["name"]: t for t in (await board(client, p["id"]))["tags"]}
    assert tags["backend"]["color"] == "#00aa88" and tags["ai"]["color"] is None
    # recolour is an upsert; an unused coloured tag still lists
    await client.put(f"/api/projects/{p['id']}/tags/backend", json={"color": "#111111"})
    await client.put(f"/api/projects/{p['id']}/tags/spare", json={"color": "#222222"})
    listed = {t["name"]: t for t in (await client.get(f"/api/projects/{p['id']}/tags")).json()}
    assert listed["backend"]["color"] == "#111111" and listed["spare"]["count"] == 0
    assert (await client.delete(f"/api/projects/{p['id']}/tags/spare")).status_code == 204
    assert (await client.delete(f"/api/projects/{p['id']}/tags/spare")).status_code == 404


async def test_saved_views_belong_to_a_board(client):
    p = await make_project(client)
    b = (await board(client, p["id"]))["board"]
    v = (
        await client.post(
            f"/api/boards/{b['id']}/views",
            json={"name": "Urgent", "filters": {"priority": ["urgent"]}},
        )
    ).json()
    assert v["filters"] == {"priority": ["urgent"]}
    r = await client.patch(f"/api/views/{v['id']}", json={"name": "Fires"})
    assert r.json()["name"] == "Fires"
    assert [x["name"] for x in (await board(client, p["id"]))["views"]] == ["Fires"]
    assert (await client.delete(f"/api/views/{v['id']}")).status_code == 204
    assert (await board(client, p["id"]))["views"] == []


async def test_project_settings_priority_colours(client):
    p = await make_project(client)
    r = await client.patch(
        f"/api/projects/{p['id']}", json={"settings": {"priority_colors": {"urgent": "#ff0000"}}}
    )
    assert r.json()["settings"]["priority_colors"] == {"urgent": "#ff0000"}
    bad = await client.patch(
        f"/api/projects/{p['id']}", json={"settings": {"priority_colors": {"urgent": "red"}}}
    )
    assert bad.status_code == 422
    bad = await client.patch(
        f"/api/projects/{p['id']}", json={"settings": {"priority_colors": {"huge": "#ff0000"}}}
    )
    assert bad.status_code == 422
