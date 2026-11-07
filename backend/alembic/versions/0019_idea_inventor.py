"""idea inventor (TT-047)

`ideas.inventor_id`: who came up with the idea. Nullable. Hand-written backfill: each existing idea
gets the acting user of its `created` activity row when that row names one (rows written before
accounts existed do not); the others stay empty. `activity_log` is only read.

Revision ID: 0019
Revises: 0018
"""

import sqlalchemy as sa

from alembic import op

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("ideas", sa.Column("inventor_id", sa.Integer(), nullable=True))
    op.create_index("ix_ideas_inventor_id", "ideas", ["inventor_id"])
    op.create_foreign_key("ideas_inventor_id_fkey", "ideas", "users", ["inventor_id"], ["id"])
    op.execute(
        "UPDATE ideas SET inventor_id = a.actor_user_id FROM activity_log a "
        "WHERE a.entity_type = 'idea' AND a.entity_id = ideas.id AND a.action = 'created' "
        "AND a.actor_user_id IS NOT NULL"
    )


def downgrade() -> None:
    op.drop_constraint("ideas_inventor_id_fkey", "ideas", type_="foreignkey")
    op.drop_index("ix_ideas_inventor_id", table_name="ideas")
    op.drop_column("ideas", "inventor_id")
