"""TEST-TT-030-59 verifies REQ-TT-030-59: code-docs/mcp-tools.md describes every MCP tool."""

import ast
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SERVER = ROOT / "backend" / "app" / "mcp_server.py"
DOC = ROOT / "code-docs" / "mcp-tools.md"


def tool_names() -> list[str]:
    """The functions decorated with @tool in mcp_server.py (read, not imported: stdlib only)."""
    tree = ast.parse(SERVER.read_text())
    return [
        node.name
        for node in tree.body
        if isinstance(node, ast.AsyncFunctionDef)
        and any(isinstance(d, ast.Name) and d.id == "tool" for d in node.decorator_list)
    ]


class McpToolsDoc(unittest.TestCase):
    def test_every_tool_has_a_row_and_a_role(self):
        names = tool_names()
        self.assertGreater(len(names), 80)
        doc = DOC.read_text()
        rows = {line.split("|")[1].strip().strip("`") for line in doc.splitlines() if line.startswith("| `")}
        roles = doc.split("## Connection and roles", 1)[1].split("\n## ", 1)[0]
        for name in names:
            self.assertIn(name, rows, f"{name} has no row in code-docs/mcp-tools.md")
            self.assertIn(f"`{name}`", roles, f"{name} is missing from the roles table")


if __name__ == "__main__":
    unittest.main()
