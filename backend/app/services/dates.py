"""Plan dates (a task's start and due date, a milestone's target) stay between 1900 and 2199 (TT-073).

A mistyped year (9999, or 0026 for 2026) would otherwise stretch the roadmap over centuries. Only the
dates being set are checked, so a task stored before the rule can still be edited and fixed.
"""

from datetime import date

from app.services.errors import Invalid

FIRST = date(1900, 1, 1)
LAST = date(2199, 12, 31)


def check(*days: date | None) -> None:
    if any(day is not None and not FIRST <= day <= LAST for day in days):
        raise Invalid("Dates must be between 1900 and 2199")
