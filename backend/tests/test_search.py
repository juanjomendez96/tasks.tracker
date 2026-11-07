"""TT-046: the ⌘K search, tasks and ideas within the person's access."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

from sqlalchemy import func, literal_column, select, text
from sqlalchemy.dialects import postgresql

from app.models import Task
from app.services import tasks
from tests.test_permissions import a_task, team  # noqa: F401  (fixture)


async def find(c, q, **params):
    r = await c.get("/api/search", params={"q": q, **params})
    assert r.status_code == 200, r.text
    return r.json()


def titles(found, group="tasks"):
    return [row["title"] for row in found[group]]


async def an_idea(c, project_id, title):
    r = await c.post("/api/ideas", json={"project_id": project_id, "title": title})
    assert r.status_code == 201, r.text
    return r.json()


async def test_search_shows_only_visible_projects(team, client):
    """TEST-TT-046-01 verifies REQ-TT-046-01: members of every role find the project's tasks and
    ideas; a non-member and the application admin (no membership) find nothing; an application
    auditor finds every project but personal ones; a board role still finds that board; only
    the owner finds a personal project's content; archived projects give nothing."""
    pid = team["project"]["id"]
    await a_task(team, "zebra crossing")
    await an_idea(team["editor"], pid, "zebra idea")
    personal = (await team["editor"].get("/api/me/personal")).json()
    r = await team["editor"].post(
        "/api/tasks", json={"project_id": personal["id"], "title": "zebra private"}
    )
    assert r.status_code == 201, r.text
    await an_idea(team["editor"], personal["id"], "zebra secret idea")

    for who in ("pa", "reviewer", "auditor"):
        found = await find(team[who], "zebra")
        assert titles(found) == ["zebra crossing"], who
        assert titles(found, "ideas") == ["zebra idea"], who
    mine = await find(team["editor"], "zebra")
    assert sorted(titles(mine)) == ["zebra crossing", "zebra private"]
    assert sorted(titles(mine, "ideas")) == ["zebra idea", "zebra secret idea"]
    for c in (team["outsider"], client):
        assert await find(c, "zebra") == {"tasks": [], "ideas": []}
    audited = await find(team["app_auditor"], "zebra")
    assert titles(audited) == ["zebra crossing"]
    assert titles(audited, "ideas") == ["zebra idea"]

    # A board role (here a reviewer made auditor on a second board) still finds that board's tasks.
    second = (await team["pa"].post(f"/api/projects/{pid}/boards", json={"name": "Second"})).json()
    column = (await team["pa"].get(f"/api/projects/{pid}/boards/second")).json()["columns"][0]
    r = await team["pa"].post(
        "/api/tasks", json={"project_id": pid, "title": "zebra second", "column_id": column["id"]}
    )
    assert r.status_code == 201, r.text
    put = await team["pa"].put(
        f"/api/boards/{second['id']}/members/{team['reviewer_user'].id}", json={"role": "auditor"}
    )
    assert put.status_code == 204, put.text
    assert "zebra second" in titles(await find(team["reviewer"], "zebra"))

    archived = await team["pa"].patch(f"/api/projects/{pid}", json={"archived": True})
    assert archived.status_code == 200, archived.text
    assert await find(team["pa"], "zebra") == {"tasks": [], "ideas": []}


async def test_search_finds_keys_in_common_spellings(team):
    """TEST-TT-046-02 verifies REQ-TT-046-02: `XX-3`, `xx-003`, `xx003` and `3` with the project
    hint put the task first; a bare number without a hint is no key; a huge number is no error."""
    pid, slug = team["project"]["id"], team["project"]["slug"]
    for title in ("first", "second", "third"):
        await a_task(team, title)
    third = (await find(team["editor"], "third"))["tasks"][0]
    prefix, number = third["key"].split("-")
    n = int(number)
    for q in (f"{prefix}-{n}", f"{prefix.lower()}-{number}", f"{prefix.lower()}{number}"):
        assert (await find(team["editor"], q))["tasks"][0]["title"] == "third", q
    hinted = await find(team["editor"], str(n), project=slug)
    assert hinted["tasks"][0]["title"] == "third"
    assert (await find(team["editor"], str(n), project=str(pid)))["tasks"][0]["title"] == "third"
    assert (await find(team["editor"], str(n)))["tasks"] == []
    assert (await find(team["editor"], f"{prefix}-99999999999"))["tasks"] == []
    assert tasks.key_condition(f"{prefix}-99999999999") is None


async def test_search_matches_prefixes_titles_and_descriptions(team):
    """TEST-TT-046-03 verifies REQ-TT-046-03: the last word is a prefix, every word is needed,
    a title substring matches, a description word matches, ideas by a title prefix; query
    syntax in the input is harmless and a blank input finds nothing."""
    pid = team["project"]["id"]
    await a_task(team, "Retry webhooks")
    r = await team["editor"].post(
        "/api/tasks",
        json={"project_id": pid, "title": "Quiet one", "description": "mentions the gizmo here"},
    )
    assert r.status_code == 201, r.text
    await an_idea(team["editor"], pid, "Dark launch toggles")

    assert titles(await find(team["editor"], "webho")) == ["Retry webhooks"]
    assert titles(await find(team["editor"], "retry webho")) == ["Retry webhooks"]
    assert titles(await find(team["editor"], "retry gizmo")) == []
    assert titles(await find(team["editor"], "hook")) == ["Retry webhooks"]  # title fallback
    assert titles(await find(team["editor"], "gizmo")) == ["Quiet one"]
    assert titles(await find(team["editor"], "laun"), "ideas") == ["Dark launch toggles"]
    assert titles(await find(team["editor"], "dark tog"), "ideas") == ["Dark launch toggles"]
    for q in ("a:* & !(", "'", "&&", "_"):
        await find(team["editor"], q)
    assert await find(team["editor"], "   ") == {"tasks": [], "ideas": []}
    assert await find(team["editor"], "") == {"tasks": [], "ideas": []}


async def test_search_ranks_keys_then_the_current_project(team, client):
    """TEST-TT-046-04 verifies REQ-TT-046-04: a key match beats a title containing the same text;
    the hinted project's tasks and ideas come first; an invisible hint changes nothing."""
    pid = team["project"]["id"]
    target = await a_task(team, "target")
    await a_task(team, f"mentions {target['key']} in the title")
    found = await find(team["editor"], target["key"])
    assert titles(found) == ["target", f"mentions {target['key']} in the title"]

    other = (
        await client.post("/api/projects", json={"name": "Omega", "first_admin_username": "the.pa"})
    ).json()
    await team["pa"].post(
        f"/api/projects/{other['id']}/members", json={"username": "the.editor", "role": "editor"}
    )
    await team["editor"].post("/api/tasks", json={"project_id": other["id"], "title": "kiwi b"})
    await a_task(team, "kiwi a")  # newer, so first without a hint
    await an_idea(team["editor"], other["id"], "kiwi idea b")
    await an_idea(team["editor"], pid, "kiwi idea a")
    assert titles(await find(team["editor"], "kiwi")) == ["kiwi a", "kiwi b"]
    hinted = await find(team["editor"], "kiwi", project=other["slug"])
    assert titles(hinted) == ["kiwi b", "kiwi a"]
    assert titles(hinted, "ideas") == ["kiwi idea b", "kiwi idea a"]

    hidden = (
        await client.post(
            "/api/projects", json={"name": "Hidden", "first_admin_username": "the.pa"}
        )
    ).json()
    plain = await find(team["editor"], "kiwi")
    assert await find(team["editor"], "kiwi", project=hidden["slug"]) == plain
    assert await find(team["editor"], "kiwi", project="no-such-project") == plain


async def test_search_finds_an_idea_by_its_number(team, client):
    """TEST-TT-063-03 verifies REQ-TT-063-03: `#<id>` finds that idea first in any visible project;
    a bare number finds the hinted project's idea with that id, not another project's, and no
    idea without a hint; an idea the caller cannot see is never found by its number."""
    pid, slug = team["project"]["id"], team["project"]["slug"]
    idea = await an_idea(team["editor"], pid, "Numbered idea")
    n = idea["id"]
    await an_idea(team["editor"], pid, f"mentions #{n} in the title")
    for q in (f"#{n}", f"# {n}"):
        found = await find(team["editor"], q)
        assert found["ideas"][0]["title"] == "Numbered idea", q
    hinted = titles(await find(team["editor"], str(n), project=slug), "ideas")
    assert hinted[0] == "Numbered idea"
    assert "Numbered idea" not in titles(await find(team["editor"], str(n)), "ideas")

    other = (
        await client.post("/api/projects", json={"name": "Omega", "first_admin_username": "the.pa"})
    ).json()
    await team["pa"].post(
        f"/api/projects/{other['id']}/members", json={"username": "the.editor", "role": "editor"}
    )
    elsewhere = titles(await find(team["editor"], str(n), project=other["slug"]), "ideas")
    assert "Numbered idea" not in elsewhere

    hidden = await an_idea(team["pa"], other["id"], "Hidden idea")
    assert titles(await find(team["outsider"], f"#{hidden['id']}"), "ideas") == []
    assert titles(await find(team["outsider"], f"#{n}"), "ideas") == []
    assert titles(await find(team["reviewer"], f"#{hidden['id']}"), "ideas") == []
    assert (await find(team["editor"], f"#{hidden['id']}"))["ideas"][0]["title"] == "Hidden idea"
    assert (await find(team["editor"], "#99999999999"))["ideas"] == []


async def test_search_rows_and_limit(team):
    """TEST-TT-046-05 verifies REQ-TT-046-05: at most `limit` rows (default 5, at most 20), with
    the facts a palette row shows; done and blocked are set."""
    pid = team["project"]["id"]
    made = [await a_task(team, f"melon {i}") for i in range(6)]
    assert len((await find(team["editor"], "melon"))["tasks"]) == 5
    assert len((await find(team["editor"], "melon", limit=6))["tasks"]) == 6
    assert (
        await team["editor"].get("/api/search", params={"q": "x", "limit": 21})
    ).status_code == 422
    assert (
        await team["editor"].get("/api/search", params={"q": "x", "limit": 0})
    ).status_code == 422

    done_column = next(c for c in team["board"]["columns"] if c["is_done"])
    r = await team["editor"].post(
        f"/api/tasks/{made[0]['id']}/move", json={"column_id": done_column["id"]}
    )
    assert r.status_code == 200, r.text
    r = await team["editor"].post(
        f"/api/tasks/{made[1]['id']}/links", json={"kind": "blocked_by", "other_id": made[2]["id"]}
    )
    assert r.status_code == 201, r.text
    rows = {row["id"]: row for row in (await find(team["editor"], "melon", limit=6))["tasks"]}
    first = rows[made[0]["id"]]
    assert set(first) == {
        "id",
        "key",
        "title",
        "project_id",
        "project_slug",
        "project_name",
        "board_slug",
        "board_name",
        "column_name",
        "priority",
        "blocked",
        "done",
    }
    assert first["done"] is True and first["column_name"] == done_column["name"]
    assert first["project_id"] == pid and first["project_slug"] == team["project"]["slug"]
    assert first["board_slug"] == team["board"]["board"]["slug"]
    assert rows[made[1]["id"]]["blocked"] is True
    assert rows[made[2]["id"]]["blocked"] is False and rows[made[2]["id"]]["done"] is False

    await an_idea(team["editor"], pid, "melon idea")
    (idea,) = (await find(team["editor"], "melon"))["ideas"]
    assert set(idea) == {"id", "title", "project_id", "project_slug", "project_name", "status"}
    assert idea["status"] == "new"


async def test_search_requires_sign_in(anon):
    """TEST-TT-046-05 verifies REQ-TT-046-05: no answer without a signed-in person."""
    assert (await anon.get("/api/search", params={"q": "x"})).status_code == 401


async def test_task_text_search_uses_the_index(db):
    """TEST-TT-046-06 verifies REQ-TT-046-06: the search expression is the indexed one."""
    stmt = select(Task.id).where(
        tasks.search_vector().op("@@")(
            func.to_tsquery(literal_column("'simple'"), literal_column("'webho:*'"))
        )
    )
    sql = stmt.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True})
    await db.execute(text("SET LOCAL enable_seqscan = off"))
    plan = "\n".join((await db.execute(text(f"EXPLAIN {sql}"))).scalars())
    assert "ix_tasks_search" in plan, plan
