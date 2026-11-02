"""boards under projects, custom fields, tag colours, saved views, richer ideas

Hand-written: it backfills data (one "Board" per project, tasks.idea_id from
ideas.promoted_task_id), which autogenerate cannot express.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

JSONB = postgresql.JSONB(astext_type=sa.Text())


def upgrade() -> None:
    # --- boards: one "Board" per existing project, adopting its columns ------------------
    op.create_table(
        "boards",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE")),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("slug", sa.String(80), nullable=False),
        sa.Column("position", sa.Float(), nullable=False),
        sa.Column("color", sa.String(20), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("project_id", "slug"),
    )
    op.execute(
        "INSERT INTO boards (project_id, name, slug, position) "
        "SELECT id, 'Board', 'board', 1024 FROM projects"
    )

    op.add_column("columns", sa.Column("board_id", sa.Integer(), nullable=True))
    op.execute(
        "UPDATE columns SET board_id = boards.id FROM boards WHERE boards.project_id = columns.project_id"
    )
    op.alter_column("columns", "board_id", nullable=False)
    op.create_foreign_key(
        "columns_board_id_fkey", "columns", "boards", ["board_id"], ["id"], ondelete="CASCADE"
    )
    op.drop_column("columns", "project_id")
    op.add_column("columns", sa.Column("color", sa.String(20), nullable=True))

    # --- project-wide customisation -----------------------------------------------------
    op.add_column(
        "projects",
        sa.Column("settings", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb")),
    )
    op.create_table(
        "field_definitions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE")),
        sa.Column("key", sa.String(60), nullable=False),
        sa.Column("label", sa.String(100), nullable=False),
        sa.Column("type", sa.String(12), nullable=False),
        sa.Column("options", JSONB, nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("position", sa.Float(), nullable=False, server_default="0"),
        sa.Column("show_on_card", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("project_id", "key"),
    )
    op.create_table(
        "tags",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE")),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("color", sa.String(20), nullable=False),
        sa.UniqueConstraint("project_id", "name"),
    )
    op.create_table(
        "saved_views",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("board_id", sa.Integer(), sa.ForeignKey("boards.id", ondelete="CASCADE")),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("filters", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("position", sa.Float(), nullable=False, server_default="0"),
    )

    # --- tasks: custom field values + link back to the idea they came from ----------------
    op.add_column(
        "tasks", sa.Column("fields", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb"))
    )
    op.create_index("ix_tasks_fields", "tasks", ["fields"], postgresql_using="gin")
    op.add_column("tasks", sa.Column("idea_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "tasks_idea_id_fkey", "tasks", "ideas", ["idea_id"], ["id"], ondelete="SET NULL"
    )
    op.execute(
        "UPDATE tasks SET idea_id = ideas.id FROM ideas WHERE ideas.promoted_task_id = tasks.id"
    )

    # --- ideas: always in a project, written up in detail ------------------------------------
    op.add_column("ideas", sa.Column("problem", sa.Text(), nullable=False, server_default=""))
    op.add_column("ideas", sa.Column("outcome", sa.Text(), nullable=False, server_default=""))
    op.add_column("ideas", sa.Column("impact", sa.Integer(), nullable=True))
    op.add_column("ideas", sa.Column("effort", sa.Integer(), nullable=True))
    op.add_column(
        "ideas", sa.Column("links", JSONB, nullable=False, server_default=sa.text("'[]'::jsonb"))
    )
    op.create_check_constraint("ck_ideas_impact", "ideas", "impact BETWEEN 1 AND 5")
    op.create_check_constraint("ck_ideas_effort", "ideas", "effort BETWEEN 1 AND 5")
    # Orphans go to the first project; with no project at all they cannot be kept.
    op.execute(
        "UPDATE ideas SET project_id = (SELECT min(id) FROM projects) WHERE project_id IS NULL"
    )
    op.execute("DELETE FROM ideas WHERE project_id IS NULL")
    op.drop_constraint("ideas_project_id_fkey", "ideas", type_="foreignkey")
    op.alter_column("ideas", "project_id", nullable=False)
    op.create_foreign_key(
        "ideas_project_id_fkey", "ideas", "projects", ["project_id"], ["id"], ondelete="CASCADE"
    )
    op.drop_column("ideas", "promoted_task_id")


def downgrade() -> None:
    # ideas
    op.add_column("ideas", sa.Column("promoted_task_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "ideas_promoted_task_id_fkey",
        "ideas",
        "tasks",
        ["promoted_task_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.execute(
        "UPDATE ideas SET promoted_task_id = t.id FROM "
        "(SELECT DISTINCT ON (idea_id) idea_id, id FROM tasks WHERE idea_id IS NOT NULL "
        "ORDER BY idea_id, id) t WHERE t.idea_id = ideas.id"
    )
    op.drop_constraint("ideas_project_id_fkey", "ideas", type_="foreignkey")
    op.alter_column("ideas", "project_id", nullable=True)
    op.create_foreign_key(
        "ideas_project_id_fkey", "ideas", "projects", ["project_id"], ["id"], ondelete="SET NULL"
    )
    op.drop_constraint("ck_ideas_effort", "ideas", type_="check")
    op.drop_constraint("ck_ideas_impact", "ideas", type_="check")
    for column in ("links", "effort", "impact", "outcome", "problem"):
        op.drop_column("ideas", column)

    # tasks
    op.drop_constraint("tasks_idea_id_fkey", "tasks", type_="foreignkey")
    op.drop_column("tasks", "idea_id")
    op.drop_index("ix_tasks_fields", table_name="tasks")
    op.drop_column("tasks", "fields")

    # customisation tables
    op.drop_table("saved_views")
    op.drop_table("tags")
    op.drop_table("field_definitions")
    op.drop_column("projects", "settings")

    # columns back onto projects (columns of all boards of a project merge into one board)
    op.drop_column("columns", "color")
    op.add_column("columns", sa.Column("project_id", sa.Integer(), nullable=True))
    op.execute(
        "UPDATE columns SET project_id = boards.project_id FROM boards WHERE boards.id = columns.board_id"
    )
    op.alter_column("columns", "project_id", nullable=False)
    op.create_foreign_key(
        "columns_project_id_fkey", "columns", "projects", ["project_id"], ["id"], ondelete="CASCADE"
    )
    op.drop_column("columns", "board_id")
    op.drop_table("boards")
