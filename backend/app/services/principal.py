from dataclasses import dataclass


@dataclass(frozen=True)
class Principal:
    """Who is acting on a request: resolved once at the edge, passed to every service."""

    user_id: int
    username: str
    app_role: str
    channel: str  # "ui" (session cookie), "api" (personal token) or "claude" (MCP)
    session_id: int | None = None

    @property
    def actor(self) -> str:
        """The `actor` stored in the activity log: Claude, or a person."""
        return "claude" if self.channel == "claude" else "user"
