"""make columns NOT NULL where the models already say so

Migrations 0002 and 0004 created several foreign keys and timestamps as nullable while the
models declare them required. Only `alembic check` could see it (tests build tables from the
models), so databases migrated step by step allowed rows without a project or board.

Revision ID: 0005
Revises: 0004
"""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

# (table, column, needs timestamp backfill)
COLUMNS = [
    ("boards", "project_id", False),
    ("boards", "created_at", True),
    ("boards", "updated_at", True),
    ("field_definitions", "project_id", False),
    ("tags", "project_id", False),
    ("saved_views", "board_id", False),
    ("task_links", "source_id", False),
    ("task_links", "target_id", False),
    ("task_links", "created_at", True),
]


def upgrade() -> None:
    for table, column, is_timestamp in COLUMNS:
        if is_timestamp:
            op.execute(f"UPDATE {table} SET {column} = now() WHERE {column} IS NULL")
        # A NULL foreign key would fail here, loudly, which is the right outcome.
        op.alter_column(table, column, nullable=False)


def downgrade() -> None:
    for table, column, _ in reversed(COLUMNS):
        op.alter_column(table, column, nullable=True)
