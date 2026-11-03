"""TT-017: completed work, dates and milestones on the Analytics page (built on TT-009)."""

from datetime import date

from app.models import Milestone
from tests.test_analytics import (  # noqa: F401  (fixtures)
    NOW,
    _now,
    at,
    kpis,
    project,
    seed,
    url,
)

DRILL = "/api/projects/{id}/analytics/tasks"


async def drill(client, project, kpi, **params):
    query = "&".join(f"{k}={v}" for k, v in {"kpi": kpi, **params}.items())
    r = await client.get(DRILL.format(id=project["id"]) + "?" + query)
    assert r.status_code == 200, r.text
    return r.json()


async def test_periods_of_180_and_365_days(client, project):
    """TEST-TT-017-02 verifies REQ-TT-017-02: 180 and 365 accepted, others refused."""
    for period in (7, 30, 90, 180, 365):
        assert (await kpis(client, project, period=period))["period"] == period
    data = await kpis(client, project, period=365)
    assert data["throughput"]["weeks"][0]["week"] == "2025-11-03"  # the Monday of 2025-11-05
    for period in (60, 14, 366):
        assert (await client.get(url(project, period=period))).status_code == 422
