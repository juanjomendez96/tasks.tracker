"""TT-070: the MCP tools for idea fields."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import pytest
from mcp.server.mcpserver.exceptions import ToolError

from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import team  # noqa: F401  (fixture)


async def test_claude_defines_and_fills_idea_fields(team):
    """TEST-TT-070-07 verifies REQ-TT-070-07: define_field/update_field take applies_to,
    add_idea/update_idea take fields, and the reads return them."""
    slug = team["project"]["slug"]
    with acting_as(team["pa_user"]):
        made = payload(
            await call(
                "define_field", project=slug, label="Customer", type="text", applies_to="ideas"
            )
        )
        assert made["applies_to"] == "ideas"
        shared = payload(
            await call("define_field", project=slug, label="Source", type="text", applies_to="both")
        )
        default = payload(await call("define_field", project=slug, label="Skill", type="text"))
        assert default["applies_to"] == "tasks"

        listed = payload(await call("list_fields", project=slug))
        assert {f["key"]: f["applies_to"] for f in listed} == {
            "customer": "ideas",
            "source": "both",
            "skill": "tasks",
        }

        idea = payload(
            await call(
                "add_idea", project=slug, title="i", fields={"customer": "acme", "source": "web"}
            )
        )
        assert idea["fields"] == {"customer": "acme", "source": "web"}
        updated = payload(
            await call("update_idea", idea_id=idea["id"], fields={"customer": None, "source": "x"})
        )
        assert updated["fields"] == {"source": "x"}
        assert payload(await call("get_idea", idea_id=idea["id"]))["fields"] == {"source": "x"}
        assert payload(await call("list_ideas", project=slug))[0]["fields"] == {"source": "x"}

        with pytest.raises(ToolError, match="unknown field"):
            await call("update_idea", idea_id=idea["id"], fields={"skill": "x"})

        narrowed = payload(
            await call("update_field", project=slug, field=shared["key"], applies_to="tasks")
        )
        assert narrowed["applies_to"] == "tasks"
        assert payload(await call("get_idea", idea_id=idea["id"]))["fields"] == {}

    with acting_as(team["editor_user"]), pytest.raises(ToolError):
        await call("define_field", project=slug, label="No", type="text", applies_to="ideas")
