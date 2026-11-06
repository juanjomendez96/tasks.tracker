"""assignee and personal projects (TT-041)

`tasks.assignee_id`: who a task is for. `projects.personal_owner_id`: set on a person's personal
project, unique, so each person has at most one (ADR-0012). Both nullable, no backfill: existing tasks
are unassigned and existing projects are not personal.

Revision ID: 0017
Revises: 0016
"""

import sqlalchemy as sa

from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("personal_owner_id", sa.Integer(), nullable=True))
    op.create_unique_constraint(
        "projects_personal_owner_id_key", "projects", ["personal_owner_id"]
    )
    op.create_foreign_key(
        "projects_personal_owner_id_fkey", "projects", "users", ["personal_owner_id"], ["id"]
    )
    op.add_column("tasks", sa.Column("assignee_id", sa.Integer(), nullable=True))
    op.create_index("ix_tasks_assignee_id", "tasks", ["assignee_id"])
    op.create_foreign_key("tasks_assignee_id_fkey", "tasks", "users", ["assignee_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("tasks_assignee_id_fkey", "tasks", type_="foreignkey")
    op.drop_index("ix_tasks_assignee_id", table_name="tasks")
    op.drop_column("tasks", "assignee_id")
    op.drop_constraint("projects_personal_owner_id_fkey", "projects", type_="foreignkey")
    op.drop_constraint("projects_personal_owner_id_key", "projects", type_="unique")
    op.drop_column("projects", "personal_owner_id")
