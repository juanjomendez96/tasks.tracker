"""TT-071: image files live on the `images` volume in every stack, and nginx lets uploads through."""

import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STACKS = {"dev": ("docker-compose.yml",), "prod": ("docker-compose.yml", "docker-compose.prod.yml")}


def api_volumes(*files):
    """The api service's volume mounts from `docker compose config`, and the declared volumes."""
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", "")}
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copy(ROOT / ".env.example", Path(tmp) / ".env")
        args = ["docker", "compose", "-p", "images-test"]
        for name in files:
            shutil.copy(ROOT / name, Path(tmp) / name)
            args += ["-f", name]
        out = subprocess.run(
            args + ["config", "--format", "json"],
            cwd=tmp, env=env, capture_output=True, text=True, check=True,
        ).stdout
    config = json.loads(out)
    mounts = [
        (v.get("type"), v.get("source"), v.get("target"))
        for v in config["services"]["api"].get("volumes", [])
    ]
    return mounts, set(config.get("volumes", {}))


class ImagesDeploy(unittest.TestCase):
    @unittest.skipUnless(shutil.which("docker"), "docker is not installed")
    def test_api_keeps_images_on_the_named_volume(self):
        """TEST-TT-071-15 verifies REQ-TT-071-15: dev and prod mount `images` at /data/images."""
        for name, files in STACKS.items():
            with self.subTest(stack=name):
                mounts, declared = api_volumes(*files)
                self.assertIn(("volume", "images", "/data/images"), mounts)
                self.assertIn("images", declared)

    def test_nginx_passes_uploads_up_to_the_limit(self):
        """TEST-TT-071-15 verifies REQ-TT-071-15: the prod web server accepts over 10 MB on the two
        upload routes only, answers its own 413 in JSON, and keeps the default elsewhere."""
        conf = (ROOT / "frontend" / "nginx.conf").read_text()
        blocks = dict(re.findall(r"location\s+([^{]+?)\s*\{(.*?)\n  \}", conf, re.S))
        uploads = blocks.get(r"~ ^/api/(tasks|ideas)/[0-9]+/images$")
        self.assertIsNotNone(uploads, "no location for the upload routes")
        found = re.search(r"client_max_body_size\s+(\d+)m;", uploads)
        self.assertIsNotNone(found, "client_max_body_size is not set for uploads")
        self.assertGreater(int(found.group(1)), 10)
        self.assertIn("error_page 413", uploads)
        self.assertEqual(conf.count("client_max_body_size"), 1, "only the upload routes go higher")
        too_large = blocks.get("@too_large", "")
        self.assertIn("application/json", too_large)
        self.assertIn("return 413", too_large)


if __name__ == "__main__":
    unittest.main()
