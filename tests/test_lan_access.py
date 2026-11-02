"""LAN access is opt-in: api and db are always loopback-only, the UI follows BIND_ADDRESS."""

import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOOPBACK = "127.0.0.1"


def published(bind_address, *files):
    """Return {service: [host_ip, ...]} from `docker compose config` for the given files."""
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", ""), "TRACKER_TOKEN": "x"}
    if bind_address is not None:
        env["BIND_ADDRESS"] = bind_address
    with tempfile.TemporaryDirectory() as tmp:
        # Compose needs the `.env` that env_file points to; CI has none, so use the example.
        shutil.copy(ROOT / ".env.example", Path(tmp) / ".env")
        args = ["docker", "compose", "-p", "lan-test"]
        for name in files:
            shutil.copy(ROOT / name, Path(tmp) / name)
            args += ["-f", name]
        out = subprocess.run(
            args + ["config", "--format", "json"],
            cwd=tmp, env=env, capture_output=True, text=True, check=True,
        ).stdout
    services = json.loads(out)["services"]
    return {n: [p.get("host_ip", "0.0.0.0") for p in s.get("ports", [])] for n, s in services.items()}


@unittest.skipUnless(shutil.which("docker"), "docker is not installed")
class LanAccess(unittest.TestCase):
    STACKS = {"dev": ("docker-compose.yml",), "prod": ("docker-compose.yml", "docker-compose.prod.yml")}

    def test_everything_is_loopback_by_default(self):
        for name, files in self.STACKS.items():
            with self.subTest(stack=name):
                ips = published(None, *files)
                self.assertEqual(set(ips), {"db", "api", "web"})
                for service, host_ips in ips.items():
                    self.assertTrue(host_ips, service)
                    self.assertEqual(set(host_ips), {LOOPBACK}, service)

    def test_bind_address_opens_only_the_ui(self):
        for name, files in self.STACKS.items():
            with self.subTest(stack=name):
                ips = published("0.0.0.0", *files)
                self.assertEqual(set(ips["web"]), {"0.0.0.0"})
                self.assertEqual(set(ips["api"]), {LOOPBACK})
                self.assertEqual(set(ips["db"]), {LOOPBACK})


if __name__ == "__main__":
    unittest.main()
