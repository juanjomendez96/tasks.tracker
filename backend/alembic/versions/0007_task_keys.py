"""project keys and per-project task numbers (TT-001)

Revision ID: 0007
Revises: 0006

Hand-written because it backfills: every project gets a key derived from its name, and every task
a number following its creation order inside its project. Constraints come after the backfill.
"""

import re

import sqlalchemy as sa

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def _key(name: str, taken: set[str]) -> str:
    # Same rule as services.projects.make_key, copied so this migration never changes meaning.
    words = re.findall(r"[A-Za-z0-9]+", name)
    base = "".join(w[0] for w in words[:4]) if len(words) > 1 else (words[0][:3] if words else "")
    base = re.sub(r"^[0-9]+", "", base.upper()).ljust(2, "X")[:8] or "PR"
    key, n = base, 1
    while key in taken:
        n += 1
        key = f"{base}{n}"
    return key


def upgrade() -> None:
    op.add_column("projects", sa.Column("key", sa.String(10), nullable=True))
    op.add_column(
        "projects",
        sa.Column("task_counter", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column("tasks", sa.Column("number", sa.Integer(), nullable=True))

    bind = op.get_bind()
    taken: set[str] = set()
    for project_id, name in bind.execute(sa.text("SELECT id, name FROM projects ORDER BY id")):
        key = _key(name, taken)
        taken.add(key)
        bind.execute(
            sa.text("UPDATE projects SET key = :k WHERE id = :i"), {"k": key, "i": project_id}
        )

    bind.execute(
        sa.text(
            """
            UPDATE tasks SET number = numbered.n
            FROM (
                SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY id) AS n FROM tasks
            ) AS numbered
            WHERE tasks.id = numbered.id
            """
        )
    )
    bind.execute(
        sa.text(
            """
            UPDATE projects SET task_counter = COALESCE(
                (SELECT max(number) FROM tasks WHERE tasks.project_id = projects.id), 0)
            """
        )
    )

    op.alter_column("projects", "key", nullable=False)
    op.alter_column("tasks", "number", nullable=False)
    op.create_unique_constraint("uq_projects_key", "projects", ["key"])
    op.create_unique_constraint("uq_tasks_project_number", "tasks", ["project_id", "number"])


def downgrade() -> None:
    op.drop_constraint("uq_tasks_project_number", "tasks", type_="unique")
    op.drop_constraint("uq_projects_key", "projects", type_="unique")
    op.drop_column("tasks", "number")
    op.drop_column("projects", "task_counter")
    op.drop_column("projects", "key")
