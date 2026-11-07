"""task search index: GIN over the task text that the ⌘K search reads (TT-046)

An index only: no data changes and no backfill. The expression must stay the same as
`models.TASK_SEARCH_SQL` and `tasks.search_vector()`, or the planner will not use it.

Revision ID: 0020
Revises: 0019
"""

from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None

EXPRESSION = "to_tsvector('simple', title || ' ' || description || ' ' || output)"


def upgrade() -> None:
    op.execute(f"CREATE INDEX ix_tasks_search ON tasks USING gin ({EXPRESSION})")


def downgrade() -> None:
    op.execute("DROP INDEX ix_tasks_search")
