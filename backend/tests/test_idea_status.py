"""TT-058: idea counts per status, task progress on the list, and the inventor filter."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)
from tests.test_roadmap import count_queries


async def _idea(team, title, status=None, who="editor", **extra):
    r = await team[who].post(
        "/api/ideas", json={"project_id": team["project"]["id"], "title": title, **extra}
    )
    assert r.status_code == 201, r.text
    idea = r.json()
    if status:
        r = await team[who].patch(f"/api/ideas/{idea['id']}", json={"status": status})
        assert r.status_code == 200, r.text
    return idea


async def _promote(team, idea, titles=None):
    r = await team["editor"].post(
        f"/api/ideas/{idea['id']}/promote",
        json={"board_id": team["board_id"], "column_id": team["column"], "titles": titles},
    )
    assert r.status_code == 200, r.text
    return r.json()


def _done_column(team):
    return next(c["id"] for c in team["board"]["columns"] if c["is_done"])


async def _move(team, task, column):
    r = await team["editor"].post(f"/api/tasks/{task['id']}/move", json={"column_id": column})
    assert r.status_code == 200, r.text


async def _counts(team, who="reviewer", **params):
    query = "&".join(f"{k}={v}" for k, v in params.items())
    return await team[who].get(f"/api/ideas/counts?{query}")


async def test_counts_per_status_within_access(team, client, make_user, as_user):
    """TEST-TT-058-04 verifies REQ-TT-058-04: counts per status plus open, all and done, for one
    project or every visible one; the same for every role; an outsider gets 404 and none of them."""
    await _idea(team, "a new one", tags=["ui"])
    await _idea(team, "being explored", "exploring")
    await _idea(team, "dropped", "discarded")
    finished = await _idea(team, "finished")
    tasks = await _promote(team, finished, ["one", "two"])
    for task in tasks:
        await _move(team, task, _done_column(team))
    started = await _idea(team, "started")
    await _promote(team, started)
    empty_promoted = await _idea(team, "promoted by hand", "promoted")
    assert empty_promoted

    want = {
        "new": 1,
        "exploring": 1,
        "promoted": 3,
        "discarded": 1,
        "open": 2,
        "all": 6,
        "done": 1,  # all tasks done; one with a task to go and one with no task are not
    }
    pid = team["project"]["id"]
    for who in ("pa", "editor", "reviewer", "auditor"):
        r = await _counts(team, who, project=pid)
        assert r.status_code == 200, r.text
        assert r.json() == want, who
    assert (await _counts(team, "reviewer")).json() == want  # every visible project

    assert (await _counts(team, "outsider", project=pid)).status_code == 404
    nothing = (await _counts(team, "outsider")).json()
    assert nothing["all"] == 0

    narrowed = (await _counts(team, project=pid, tag="ui")).json()
    assert narrowed["all"] == 1 and narrowed["new"] == 1


async def test_the_list_carries_task_progress_in_a_fixed_number_of_queries(team):
    """TEST-TT-058-06 verifies REQ-TT-058-06: tasks (id, key, title, board, column, done) and the
    number done on every listed idea, REST and MCP, without a query per idea."""
    idea = await _idea(team, "split me")
    first, _second = await _promote(team, idea, ["first part", "second part"])
    await _move(team, first, _done_column(team))

    pid = team["project"]["id"]
    listed = (await team["reviewer"].get(f"/api/ideas?project={pid}")).json()
    got = next(i for i in listed if i["id"] == idea["id"])
    assert got["task_count"] == 2 and got["tasks_done"] == 1
    assert [(t["title"], t["done"]) for t in got["tasks"]] == [
        ("first part", True),
        ("second part", False),
    ]
    ref = got["tasks"][0]
    assert ref["id"] == first["id"] and ref["key"] == first["key"]
    assert ref["board_slug"] and ref["column_name"]

    detail = (await team["reviewer"].get(f"/api/ideas/{idea['id']}")).json()
    assert detail["tasks_done"] == 1 and len(detail["tasks"]) == 2

    with acting_as(team["pa_user"]):
        rows = payload(await call("list_ideas", project=team["project"]["slug"]))
    mcp = next(i for i in rows if i["id"] == idea["id"])
    assert mcp["tasks_done"] == 1 and [t["key"] for t in mcp["tasks"]] == [
        t["key"] for t in got["tasks"]
    ]

    async def listing():
        r = await team["reviewer"].get(f"/api/ideas?project={pid}")
        assert r.status_code == 200

    few = await count_queries(listing)
    for n in range(5):
        more = await _idea(team, f"more {n}")
        await _promote(team, more)
    assert await count_queries(listing) == few


async def test_ideas_and_counts_filter_by_inventor(team):
    """TEST-TT-058-11 verifies REQ-TT-058-11: `inventor` (a username) narrows the list and the
    counts on the server; an unknown name matches nothing; MCP `list_ideas` takes it too."""
    await _idea(team, "the editor's")
    await _idea(team, "the reviewer's", inventor_id=team["reviewer_user"].id)
    pid = team["project"]["id"]

    listed = (await team["pa"].get(f"/api/ideas?project={pid}&inventor=the.reviewer")).json()
    assert [i["title"] for i in listed] == ["the reviewer's"]
    counts = (await _counts(team, project=pid, inventor="the.reviewer")).json()
    assert counts["all"] == 1 and counts["open"] == 1
    assert (await _counts(team, project=pid, inventor="nobody.here")).json()["all"] == 0

    with acting_as(team["pa_user"]):
        rows = payload(
            await call("list_ideas", project=team["project"]["slug"], inventor="the.editor")
        )
    assert [i["title"] for i in rows] == ["the editor's"]
