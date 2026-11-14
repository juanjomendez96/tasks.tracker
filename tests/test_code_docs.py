"""code-docs/ is an Obsidian vault that matches the code (TT-074). Standard library only; Python 3.9.

TEST-TT-074-01 verifies REQ-TT-074-01: every doc has the required frontmatter (Frontmatter).
TEST-TT-074-02 verifies REQ-TT-074-02: related targets exist and wikilinks stay there (Frontmatter).
TEST-TT-074-03 verifies REQ-TT-074-03: a module page per service and feature folder (Pages).
TEST-TT-074-05 verifies REQ-TT-074-05: no link to a missing file (Links).
TEST-TT-074-06 verifies REQ-TT-074-06: the old paths are gone (Links).
TEST-TT-074-08 verifies REQ-TT-074-08: the trace check reads code-docs/ (Landing).
TEST-TT-074-09 verifies REQ-TT-074-09: the README is a landing page (Landing).
TEST-TT-074-10 verifies REQ-TT-074-10: the MIT license (Landing).
TEST-TT-074-11 verifies REQ-TT-074-11: screenshots exist and fit the budget (Landing).
TEST-TT-074-12 verifies REQ-TT-074-12: one guide per feature area (Pages).
TEST-TT-074-13 verifies REQ-TT-074-13: Graphviz diagrams parse (Pages).
TEST-TT-074-14 verifies REQ-TT-074-14: the index links every doc, .obsidian is ignored (Pages).
TEST-TT-074-07 verifies REQ-TT-074-07 in tests/test_changes.py and tests/test_pre_push.py.
TEST-TT-074-04 verifies REQ-TT-074-04 in backend/tests/test_rest_docs.py.
"""

import json
import re
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "code-docs"
SERVICES = ROOT / "backend" / "app" / "services"
FEATURES = ROOT / "frontend" / "src" / "features"

COMMON = ("title", "summary", "type", "tags", "aliases", "related", "updated")
TYPES = {"feature", "module", "api", "adr", "spec", "guide", "index"}
GUIDES = [
    "projects-and-boards", "column-rules", "tasks", "subtasks-and-links", "comments-and-mentions",
    "images-and-drafts", "assignee-and-personal-projects", "views-and-filters", "ideas", "home", "search",
    "roadmap", "analytics", "canvas", "claude-sessions", "users-and-roles", "customisation", "phones",
    "connect-claude-code", "running-the-stack", "landing-page",
]
FENCE = re.compile(r"^(```|~~~)")


def markdown_files():
    return sorted(p for p in DOCS.rglob("*.md") if ".obsidian" not in p.parts)


def split(text):
    """(frontmatter dict or None, body). The block is `key: value` lines; a value is JSON or plain text."""
    if not text.startswith("---\n"):
        return None, text
    head, sep, body = text[4:].partition("\n---\n")
    if not sep:
        return None, text
    data = {}
    for line in head.splitlines():
        key, colon, value = line.partition(":")
        if not colon or not key.strip() or line.startswith(" "):
            return None, text
        value = value.strip()
        if value[:1] in '["{':
            try:
                value = json.loads(value)
            except ValueError:
                return None, text
        data[key.strip()] = value
    return data, body


def outside_fences(text):
    inside = False
    for line in text.splitlines():
        if FENCE.match(line.lstrip()):
            inside = not inside
            continue
        if not inside:
            yield line


def links(path):
    """Relative link targets (no URL, no anchor-only) of a Markdown file, outside code."""
    found = []
    for line in outside_fences(path.read_text()):
        line = re.sub(r"`[^`]*`", "", line)
        for target in re.findall(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)", line):
            if re.match(r"^[a-z][a-z0-9+.-]*:", target) or target.startswith("#"):
                continue
            found.append(target.split("#")[0])
    for line in outside_fences(path.read_text()):
        found += re.findall(r"""<(?:img|source)[^>]*?(?:src|srcset)="([^"]+)"[^>]*>""", line)
    return [t for t in found if t and not t.startswith("http")]


class Frontmatter(unittest.TestCase):
    def test_every_doc_has_the_required_keys_REQ_01(self):
        files = markdown_files()
        self.assertGreater(len(files), 100)
        problems = []
        for path in files:
            data, _ = split(path.read_text())
            name = str(path.relative_to(ROOT))
            if data is None:
                problems.append(f"{name}: no frontmatter")
                continue
            kind = data.get("type")
            need = list(COMMON)
            if kind in ("feature", "module"):
                need.append("source")
            if kind in ("adr", "spec"):
                need.append("status")
            problems += [f"{name}: missing {k}" for k in need if k not in data or data[k] in ("", None)]
            if kind not in TYPES:
                problems.append(f"{name}: type {kind!r}")
            for k in ("tags", "aliases", "related"):
                if k in data and not isinstance(data[k], list):
                    problems.append(f"{name}: {k} is not a list")
        self.assertEqual(problems[:20], [])

    def test_the_type_follows_the_folder_REQ_01(self):
        expected = {"features": "feature", "modules": "module", "api": "api", "adr": "adr", "specs": "spec"}
        for path in markdown_files():
            rel = path.relative_to(DOCS)
            want = expected.get(rel.parts[0])
            if want and len(rel.parts) > 1 and path.name != "README.md":
                data, _ = split(path.read_text())
                self.assertEqual((data or {}).get("type"), want, str(rel))

    def test_nothing_outside_the_vault_has_it_REQ_01(self):
        for name in ("README.md", "CLAUDE.md", "AGENTS.md", "CHANGELOG.md"):
            self.assertFalse((ROOT / name).read_text().startswith("---"), name)
        for path in (ROOT / ".agents" / "skills").rglob("*.md"):
            if path.name != "SKILL.md":  # a skill's own frontmatter is the skill format
                self.assertFalse(path.read_text().startswith("---\ntype:"), str(path))

    def test_related_targets_exist_and_wikilinks_stay_there_REQ_02(self):
        stems = {}
        for path in markdown_files():
            stems.setdefault(path.stem, []).append(path)
        problems = []
        for path in markdown_files():
            data, body = split(path.read_text())
            name = str(path.relative_to(ROOT))
            for target in (data or {}).get("related", []):
                m = re.fullmatch(r"\[\[([^\]|#]+)\]\]", target)
                if not m:
                    problems.append(f"{name}: {target!r} is not a wikilink")
                elif not (DOCS / f"{m.group(1)}.md").exists() and len(stems.get(m.group(1), [])) != 1:
                    # a path from the vault root (`features/tasks`), or a stem that names one file
                    problems.append(f"{name}: [[{m.group(1)}]] matches {len(stems.get(m.group(1), []))} files")
            frozen = path.relative_to(DOCS).parts[0] in ("specs", "adr")  # bodies stay as written
            if not frozen and any("[[" in re.sub(r"`[^`]*`", "", line) for line in outside_fences(body)):
                problems.append(f"{name}: wikilink in the body")
        self.assertEqual(problems[:20], [])


class Pages(unittest.TestCase):
    def test_a_module_page_per_service_and_feature_REQ_03(self):
        services = {p.stem for p in SERVICES.glob("*.py") if p.stem != "__init__"}
        features = {p.name for p in FEATURES.iterdir() if p.is_dir()}
        pages = {p.stem for p in (DOCS / "modules").glob("*.md")}
        want = {f"svc-{s}" for s in services} | {f"ui-{f}" for f in features}
        self.assertGreater(len(services), 40)
        self.assertEqual(sorted(want - pages), [], "missing module pages")
        self.assertEqual(sorted(pages - want - {"README"}), [], "pages for nothing")

    def test_module_pages_name_their_source_REQ_03(self):
        for path in (DOCS / "modules").glob("*.md"):
            data, _ = split(path.read_text())
            for src in (data or {}).get("source", []):
                self.assertTrue((ROOT / src).exists(), f"{path.name}: source {src} does not exist")

    def test_feature_guides_REQ_12(self):
        found = sorted(p.stem for p in (DOCS / "features").glob("*.md") if p.stem != "README")
        self.assertEqual(found, sorted(GUIDES))
        for name in GUIDES:
            text = (DOCS / "features" / f"{name}.md").read_text()
            for heading in ("## What it does", "## How it works", "## Source and tests"):
                self.assertIn(heading, text, f"{name}: {heading}")
            data, _ = split(text)
            for src in (data or {}).get("source", []):
                self.assertTrue((ROOT / src).exists(), f"{name}: source {src} does not exist")

    def test_diagrams_REQ_13(self):
        self.assertTrue((DOCS / "diagram-style.md").exists())
        for name in ("architecture.md", "data-model.md"):
            self.assertIn("```dot", (DOCS / name).read_text(), name)
        flow = DOCS / "modules" / "svc-events.md"
        self.assertIn("```dot", flow.read_text())
        dot = shutil.which("dot")
        if dot:
            for path in (DOCS / "architecture.md", DOCS / "data-model.md", flow):
                for block in re.findall(r"```dot\n(.*?)```", path.read_text(), re.S):
                    done = subprocess.run([dot, "-Tsvg"], input=block, capture_output=True, text=True)
                    self.assertEqual(done.returncode, 0, f"{path.name}: {done.stderr[:200]}")

    def test_index_links_every_doc_and_obsidian_is_ignored_REQ_14(self):
        index = DOCS / "README.md"
        data, _ = split(index.read_text())
        self.assertEqual((data or {}).get("type"), "index")
        linked = {(index.parent / t).resolve() for t in links(index)}
        for path in markdown_files():
            if path == index or "specs" in path.relative_to(DOCS).parts[:1] and path.parent != DOCS / "specs":
                continue  # one link per spec folder is enough: specs/README.md lists them
            self.assertIn(path.resolve(), linked, f"index does not link {path.relative_to(DOCS)}")
        self.assertIn("code-docs/.obsidian/", (ROOT / ".gitignore").read_text())


class Links(unittest.TestCase):
    def test_no_link_to_a_missing_file_REQ_05(self):
        broken = []
        for path in [ROOT / "README.md"] + markdown_files():
            for target in links(path):
                if not (path.parent / target).resolve().exists():
                    broken.append(f"{path.relative_to(ROOT)} -> {target}")
        self.assertEqual(broken[:20], [])

    def test_no_reference_to_the_old_paths_REQ_06(self):
        files = subprocess.run(
            ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True
        ).stdout.splitlines()
        old = re.compile(r"(?<![\w./\[(`-])(docs/(?:adr|samd|images|architecture|data-model|mcp-tools|diagram)|specs/(?:TT-|README))")
        skip = ("CHANGELOG.md", "code-docs/specs/", "code-docs/adr/", ".agents/", "tests/test_code_docs.py",
                "tests/test_no_shared_token.py", "frontend/package-lock.json", "e2e/package-lock.json")
        bad = []
        for name in files:
            if name.startswith(skip) or not (ROOT / name).is_file():
                continue
            if Path(name).suffix in (".png", ".ico", ".svg", ".lock"):
                continue
            for n, line in enumerate((ROOT / name).read_text(errors="ignore").splitlines(), 1):
                if old.search(line):
                    bad.append(f"{name}:{n}")
        self.assertEqual(bad[:20], [])
        self.assertFalse((ROOT / "docs").exists())
        self.assertFalse((ROOT / "specs").exists())


class Landing(unittest.TestCase):
    def test_readme_is_a_landing_page_REQ_09(self):
        text = (ROOT / "README.md").read_text()
        self.assertLessEqual(len(text.splitlines()), 200)
        self.assertFalse(text.startswith("---"))
        self.assertIn("favicon.svg", text)
        for heading in ("Quick start", "Connect Claude Code", "Tech stack", "Contributing", "License"):
            self.assertRegex(text, rf"(?m)^## {heading}", heading)
        for host in re.findall(r"!\[[^\]]*\]\((https?://[^/)]+)", text):
            self.assertEqual(host, "https://img.shields.io", "only static shields.io badges")
        self.assertNotIn("<script", text)
        self.assertGreaterEqual(text.count("code-docs/"), 5)

    def test_the_trace_check_reads_code_docs_REQ_08(self):
        script = ROOT / ".agents/skills/sdd/scripts/trace_check.py"
        done = subprocess.run(
            [sys.executable, str(script), "--root", str(ROOT), "--docs-dir", "code-docs", "--key", "TT-075"],
            capture_output=True, text=True,
        )
        self.assertEqual(done.returncode, 0, done.stdout)
        self.assertIn("2 requirement(s) checked for TT-075", done.stdout)

    def test_license_REQ_10(self):
        text = (ROOT / "LICENSE").read_text()
        self.assertIn("MIT License", text)
        self.assertIn("Copyright (c) 2026 Juanjo Méndez", text)
        self.assertNotRegex(text, r"@[\w-]+\.")
        self.assertIn("LICENSE", (ROOT / "README.md").read_text())

    def test_screenshots_fit_the_budget_and_exist_REQ_11(self):
        pngs = list((DOCS / "assets").glob("*.png"))
        self.assertGreaterEqual(len(pngs), 10)
        self.assertTrue(all(p.stat().st_size <= 300 * 1024 for p in pngs), "a PNG is over 300 KB")
        self.assertLessEqual(sum(p.stat().st_size for p in pngs), 5 * 1024 * 1024)
        self.assertIn("screenshots:", (ROOT / "Makefile").read_text())
        self.assertTrue((ROOT / "e2e" / "screenshots" / "readme.spec.ts").exists())


if __name__ == "__main__":
    unittest.main()
