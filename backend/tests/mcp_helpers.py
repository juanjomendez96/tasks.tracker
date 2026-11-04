"""Helpers to call MCP tools in-process (the functions the HTTP transport dispatches to)."""

import contextlib
import json

from app.mcp_server import current_principal, mcp
from app.services.principal import Principal

_who: list[Principal] = []  # set by the `claude_acts_as_the_admin` fixture (conftest)


async def call(tool_name: str, /, **args):
    # positional-only so tools may take an argument called `name`
    token = current_principal.set(current_principal.get() or _who[0])
    try:
        return await mcp.call_tool(tool_name, args)
    finally:
        current_principal.reset(token)


def payload(result):
    """Extract the JSON payload from a tool result (structured or text content)."""
    structured = getattr(result, "structured_content", None)
    if structured:
        return structured.get("result", structured)
    return json.loads(result.content[0].text)


@contextlib.contextmanager
def acting_as(user):
    """Run the tools called inside the block as `user` (a personal token, channel claude)."""
    token = current_principal.set(Principal(user.id, user.username, user.app_role, "claude"))
    try:
        yield
    finally:
        current_principal.reset(token)
