"""TT-060: roadmap rows ordered by start date inside each lane, earliest at the top."""
# ruff: noqa: F811  (fixtures imported from test_roadmap)

from tests.test_roadmap import _now, bars, project, roadmap, seed, titles  # noqa: F401


async def test_rows_are_ordered_by_the_start_the_bar_is_drawn_from(client, project, seed):
    """TEST-TT-060-01 verifies REQ-TT-060-01: the earliest start first, whatever the board order; a
    task without a start date sorts by its creation day, the start its bar is drawn from."""
    await seed.task("Late start", start="2026-11-20", due="2026-11-30", position=1)
    await seed.task(
        "No start, made early", due="2026-11-25", created="2026-10-20T09:00", position=2
    )
    await seed.task("Early start", "In Progress", start="2026-11-02", due="2026-11-10", position=3)
    await seed.save()
    data = await roadmap(client, project)
    assert titles(data) == ["No start, made early", "Early start", "Late start"]
    assert [b["row"] for b in bars(data)] == [0, 1, 2]
    starts = [b["start"] for b in bars(data)]
    assert starts == sorted(starts)


async def test_ties_go_to_the_due_date_then_the_board_order(client, project, seed):
    """TEST-TT-060-02 verifies REQ-TT-060-02: same start, the earlier due date first; same start
    and due date, the board order (column, position, id)."""
    await seed.task("Due later", start="2026-11-05", due="2026-11-28", position=1)
    await seed.task("Second in the column", start="2026-11-05", due="2026-11-20", position=3)
    await seed.task("First in the column", start="2026-11-05", due="2026-11-20", position=2)
    await seed.task("In a later column", "Done", start="2026-11-05", due="2026-11-20", position=0)
    await seed.save()
    data = await roadmap(client, project)
    assert titles(data) == [
        "First in the column",
        "Second in the column",
        "In a later column",
        "Due later",
    ]


async def test_subtasks_stay_under_their_parent_ordered_by_start(client, project, seed):
    """TEST-TT-060-03 verifies REQ-TT-060-03: a subtask sits right under its parent in the lane,
    even when it starts before tasks above it; subtasks of one parent go by start among themselves;
    a subtask whose parent is not on the roadmap takes its own place."""
    first = await seed.task("First", start="2026-11-02", due="2026-11-30")
    parent = await seed.task("Parent", start="2026-11-10", due="2026-11-30")
    await seed.task("Later child", start="2026-11-20", due="2026-11-25", parent=parent, position=0)
    await seed.task(
        "Earlier child", start="2026-11-01", due="2026-11-25", parent=parent, position=9
    )
    unplanned = await seed.task("Parent without a due date")
    await seed.task("Orphan", start="2026-11-05", due="2026-11-25", parent=unplanned)
    assert first
    await seed.save()
    data = await roadmap(client, project)
    assert titles(data) == ["First", "Orphan", "Parent", "Earlier child", "Later child"]
