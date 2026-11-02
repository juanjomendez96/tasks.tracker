import pytest

from tests.test_api import board, make_project


async def task(client, project_id, title, column_id=None, **extra):
    body = {"project_id": project_id, "title": title, **extra}
    if column_id:
        body["column_id"] = column_id
    r = await client.post("/api/tasks", json=body)
    assert r.status_code == 201, r.text
    return r.json()


async def link(client, task_id, other_id, kind):
    return await client.post(
        f"/api/tasks/{task_id}/links", json={"other_id": other_id, "kind": kind}
    )


async def links_of(client, task_id):
    r = await client.get(f"/api/tasks/{task_id}/links")
    assert r.status_code == 200, r.text
    return r.json()


# kind seen from the task you link from -> what the other task reads
INVERSE = {
    "relates_to": ("relates to", "relates_to", "relates to"),
    "blocks": ("blocks", "blocked_by", "is blocked by"),
    "blocked_by": ("is blocked by", "blocks", "blocks"),
    "causes": ("causes", "caused_by", "is caused by"),
    "caused_by": ("is caused by", "causes", "causes"),
    "duplicates": ("duplicates", "duplicated_by", "is duplicated by"),
    "duplicated_by": ("is duplicated by", "duplicates", "duplicates"),
    "follows_up": ("follows up", "followed_up_by", "is followed up by"),
    "followed_up_by": ("is followed up by", "follows_up", "follows up"),
}


@pytest.mark.parametrize("kind", list(INVERSE))
async def test_link_reads_correctly_from_both_tasks(client, kind):
    label, inverse_kind, inverse_label = INVERSE[kind]
    p = await make_project(client)
    a, b = await task(client, p["id"], "A"), await task(client, p["id"], "B")
    r = await link(client, a["id"], b["id"], kind)
    assert r.status_code == 201, r.text
    assert (r.json()["kind"], r.json()["label"], r.json()["other"]["title"]) == (kind, label, "B")

    from_a, from_b = await links_of(client, a["id"]), await links_of(client, b["id"])
    assert [(x["kind"], x["label"], x["other"]["id"]) for x in from_a] == [(kind, label, b["id"])]
    assert [(x["kind"], x["label"], x["other"]["id"]) for x in from_b] == [
        (inverse_kind, inverse_label, a["id"])
    ]


async def test_link_reports_where_the_other_task_lives(client):
    p = await make_project(client)
    sprint = (await client.post(f"/api/projects/{p['id']}/boards", json={"name": "Sprint"})).json()
    a = await task(client, p["id"], "A")
    b = await task(client, p["id"], "B", board_id=sprint["id"])
    await link(client, a["id"], b["id"], "relates_to")
    other = (await links_of(client, a["id"]))[0]["other"]
    assert (other["board_slug"], other["board_name"], other["column_name"], other["is_done"]) == (
        "sprint",
        "Sprint",
        "Backlog",
        False,
    )


async def test_rejections(client):
    p, q = await make_project(client, "One"), await make_project(client, "Two")
    a, b = await task(client, p["id"], "A"), await task(client, p["id"], "B")
    elsewhere = await task(client, q["id"], "Elsewhere")

    assert (await link(client, a["id"], a["id"], "relates_to")).status_code == 422  # itself
    cross = await link(client, a["id"], elsewhere["id"], "relates_to")
    assert cross.status_code == 422 and "same project" in cross.json()["detail"]
    assert (await link(client, a["id"], 99999, "relates_to")).status_code == 404
    assert (await link(client, a["id"], b["id"], "befriends")).status_code == 422  # unknown kind

    assert (await link(client, a["id"], b["id"], "blocks")).status_code == 201
    dup = await link(client, a["id"], b["id"], "blocks")
    assert dup.status_code == 422 and "already linked" in dup.json()["detail"]
    same_other_side = await link(client, b["id"], a["id"], "blocked_by")  # the same relationship
    assert same_other_side.status_code == 422
    reverse = await link(client, b["id"], a["id"], "blocks")  # contradicts "A blocks B"
    assert reverse.status_code == 422 and "other way round" in reverse.json()["detail"]
    assert len(await links_of(client, a["id"])) == 1


async def test_relates_to_is_symmetric(client):
    p = await make_project(client)
    a, b = await task(client, p["id"], "A"), await task(client, p["id"], "B")
    assert (await link(client, b["id"], a["id"], "relates_to")).status_code == 201
    assert (await link(client, a["id"], b["id"], "relates_to")).status_code == 422  # same pair
    # different types between the same two tasks are fine
    assert (await link(client, a["id"], b["id"], "causes")).status_code == 201
    assert {x["kind"] for x in await links_of(client, a["id"])} == {"relates_to", "causes"}


async def test_remove_link_from_either_side_and_with_task_delete(client):
    p = await make_project(client)
    a = await task(client, p["id"], "A")
    b = await task(client, p["id"], "B")
    c = await task(client, p["id"], "C")
    first = (await link(client, a["id"], b["id"], "causes")).json()
    await link(client, c["id"], a["id"], "relates_to")

    assert (await client.delete(f"/api/links/{first['id']}")).status_code == 204
    assert (await client.delete(f"/api/links/{first['id']}")).status_code == 404
    assert [x["other"]["title"] for x in await links_of(client, a["id"])] == ["C"]
    assert await links_of(client, b["id"]) == []

    assert (await client.delete(f"/api/tasks/{a['id']}")).status_code == 204
    assert await links_of(client, c["id"]) == []  # links go with the task
    assert (await client.get(f"/api/tasks/{c['id']}")).json()["link_count"] == 0


async def test_blocked_flag_and_link_count_follow_the_blockers_column(client):
    p = await make_project(client)
    cols = (await board(client, p["id"]))["columns"]
    todo, done = cols[1]["id"], cols[4]["id"]
    blocker = await task(client, p["id"], "blocker", column_id=todo)
    waiting = await task(client, p["id"], "waiting", column_id=todo)
    await link(client, blocker["id"], waiting["id"], "blocks")

    def by_title(view):
        return {t["title"]: t for c in view["columns"] for t in c["tasks"]}

    tasks = by_title(await board(client, p["id"]))
    assert (tasks["waiting"]["blocked"], tasks["waiting"]["link_count"]) == (True, 1)
    assert (tasks["blocker"]["blocked"], tasks["blocker"]["link_count"]) == (False, 1)
    assert (await client.get(f"/api/tasks/{waiting['id']}")).json()["blocked"] is True

    await client.post(f"/api/tasks/{blocker['id']}/move", json={"column_id": done})
    tasks = by_title(await board(client, p["id"]))
    assert tasks["waiting"]["blocked"] is False  # blocker is finished
    assert tasks["waiting"]["link_count"] == 1  # the link itself remains


async def test_only_blocks_links_make_a_task_blocked(client):
    p = await make_project(client)
    a, b = await task(client, p["id"], "A"), await task(client, p["id"], "B")
    await link(client, a["id"], b["id"], "causes")
    assert (await client.get(f"/api/tasks/{b['id']}")).json()["blocked"] is False


async def test_output_is_saved_returned_and_searchable(client):
    p = await make_project(client)
    t = await task(client, p["id"], "Write docs", output="Published at **docs.example**")
    assert t["output"] == "Published at **docs.example**"
    r = await client.patch(f"/api/tasks/{t['id']}", json={"output": "Shipped in release zebra"})
    assert r.json()["output"] == "Shipped in release zebra"
    found = (await client.get("/api/tasks", params={"q": "zebra", "project": p["id"]})).json()
    assert [x["id"] for x in found] == [t["id"]]
    # untouched when other fields change
    r = await client.patch(f"/api/tasks/{t['id']}", json={"title": "Docs"})
    assert r.json()["output"] == "Shipped in release zebra"
    assert (await task(client, p["id"], "no output"))["output"] == ""


async def test_task_refs_search_for_the_link_picker(client):
    p, q = await make_project(client, "One"), await make_project(client, "Two")
    a = await task(client, p["id"], "Fix login crash")
    await task(client, p["id"], "Write docs")
    await task(client, p["id"], "100% coverage")
    await task(client, q["id"], "Login elsewhere")

    refs = lambda **params: client.get(f"/api/projects/{p['id']}/task-refs", params=params)
    titles = lambda r: [x["title"] for x in r.json()]
    assert titles(await refs(q="LOGIN")) == [
        "Fix login crash"
    ]  # substring, any case, own project only
    assert titles(await refs(q="ogi")) == ["Fix login crash"]
    assert titles(await refs(q="100%")) == ["100% coverage"]  # % is literal, not a wildcard
    assert await refs(q="login", exclude=a["id"]) is not None
    assert titles(await refs(q="login", exclude=a["id"])) == []
    everything = await refs()
    assert len(everything.json()) == 3  # empty query lists recent tasks
    first = everything.json()[0]
    assert {"board_slug", "board_name", "column_name", "is_done"} <= first.keys()


async def test_pull_request_links_are_validated_and_deduplicated(client):
    p = await make_project(client)
    t = await task(
        client,
        p["id"],
        "Ship it",
        pull_requests=[" https://github.com/o/r/pull/1 ", "https://github.com/o/r/pull/1"],
    )
    assert t["pull_requests"] == ["https://github.com/o/r/pull/1"]  # trimmed, repeat dropped
    assert (await task(client, p["id"], "none"))["pull_requests"] == []

    for bad in ("github.com/o/r/pull/1", "ftp://x/y", "not a link", ""):
        r = await client.post(
            "/api/tasks", json={"project_id": p["id"], "title": "x", "pull_requests": [bad]}
        )
        assert r.status_code == 422, bad

    r = await client.patch(
        f"/api/tasks/{t['id']}",
        json={
            "pull_requests": [
                "https://github.com/o/r/pull/2",
                "https://gitlab.com/o/r/-/merge_requests/3",
            ]
        },
    )
    assert r.json()["pull_requests"] == [
        "https://github.com/o/r/pull/2",
        "https://gitlab.com/o/r/-/merge_requests/3",
    ]
    assert (
        await client.patch(f"/api/tasks/{t['id']}", json={"pull_requests": ["nope"]})
    ).status_code == 422
    # other edits leave the list alone, and an empty list clears it
    assert (await client.patch(f"/api/tasks/{t['id']}", json={"title": "Renamed"})).json()[
        "pull_requests"
    ] != []
    assert (await client.patch(f"/api/tasks/{t['id']}", json={"pull_requests": []})).json()[
        "pull_requests"
    ] == []
