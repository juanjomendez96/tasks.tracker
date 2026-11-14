#!/usr/bin/env python3
"""Deterministic traceability check for spec-driven changes. Standard library only.

Reads specs/<KEY>/{requirements,risk,verification,log}.md and the project's test files, and reports
every broken link: a requirement with no test, a test that references an unknown requirement, a risk
with no control, a control pointing to an undefined requirement, a requirement with no passing result,
a missing gate approval, and architecture decision records (docs/adr/NNNN-*.md) that a spec cites
but that do not exist, are numbered twice, or are still Proposed after the design gate (G3). Exits 1 when there is any gap, so it can gate CI as well as the skill.

Usage:
  python3 trace_check.py [--root DIR] [--key MED-123] [--docs-dir DIR] [--write-matrix [PATH]]

By default specs are in specs/, ADRs in docs/adr/ and the matrix in docs/samd/traceability.md.
--docs-dir DIR moves them to DIR/specs, DIR/adr and DIR/samd/traceability.md (DIR is relative to --root).
"""
import argparse
import re
import sys
from pathlib import Path

ID = r"[A-Z][A-Z0-9]*-\d+-\d+"
REQ = re.compile(rf"\bREQ-({ID})\b")
HEADING = re.compile(rf"^#{{2,4}}\s+((?:REQ|RISK)-{ID})\b")
GATE = re.compile(r"\bG([1-4])\b")
ADR = re.compile(r"\bADR-(\d{4})\b")
ADR_FILE = re.compile(r"^(\d{4})-.+\.md$")
SKIP_DIRS = {".git", "node_modules", "specs", "docs", ".venv", "venv", "__pycache__", "dist", "build", "tmp"}
REQUIRED_GATES = ("1", "2", "3")  # G4 (release review) happens after this check passes.


def key_of(spec_id):
    """REQ-MED-12-03 -> MED-12."""
    return spec_id.split("-", 1)[1].rsplit("-", 1)[0]


def read(path):
    try:
        return path.read_text(errors="replace")
    except OSError:
        return ""


def headings(text, prefix):
    return [m.group(1) for line in text.splitlines() if (m := HEADING.match(line)) and m.group(1).startswith(prefix)]


def risk_blocks(text):
    """Yield (risk_id, block_text) for each RISK heading."""
    current, lines = None, []
    for line in text.splitlines():
        m = HEADING.match(line)
        if m:
            if current:
                yield current, "\n".join(lines)
            current, lines = (m.group(1), []) if m.group(1).startswith("RISK-") else (None, [])
        elif current:
            lines.append(line)
    if current:
        yield current, "\n".join(lines)


def is_test_file(rel):
    return any(re.search(r"(^|[_.-])tests?([_.-]|$)|__tests__", part, re.I) for part in rel.parts)


def scan_tests(root, skip=SKIP_DIRS):
    """Map each referenced REQ id to the test files that mention it."""
    refs = {}
    for path in root.rglob("*"):
        rel = path.relative_to(root)
        if not path.is_file() or skip.intersection(rel.parts[:-1]) or not is_test_file(rel):
            continue
        for m in REQ.finditer(read(path)):
            refs.setdefault(f"REQ-{m.group(1)}", set()).add(rel.as_posix())
    return refs


def results(text):
    """REQ id -> 'pass' or 'fail', from verification table rows."""
    out = {}
    for line in text.splitlines():
        cells = [c.strip().lower() for c in line.split("|")]
        verdict = "pass" if "pass" in cells else "fail" if "fail" in cells else None
        if not verdict:
            continue
        for m in REQ.finditer(line):
            req = f"REQ-{m.group(1)}"
            if out.get(req) != "pass":  # one passing run is enough; keep the best result
                out[req] = verdict
    return out


def approvals(text):
    gates = set()
    for line in text.splitlines():
        if "approved" in line.lower():
            gates.update(GATE.findall(line))
    return gates


def load_adrs(adr_dir, label, gaps):
    """ADR-NNNN -> (status, text) from docs/adr/NNNN-<slug>.md."""
    adrs = {}
    for path in sorted(adr_dir.glob("*.md")):
        m = ADR_FILE.match(path.name)
        if not m:
            continue
        adr = f"ADR-{m.group(1)}"
        if adr in adrs:
            gaps.append(f"{adr} is used by more than one file in {label}/")
            continue
        text = read(path)
        line = next((l for l in text.splitlines() if "status" in l.lower()), "").lower()
        status = next((s for s in ("superseded", "deprecated", "accepted", "proposed") if s in line), "unknown")
        adrs[adr] = (status, text)
    return adrs


def check(root, key=None, docs_dir=None):
    """Return (gaps, rows). rows is one dict per requirement for the matrix."""
    root = Path(root)
    gaps, rows = [], []
    base = root / docs_dir if docs_dir else root
    skip, adr_label = SKIP_DIRS, "docs/adr"
    spec_dir, adr_dir = root / "specs", root / "docs" / "adr"
    if docs_dir:
        spec_dir, adr_dir, adr_label = base / "specs", base / "adr", f"{Path(docs_dir).as_posix()}/adr"
        try:
            skip = SKIP_DIRS | {base.resolve().relative_to(root.resolve()).parts[0]}
        except (ValueError, IndexError):
            pass  # DIR is outside the root: nothing extra to skip
    specs = sorted(p for p in spec_dir.glob("*") if p.is_dir())
    defined_everywhere = {r for s in specs for r in headings(read(s / "requirements.md"), "REQ-")}
    tests = scan_tests(root, skip)
    adrs = load_adrs(adr_dir, adr_label, gaps)

    for spec in specs:
        if key and spec.name != key:
            continue
        reqs = headings(read(spec / "requirements.md"), "REQ-")
        controls = {}
        for risk, block in risk_blocks(read(spec / "risk.md")):
            control = next((l for l in block.splitlines() if "control" in l.lower()), "")
            linked = [f"REQ-{m.group(1)}" for m in REQ.finditer(control)]
            if not linked and "none (" not in control.lower():
                gaps.append(f"{risk} has no control (link a REQ or write 'none (accepted: <reason>)')")
            for req in linked:
                if req not in reqs:
                    gaps.append(f"{risk} control {req} is not defined in {spec.name}/requirements.md")
                controls.setdefault(req, []).append(risk)
        verdicts = results(read(spec / "verification.md"))
        gates = approvals(read(spec / "log.md"))
        if reqs:
            gaps += [f"{spec.name}: no G{g} approval in log.md" for g in REQUIRED_GATES if g not in gates]
        cited = sorted({f"ADR-{n}" for f in spec.glob("*.md") for n in ADR.findall(read(f))})
        for adr in cited:
            if adr not in adrs:
                gaps.append(f"{spec.name} cites {adr}, but {adr_label}/ has no {adr[4:]}-*.md")
            elif "3" in gates and adrs[adr][0] == "proposed":
                gaps.append(f"{spec.name}: G3 is approved but {adr} is still Proposed (mark it Accepted)")
        for req in reqs:
            if req not in tests:
                gaps.append(f"{req} has no test")
            if verdicts.get(req) != "pass":
                gaps.append(f"{req} has no passing result in verification.md")
            decisions = sorted(a for a, (_, text) in adrs.items() if re.search(rf"\b{re.escape(req)}\b", text))
            rows.append({"req": req, "key": spec.name, "risks": controls.get(req, []), "adrs": decisions,
                         "tests": sorted(tests.get(req, [])), "result": verdicts.get(req, "")})

    for req, files in sorted(tests.items()):
        if req not in defined_everywhere and (not key or key_of(req) == key):
            gaps.append(f"{', '.join(sorted(files))} references {req}, which no requirements.md defines")
    return gaps, rows


def render_matrix(rows):
    lines = [
        "# Traceability matrix",
        "",
        "_Generated by trace_check.py. Do not edit by hand; edit the specs and re-run it._",
        "",
        "| Requirement | Change | Risk controls | Decisions | Tests | Result |",
        "|---|---|---|---|---|---|",
    ]
    for r in rows:
        lines.append(f"| {r['req']} | {r['key']} | {', '.join(r['risks'])} | {', '.join(r['adrs'])} "
                     f"| {', '.join(r['tests'])} | {r['result']} |")
    return "\n".join(lines) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--root", default=".", help="project root (default: current directory)")
    ap.add_argument("--key", help="check one change only, e.g. MED-123")
    ap.add_argument("--write-matrix", nargs="?", const="",
                    help="regenerate the matrix (default path: docs/samd/traceability.md, or DIR/samd/traceability.md with --docs-dir)")
    ap.add_argument("--docs-dir", help="keep specs/, adr/ and samd/ under DIR instead of specs/ and docs/ (relative to --root)")
    args = ap.parse_args(argv)
    root = Path(args.root)
    gaps, rows = check(root, args.key, args.docs_dir)
    if args.write_matrix is not None:
        if args.key:
            # The matrix is project-wide; a filtered run must not overwrite it with a subset.
            _, rows = check(root, docs_dir=args.docs_dir)
        default = f"{args.docs_dir}/samd/traceability.md" if args.docs_dir else "docs/samd/traceability.md"
        out = root / (args.write_matrix or default)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(render_matrix(rows))
        print(f"wrote {out}")
    for g in gaps:
        print(f"GAP: {g}")
    scope = args.key or "all changes"
    print(f"{len(rows)} requirement(s) checked for {scope}: {len(gaps)} gap(s)")
    return 1 if gaps else 0


if __name__ == "__main__":
    sys.exit(main())
