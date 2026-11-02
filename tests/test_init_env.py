import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import init_env  # noqa: E402


class InitEnvTests(unittest.TestCase):
    def test_creates_env_with_fresh_secrets_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env.example").write_text(
                "TRACKER_SECRET_KEY=change-me\nTRACKER_ADMIN_USERNAME=admin\nTRACKER_ADMIN_PASSWORD=\n"
            )
            init_env.main(root)
            first = (root / ".env").read_text()
            self.assertNotIn("change-me", first)
            self.assertRegex(first, r"TRACKER_ADMIN_PASSWORD=\S{12,}")
            init_env.main(root)  # an existing .env is never touched
            self.assertEqual(first, (root / ".env").read_text())


if __name__ == "__main__":
    unittest.main()
