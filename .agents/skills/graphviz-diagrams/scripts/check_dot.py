#!/usr/bin/env python3
"""Check the inline Graphviz diagrams in markdown files.

For every ```dot block in the given files:
  - error if Graphviz cannot parse it (needs `dot` on PATH; skipped with a warning otherwise),
  - error if it does not set fontname in its graph and node defaults (it was not built from the style header),
  - warning if it uses a colour that is not in the style file (only with --style).
Also errors on image references (![..](..) or .svg/.png/.dot links), because diagrams stay inline.

Usage: check_dot.py [--style docs/diagram-style.md] FILE.md [FILE.md ...]
Exits 1 if any error was found. Standard library only.
"""
import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

FENCE = re.compile(r"^```dot\s*$")
HEX = re.compile(r"#[0-9A-Fa-f]{6}\b")
IMAGE_REF = re.compile(r"!\[[^\]]*\]\([^)]*\)|\]\([^)]*\.(?:svg|png|dot)\)")


def extract_blocks(text):
    """Return (start_line, source) for each ```dot block; start_line is 1-based and points at the fence."""
    blocks, lines, i = [], text.splitlines(), 0
    while i < len(lines):
        if FENCE.match(lines[i].strip()):
            start, body = i + 1, []
            i += 1
            while i < len(lines) and lines[i].strip() != "```":
                body.append(lines[i])
                i += 1
            blocks.append((start, "\n".join(body) + "\n"))
        i += 1
    return blocks


def has_default_font(source, kind):
    """True if a `graph [...]` / `node [...]` default statement sets fontname."""
    return any("fontname" in m.group(1) for m in re.finditer(rf"\b{kind}\s*\[([^\]]*)\]", source))


def lint_block(source, palette=None):
    """Return (errors, warnings) for one block, without running Graphviz."""
    errors, warnings = [], []
    for kind in ("graph", "node"):
        if not has_default_font(source, kind):
            errors.append(f"no fontname in the {kind} defaults; start from the base header in the style file")
    if palette:
        unknown = sorted({h.upper() for h in HEX.findall(source)} - palette)
        if unknown:
            warnings.append(f"colours not in the style palette: {', '.join(unknown)}")
    return errors, warnings


def render_error(source, dot):
    """Return Graphviz's error text, or None if the block parses and lays out."""
    result = subprocess.run([dot, "-Tsvg", "-o", "/dev/null"], input=source, capture_output=True, text=True)
    if result.returncode != 0:
        return (result.stderr.strip() or "dot failed").splitlines()[0]
    return None


def check_file(path, palette=None, dot=None):
    """Return a list of (level, message) for one markdown file."""
    text = Path(path).read_text()
    out = []
    for n, line in enumerate(text.splitlines(), 1):
        if IMAGE_REF.search(line):
            out.append(("error", f"{path}:{n}: image reference; keep diagrams as inline ```dot blocks"))
    for start, source in extract_blocks(text):
        errors, warnings = lint_block(source, palette)
        if dot:
            failure = render_error(source, dot)
            if failure:
                errors.insert(0, f"Graphviz cannot render it: {failure}")
        out += [("error", f"{path}:{start}: {e}") for e in errors]
        out += [("warning", f"{path}:{start}: {w}") for w in warnings]
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--style", help="style file whose hex colours form the allowed palette")
    parser.add_argument("files", nargs="+")
    args = parser.parse_args(argv)

    palette = None
    if args.style:
        palette = {h.upper() for h in HEX.findall(Path(args.style).read_text())}
    dot = shutil.which("dot")
    if not dot:
        print("warning: Graphviz `dot` not found, so diagrams were linted but not rendered")

    results, blocks = [], 0
    for f in args.files:
        blocks += len(extract_blocks(Path(f).read_text()))
        results += check_file(f, palette, dot)
    for level, message in results:
        print(f"{level}: {message}")
    errors = sum(1 for level, _ in results if level == "error")
    print(f"{blocks} diagram(s) checked, {errors} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
