"""custom fields on ideas (TT-070)

`field_definitions.applies_to` (tasks, ideas or both) and `ideas.fields` (values by key). Both have a
server default (`tasks`, `{}`), so every existing definition keeps meaning tasks and no backfill is needed.

Revision ID: 0023
Revises: 0022
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "field_definitions",
        sa.Column("applies_to", sa.String(5), nullable=False, server_default="tasks"),
    )
    op.add_column(
        "ideas",
        sa.Column("fields", postgresql.JSONB(), nullable=False, server_default="{}"),
    )


def downgrade() -> None:
    op.drop_column("ideas", "fields")
    op.drop_column("field_definitions", "applies_to")
