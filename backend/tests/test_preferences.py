"""TT-040: a person's theme and mode are saved on their account."""

from httpx import ASGITransport, AsyncClient

from app.main import app

URL = "/api/me/preferences"


async def test_a_new_account_reads_the_defaults(client):
    """TEST-TT-040-05 verifies REQ-TT-040-05: nothing saved gives studio and system."""
    r = await client.get(URL)
    assert r.status_code == 200
    assert r.json() == {"theme": "studio", "mode": "system"}


async def test_a_change_is_saved_on_the_own_account_and_merges(client, make_user, as_user):
    """TEST-TT-040-05 verifies REQ-TT-040-05: each change keeps the other key; others unaffected."""
    r = await client.patch(URL, json={"theme": "forest"})
    assert r.status_code == 200 and r.json() == {"theme": "forest", "mode": "system"}
    r = await client.patch(URL, json={"mode": "dark"})
    assert r.json() == {"theme": "forest", "mode": "dark"}
    assert (await client.get(URL)).json() == {"theme": "forest", "mode": "dark"}

    other = await as_user(await make_user("bob.example"))
    assert (await other.get(URL)).json() == {"theme": "studio", "mode": "system"}


async def test_every_known_theme_and_mode_is_accepted(client):
    """TEST-TT-040-05 verifies REQ-TT-040-05."""
    for theme in ("studio", "night", "drafting", "contrast", "warm", "forest", "ocean", "mono"):
        assert (await client.patch(URL, json={"theme": theme})).json()["theme"] == theme
    for mode in ("light", "dark", "system"):
        assert (await client.patch(URL, json={"mode": mode})).json()["mode"] == mode


async def test_unknown_values_and_keys_are_refused_and_nothing_changes(client):
    """TEST-TT-040-06 verifies REQ-TT-040-06."""
    await client.patch(URL, json={"theme": "ocean", "mode": "light"})
    for bad in ({"theme": "neon"}, {"mode": "dim"}, {"font": "x"}, {"theme": None}):
        r = await client.patch(URL, json=bad)
        assert r.status_code == 422, bad
    assert (await client.get(URL)).json() == {"theme": "ocean", "mode": "light"}


async def test_preferences_need_a_sign_in():
    """TEST-TT-040-07 verifies REQ-TT-040-07."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        assert (await c.get(URL)).status_code == 401
        assert (await c.patch(URL, json={"theme": "forest"})).status_code == 401
