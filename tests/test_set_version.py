import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import set_version  # noqa: E402

PYPROJECT = '[project]\nname = "x"\nversion = "0.1.0"\nrequires-python = ">=3.12"\n\n[tool.ruff]\nline-length = 100\n'


class SetPyproject(unittest.TestCase):
    def test_replaces_only_the_project_version(self):
        out = set_version.set_pyproject(PYPROJECT, "1.2.3")
        self.assertIn('version = "1.2.3"', out)
        self.assertIn('name = "x"', out)
        self.assertIn("line-length = 100", out)
        self.assertEqual(out.count("version"), 1)

    def test_missing_version_is_an_error(self):
        with self.assertRaises(ValueError):
            set_version.set_pyproject('[project]\nname = "x"\n', "1.0.0")


class SetPackageJson(unittest.TestCase):
    def test_package_json(self):
        out = set_version.set_package_json('{"name": "web", "version": "0.1.0", "private": true}', "0.0.1")
        self.assertEqual(json.loads(out), {"name": "web", "version": "0.0.1", "private": True})
        self.assertTrue(out.endswith("}\n"))

    def test_lockfile_root_package_follows(self):
        lock = {"name": "web", "version": "0.1.0", "packages": {"": {"name": "web", "version": "0.1.0"}, "node_modules/a": {"version": "9.9.9"}}}
        out = json.loads(set_version.set_package_json(json.dumps(lock), "2.0.0"))
        self.assertEqual(out["version"], "2.0.0")
        self.assertEqual(out["packages"][""]["version"], "2.0.0")
        self.assertEqual(out["packages"]["node_modules/a"]["version"], "9.9.9")  # dependencies untouched


class Main(unittest.TestCase):
    def run_main(self, *argv):
        old = sys.argv
        sys.argv = ["set_version.py", *argv]
        try:
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                return set_version.main()
        finally:
            sys.argv = old

    def test_updates_all_files_and_is_idempotent(self):
        """TEST-TT-079-03 verifies REQ-TT-079-03: maintainers can update versions locally.

        TEST-TT-080-05 verifies REQ-TT-080-04.
        """
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "backend").mkdir()
            (root / "frontend").mkdir()
            (root / "backend/pyproject.toml").write_text(PYPROJECT)
            (root / "frontend/package.json").write_text('{\n  "version": "0.1.0"\n}\n')
            (root / "frontend/package-lock.json").write_text(
                '{\n  "version": "0.1.0",\n  "packages": {\n    "": {\n      "version": "0.1.0"\n    }\n  }\n}\n'
            )
            self.assertEqual(self.run_main("1.0.0", "--root", tmp), 0)
            self.assertIn('version = "1.0.0"', (root / "backend/pyproject.toml").read_text())
            self.assertEqual(json.loads((root / "frontend/package.json").read_text())["version"], "1.0.0")
            lock = json.loads((root / "frontend/package-lock.json").read_text())
            self.assertEqual((lock["version"], lock["packages"][""]["version"]), ("1.0.0", "1.0.0"))
            before = (root / "frontend/package-lock.json").read_text()
            self.assertEqual(self.run_main("1.0.0", "--root", tmp), 0)
            self.assertEqual((root / "frontend/package-lock.json").read_text(), before)

    def test_rejects_bad_versions_and_empty_roots(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(self.run_main("v1.0", "--root", tmp), 2)
            self.assertEqual(self.run_main("1.0.0", "--root", tmp), 1)


if __name__ == "__main__":
    unittest.main()
