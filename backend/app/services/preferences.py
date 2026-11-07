"""A person's own display preferences (TT-040): colour theme and light/dark mode.

Kept on the account so they follow the person across devices. Only the caller's own account is
read or changed. Not a security event and not project activity, so nothing is recorded.
"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.services.errors import Invalid
from app.services.principal import Principal

# The presets of frontend/src/theme.css and lib/theme.ts (tests/test_theme_contrast.py checks it).
THEMES = ("studio", "night", "drafting", "contrast", "warm", "forest", "ocean", "mono")
MODES = ("light", "dark", "system")
DEFAULTS = {"theme": "studio", "mode": "system"}
ALLOWED = {"theme": THEMES, "mode": MODES}


def _shown(stored: dict) -> dict:
    """Only the display preferences: other keys (Home's `last_seen`, TT-064) are not shown here."""
    return {key: stored.get(key, default) for key, default in DEFAULTS.items()}


async def get_preferences(db: AsyncSession, principal: Principal) -> dict:
    user = await db.get(User, principal.user_id)
    return _shown(user.preferences)


async def update_preferences(db: AsyncSession, principal: Principal, changes: dict) -> dict:
    """Merge `changes` into the saved preferences; an unknown key or value is refused."""
    for key, value in changes.items():
        if value not in ALLOWED.get(key, ()):
            raise Invalid(f"Unknown {key}: {value!r}.")
    user = await db.get(User, principal.user_id)
    user.preferences = {**user.preferences, **changes}
    await db.commit()
    return _shown(user.preferences)
