"""project accent defaults to the theme coral

Projects still on the old indigo default (never customised) move to the new default.

Revision ID: 0003
Revises: 0002
"""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE projects SET color = '#ff6b57' WHERE color = '#6366f1'")


def downgrade() -> None:
    op.execute("UPDATE projects SET color = '#6366f1' WHERE color = '#ff6b57'")
