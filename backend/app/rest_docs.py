"""The REST reference (TT-074): code-docs/api/rest.md, written from `app.openapi()`.

    make docs-rest        # python -m app.rest_docs > code-docs/api/rest.md

`render` is pure, so a test compares the file with what the code says now.
"""

import sys
from datetime import date

METHODS = ("get", "post", "put", "patch", "delete")


def schema_name(schema: dict | None) -> str:
    """A short name for a JSON schema: the model, `list[Model]`, or the plain type."""
    if not schema:
        return ""
    if "$ref" in schema:
        return schema["$ref"].rsplit("/", 1)[-1]
    for key in ("anyOf", "oneOf"):
        if key in schema:
            names = [schema_name(s) for s in schema[key] if s.get("type") != "null"]
            return " or ".join(n for n in names if n)
    if schema.get("type") == "array":
        return f"list[{schema_name(schema.get('items'))}]"
    return schema.get("type", "")


def cell(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ").strip()


def params(op: dict) -> str:
    out = []
    for p in op.get("parameters", []):
        name = p["name"] + ("" if p.get("required") else "?")
        out.append(f"`{name}`" + (" (path)" if p["in"] == "path" else ""))
    return ", ".join(out)


def body(op: dict) -> str:
    content = (op.get("requestBody") or {}).get("content", {})
    for kind, spec in content.items():
        name = schema_name(spec.get("schema"))
        return f"`{name}`" if kind == "application/json" else f"`{name}` ({kind})"
    return ""


def response(op: dict) -> str:
    for code, spec in op.get("responses", {}).items():
        if code.startswith("2"):
            content = spec.get("content", {})
            name = ""
            for kind, c in content.items():
                name = schema_name(c.get("schema")) if kind == "application/json" else kind
                break
            return f"{code} `{name}`" if name else code
    return ""


def render(openapi: dict, updated: str | None = None) -> str:
    groups: dict[str, list[tuple[str, str, dict]]] = {}
    for path, item in openapi["paths"].items():
        for method in METHODS:
            if method in item:
                op = item[method]
                groups.setdefault((op.get("tags") or ["other"])[0], []).append((path, method, op))
    total = sum(len(v) for v in groups.values())
    lines = [
        "---",
        'title: "REST API reference"',
        'summary: "Every REST route of the API, generated from the OpenAPI document: method, path, parameters, request body and response, grouped by router."',
        'type: "api"',
        'tags: ["api", "rest", "reference"]',
        'aliases: ["REST API", "openapi"]',
        'related: ["[[mcp-tools]]", "[[architecture]]"]',
        'source: ["backend/app/api", "backend/app/rest_docs.py"]',
        f"updated: {updated or date.today().isoformat()}",
        "---",
        "",
        "# REST API reference",
        "",
        f"{total} operations in {len(groups)} groups. Generated from `app.openapi()` by",
        "[`backend/app/rest_docs.py`](../../backend/app/rest_docs.py); do not edit by hand, run `make docs-rest`.",
        "A test fails when this file differs from the code.",
        "",
        "Every route needs a signed-in caller (session cookie with `X-CSRF-Token` on writes, or a personal token as",
        "bearer) except the sign-in steps under `/api/auth`. What a caller may do is decided in the services (see",
        "[architecture](../architecture.md#authentication)). A parameter ending in `?` is optional. The same actions",
        "are available to Claude as MCP tools: see [mcp-tools](../mcp-tools.md).",
        "",
    ]
    for tag in sorted(groups):
        lines += [
            f"## {tag}",
            "",
            "| Method | Path | What | Parameters | Body | Response |",
            "|---|---|---|---|---|---|",
        ]
        for path, method, op in sorted(groups[tag], key=lambda r: (r[0], METHODS.index(r[1]))):
            what = (op.get("description") or op.get("summary") or "").strip().split("\n\n")[0]
            lines.append(
                f"| {method.upper()} | `{path}` | {cell(what)} | {params(op)} | {body(op)} | {response(op)} |"
            )
        lines.append("")
    return "\n".join(lines)


if __name__ == "__main__":
    from app.main import app

    sys.stdout.write(render(app.openapi()))
