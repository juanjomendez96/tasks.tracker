from tests.test_api import board, make_project


async def new_board(client, project_id, name, **extra):
    r = await client.post(f"/api/projects/{project_id}/boards", json={"name": name, **extra})
    assert r.status_code == 201, r.text
    return r.json()


async def add_task(client, project_id, title, **extra):
    r = await client.post("/api/tasks", json={"project_id": project_id, "title": title, **extra})
    assert r.status_code == 201, r.text
    return r.json()


async def test_new_project_has_one_board_with_default_columns(client):
    p = await make_project(client)
    boards = (await client.get(f"/api/projects/{p['id']}/boards")).json()
    assert [b["slug"] for b in boards] == ["board"]
    view = await board(client, p["id"])
    assert [c["name"] for c in view["columns"]] == [
        "Backlog",
        "Todo",
        "In Progress",
        "Review",
        "Done",
    ]


async def test_create_board_slugs_are_unique_and_columns_can_be_copied(client):
    p = await make_project(client)
    first = (await board(client, p["id"]))["board"]
    a = await new_board(client, p["id"], "Sprint", copy_columns_from=first["id"])
    b = await new_board(client, p["id"], "Sprint")
    assert (a["slug"], b["slug"]) == ("sprint", "sprint-2")
    copied = (await board(client, p["id"], "sprint"))["columns"]
    assert [c["name"] for c in copied] == ["Backlog", "Todo", "In Progress", "Review", "Done"]
    assert copied[0]["id"] != (await board(client, p["id"]))["columns"][0]["id"]


async def test_tasks_default_to_first_board_and_target_other_boards(client):
    p = await make_project(client)
    sprint = await new_board(client, p["id"], "Sprint")
    await add_task(client, p["id"], "on first")
    await add_task(client, p["id"], "on sprint", board_id=sprint["id"])
    assert [t["title"] for c in (await board(client, p["id"]))["columns"] for t in c["tasks"]] == [
        "on first"
    ]
    titles = [
        t["title"] for c in (await board(client, p["id"], "sprint"))["columns"] for t in c["tasks"]
    ]
    assert titles == ["on sprint"]


async def test_column_id_alone_selects_its_board(client):
    p = await make_project(client)
    await new_board(client, p["id"], "Sprint")
    col = (await board(client, p["id"], "sprint"))["columns"][1]
    t = await add_task(client, p["id"], "x", column_id=col["id"])
    assert t["column_id"] == col["id"]


async def test_move_task_across_boards_of_same_project(client):
    p = await make_project(client)
    await new_board(client, p["id"], "Sprint")
    t = await add_task(client, p["id"], "travels")
    target = (await board(client, p["id"], "sprint"))["columns"][2]
    r = await client.post(f"/api/tasks/{t['id']}/move", json={"column_id": target["id"]})
    assert r.status_code == 200 and r.json()["column_id"] == target["id"]
    assert (await client.get("/api/tasks", params={"board": target["board_id"]})).json()[0][
        "id"
    ] == t["id"]


async def test_move_task_to_other_projects_board_rejected(client):
    p1, p2 = await make_project(client, "One"), await make_project(client, "Two")
    t = await add_task(client, p1["id"], "x")
    foreign = (await board(client, p2["id"]))["columns"][0]["id"]
    assert (
        await client.post(f"/api/tasks/{t['id']}/move", json={"column_id": foreign})
    ).status_code == 422


async def test_cannot_delete_only_board(client):
    p = await make_project(client)
    only = (await board(client, p["id"]))["board"]
    assert (await client.delete(f"/api/boards/{only['id']}")).status_code == 422


async def test_delete_board_needs_move_to_when_it_has_tasks(client):
    p = await make_project(client)
    sprint = await new_board(client, p["id"], "Sprint")
    first = (await board(client, p["id"]))["board"]
    await add_task(client, p["id"], "keep me", board_id=sprint["id"])

    assert (await client.delete(f"/api/boards/{sprint['id']}")).status_code == 422
    assert (
        await client.delete(f"/api/boards/{sprint['id']}", params={"move_to": 9999})
    ).status_code == 422
    assert (
        await client.delete(f"/api/boards/{sprint['id']}", params={"move_to": first["id"]})
    ).status_code == 204
    kept = [t["title"] for c in (await board(client, p["id"]))["columns"] for t in c["tasks"]]
    assert kept == ["keep me"]


async def test_delete_empty_board_and_reorder_boards(client):
    p = await make_project(client)
    first = (await board(client, p["id"]))["board"]
    a = await new_board(client, p["id"], "A")
    b = await new_board(client, p["id"], "B")
    r = await client.put(
        f"/api/projects/{p['id']}/boards/order", json={"ids": [b["id"], first["id"], a["id"]]}
    )
    assert [x["slug"] for x in r.json()] == ["b", "board", "a"]
    assert (
        await client.put(f"/api/projects/{p['id']}/boards/order", json={"ids": [a["id"]]})
    ).status_code == 422
    assert (await client.delete(f"/api/boards/{a['id']}")).status_code == 204


async def test_delete_column_never_drops_tasks_silently(client):
    p = await make_project(client)
    cols = (await board(client, p["id"]))["columns"]
    backlog, todo = cols[0], cols[1]
    await add_task(client, p["id"], "a", column_id=backlog["id"])
    await add_task(client, p["id"], "b", column_id=backlog["id"])
    await add_task(client, p["id"], "c", column_id=todo["id"])

    assert (await client.delete(f"/api/columns/{backlog['id']}")).status_code == 422
    assert (
        await client.delete(f"/api/columns/{backlog['id']}", params={"move_to": backlog["id"]})
    ).status_code == 422
    assert (
        await client.delete(f"/api/columns/{backlog['id']}", params={"move_to": todo["id"]})
    ).status_code == 204
    todo_now = (await board(client, p["id"]))["columns"][0]
    assert [t["title"] for t in todo_now["tasks"]] == ["c", "a", "b"]  # appended, order kept


async def test_column_edit_and_reorder(client):
    p = await make_project(client)
    cols = (await board(client, p["id"]))["columns"]
    r = await client.patch(
        f"/api/columns/{cols[0]['id']}", json={"name": "Ideas", "color": "#ff0000", "wip_limit": 3}
    )
    assert (
        r.json()["name"] == "Ideas"
        and r.json()["color"] == "#ff0000"
        and r.json()["wip_limit"] == 3
    )
    assert (
        await client.patch(f"/api/columns/{cols[0]['id']}", json={"color": "red"})
    ).status_code == 422
    order = [c["id"] for c in reversed(cols)]
    r = await client.put(f"/api/boards/{cols[0]['board_id']}/columns/order", json={"ids": order})
    assert [c["id"] for c in r.json()] == order
    added = await client.post(
        f"/api/boards/{cols[0]['board_id']}/columns", json={"name": "Blocked"}
    )
    assert added.json()["position"] > max(c["position"] for c in r.json())


async def test_list_all_boards_for_navigation(client):
    p1, p2 = await make_project(client, "One"), await make_project(client, "Two")
    await new_board(client, p1["id"], "Sprint")
    boards = (await client.get("/api/boards")).json()
    assert [(b["project_id"], b["slug"]) for b in boards] == [
        (p1["id"], "board"),
        (p1["id"], "sprint"),
        (p2["id"], "board"),
    ]


async def test_delete_board_with_its_tasks_is_an_explicit_choice(client):
    p = await make_project(client)
    sprint = await new_board(client, p["id"], "Sprint")
    t = await add_task(client, p["id"], "doomed", board_id=sprint["id"])
    first = (await board(client, p["id"]))["board"]

    both = await client.delete(
        f"/api/boards/{sprint['id']}", params={"move_to": first["id"], "delete_tasks": True}
    )
    assert both.status_code == 422  # ambiguous: move or delete?
    assert (await client.get(f"/api/tasks/{t['id']}")).status_code == 200  # nothing happened

    assert (
        await client.delete(f"/api/boards/{sprint['id']}", params={"delete_tasks": True})
    ).status_code == 204
    assert (await client.get(f"/api/tasks/{t['id']}")).status_code == 404
    assert [b["slug"] for b in (await client.get(f"/api/projects/{p['id']}/boards")).json()] == [
        "board"
    ]


async def test_delete_project_removes_everything_it_owns(client):
    p = await make_project(client, "Doomed")
    other = await make_project(client, "Keeper")
    t = await add_task(client, p["id"], "task")
    keep = await add_task(client, other["id"], "kept")
    idea = (await client.post("/api/ideas", json={"project_id": p["id"], "title": "idea"})).json()
    await client.post("/api/sessions", json={"external_session_id": "s-1", "project_id": p["id"]})

    assert (await client.delete(f"/api/projects/{p['id']}")).status_code == 204
    assert (await client.get(f"/api/projects/{p['id']}/boards/board")).status_code == 404
    assert (await client.get(f"/api/tasks/{t['id']}")).status_code == 404
    assert (await client.get(f"/api/ideas/{idea['id']}")).status_code == 404
    assert (
        await client.get(f"/api/tasks/{keep['id']}")
    ).status_code == 200  # other project untouched
    assert (await client.get("/api/sessions/s-1")).json()["project_id"] is None  # log is kept
    assert [x["slug"] for x in (await client.get("/api/boards")).json()] == ["board"]
    assert (await client.delete(f"/api/projects/{p['id']}")).status_code == 404
