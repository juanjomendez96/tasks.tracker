"""LAN access is opt-in: api and db are always loopback-only, the UI follows BIND_ADDRESS.

Host ports follow WEB_PORT, API_PORT, DB_PORT and WEB_PROD_PORT (TT-034); container ports never move.
"""

import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOOPBACK = "127.0.0.1"
PORT_VARS = ("WEB_PORT", "API_PORT", "DB_PORT", "WEB_PROD_PORT")


def mappings(bind_address, *files, **ports):
    """Return {service: [(host_ip, host_port, container_port), ...]} from `docker compose config`."""
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", "")}
    if bind_address is not None:
        env["BIND_ADDRESS"] = bind_address
    env.update(ports)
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
    return {
        n: [(p.get("host_ip", "0.0.0.0"), str(p.get("published")), int(p["target"])) for p in s.get("ports", [])]
        for n, s in services.items()
    }


def published(bind_address, *files):
    """Return {service: [host_ip, ...]} for the given files."""
    return {n: [m[0] for m in ms] for n, ms in mappings(bind_address, *files).items()}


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


@unittest.skipUnless(shutil.which("docker"), "docker is not installed")
class Ports(unittest.TestCase):
    def test_default_ports_are_todays(self):
        """TEST-TT-034-01 verifies REQ-TT-034-01: nothing set, the stack keeps 5432, 8000, 5173, 8080."""
        dev = mappings(None, "docker-compose.yml")
        self.assertEqual(dev["db"], [(LOOPBACK, "5432", 5432)])
        self.assertEqual(dev["api"], [(LOOPBACK, "8000", 8000)])
        self.assertEqual(dev["web"], [(LOOPBACK, "5173", 5173)])
        prod = mappings(None, "docker-compose.yml", "docker-compose.prod.yml")
        self.assertEqual(prod["web"], [(LOOPBACK, "8080", 80)])

    def test_ports_follow_the_variables_and_keep_the_bind_address(self):
        """TEST-TT-034-02 verifies REQ-TT-034-02: host ports move, container ports and bind addresses do not."""
        ports = {"WEB_PORT": "6173", "API_PORT": "9000", "DB_PORT": "6432", "WEB_PROD_PORT": "9080"}
        dev = mappings("0.0.0.0", "docker-compose.yml", **ports)
        self.assertEqual(dev["db"], [(LOOPBACK, "6432", 5432)])
        self.assertEqual(dev["api"], [(LOOPBACK, "9000", 8000)])
        self.assertEqual(dev["web"], [("0.0.0.0", "6173", 5173)])
        prod = mappings("0.0.0.0", "docker-compose.yml", "docker-compose.prod.yml", **ports)
        self.assertEqual(prod["web"], [("0.0.0.0", "9080", 80)])
        self.assertEqual(prod["api"], [(LOOPBACK, "9000", 8000)])

    def test_every_published_port_uses_its_variable(self):
        """TEST-TT-034-02 verifies REQ-TT-034-02: no literal host port is left in the compose files."""
        for name in ("docker-compose.yml", "docker-compose.prod.yml"):
            text = (ROOT / name).read_text()
            for line in re.findall(r'^\s*-\s*"([^"]*:\d+)"\s*$', text, flags=re.M):
                with self.subTest(file=name, mapping=line):
                    self.assertRegex(line, r"\$\{(" + "|".join(PORT_VARS) + r"):-\d+\}:\d+$")


class DevServerHosts(unittest.TestCase):
    def test_dev_ui_answers_to_local_and_tailscale_names(self):
        """TT-069: Vite refuses unknown Host headers; .local and the Mac's Tailscale name are allowed."""
        config = (ROOT / "frontend" / "vite.config.ts").read_text()
        hosts = re.search(r"allowedHosts:\s*\[([^\]]*)\]", config).group(1)
        self.assertIn('".local"', hosts)
        self.assertIn('"juanjos-macbook-pro.tailbf18c1.ts.net"', hosts)


if __name__ == "__main__":
    unittest.main()
