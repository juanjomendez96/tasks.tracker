import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import init_env  # noqa: E402


class InitEnvTests(unittest.TestCase):
    def test_creates_env_with_fresh_secrets_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env.example").write_text(
                "TRACKER_SECRET_KEY=change-me\nTRACKER_ADMIN_USERNAME=admin\nTRACKER_ADMIN_PASSWORD=\n"
            )
            init_env.main(root, quiet=True, environ={})
            first = (root / ".env").read_text()
            self.assertNotIn("change-me", first)
            self.assertRegex(first, r"TRACKER_ADMIN_PASSWORD=\S{12,}")
            init_env.main(root, quiet=True, environ={"WEB_PORT": "6173"})  # an existing .env is never touched
            self.assertEqual(first, (root / ".env").read_text())


class PortsTests(unittest.TestCase):
    """TEST-TT-034-03 verifies REQ-TT-034-03: a new .env keeps the chosen ports and follows WEB_PORT."""

    def make(self, environ):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env.example").write_text((ROOT / ".env.example").read_text())
            init_env.main(root, quiet=True, environ=environ)
            return (root / ".env").read_text()

    def test_example_lists_the_ports_with_todays_values(self):
        example = (ROOT / ".env.example").read_text()
        for line in ("WEB_PORT=5173", "WEB_PROD_PORT=8080", "API_PORT=8000", "DB_PORT=5432"):
            self.assertRegex(example, rf"(?m)^{line}$")

    def test_nothing_set_keeps_todays_values(self):
        text = self.make({})
        self.assertIn('CORS_ORIGINS=["http://localhost:5173"]', text)
        self.assertIn("TRACKER_PUBLIC_URL=http://localhost:5173", text)
        self.assertIn("API_PORT=8000", text)
        self.assertNotRegex(text, r"(?m)^COMPOSE_PROJECT_NAME=")

    def test_ports_and_project_name_from_the_environment(self):
        text = self.make(
            {"WEB_PORT": "6173", "API_PORT": "9000", "DB_PORT": "6432", "WEB_PROD_PORT": "9080",
             "COMPOSE_PROJECT_NAME": "tt-x"}
        )
        for line in ("WEB_PORT=6173", "API_PORT=9000", "DB_PORT=6432", "WEB_PROD_PORT=9080",
                     "COMPOSE_PROJECT_NAME=tt-x", 'CORS_ORIGINS=["http://localhost:6173"]',
                     "TRACKER_PUBLIC_URL=http://localhost:6173"):
            self.assertRegex(text, rf"(?m)^{re.escape(line)}$")

    def test_a_port_must_be_a_number(self):
        with self.assertRaises(SystemExit):
            self.make({"API_PORT": "90 00"})


if __name__ == "__main__":
    unittest.main()
