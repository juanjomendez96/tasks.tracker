"""TEST-TT-034-05 verifies REQ-TT-034-05: Claude reaches the MCP endpoint at TRACKER_API_URL."""

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class McpJson(unittest.TestCase):
    def test_url_follows_tracker_api_url(self):
        server = json.loads((ROOT / ".mcp.json").read_text())["mcpServers"]["tasks-tracker"]
        self.assertEqual(server["url"], "${TRACKER_API_URL:-http://localhost:8000}/mcp")
        self.assertEqual(server["headers"], {"Authorization": "Bearer ${TRACKER_API_TOKEN}"})


if __name__ == "__main__":
    unittest.main()
