"""TT-071: images on tasks and ideas: upload, checks, access, deletion, MCP."""
# ruff: noqa: F811  (the fixture is imported from test_permissions)

import asyncio
import io
import os
import re
import struct
import threading
import time
import uuid
import zlib

from PIL import Image, ImageCms, ImageSequence
from PIL.PngImagePlugin import PngInfo
from sqlalchemy import select

from app.config import settings
from app.models import ActivityLog
from app.models import Image as ImageRow
from app.services import scheduler
from tests.mcp_helpers import acting_as, call, payload
from tests.test_permissions import a_task, team  # noqa: F401  (fixture)

ONLY = "Only PNG, JPEG, GIF or WebP images can be added"
URL = re.compile(r"^/api/images/([0-9a-f]{32})$")


def png(width=4, height=3, color=(200, 30, 30), **save) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (width, height), color).save(out, "PNG", **save)
    return out.getvalue()


def encode(image: Image.Image, fmt: str, **save) -> bytes:
    out = io.BytesIO()
    image.save(out, fmt, **save)
    return out.getvalue()


def huge_png_header(width: int, height: int) -> bytes:
    """A small PNG whose header claims width x height (a decompression bomb's shape)."""
    data = bytearray(png(1, 1))
    ihdr = bytearray(data[16:29])
    ihdr[0:8] = struct.pack(">II", width, height)
    data[16:29] = ihdr
    data[29:33] = struct.pack(">I", zlib.crc32(b"IHDR" + bytes(ihdr)))
    return bytes(data)


async def upload(c, where: str, body: bytes, content_type="application/octet-stream"):
    return await c.post(
        f"/api/{where}/images", content=body, headers={"Content-Type": content_type}
    )


async def an_idea(team, title="An idea", who="editor", **text):
    r = await team[who].post(
        "/api/ideas", json={"project_id": team["project"]["id"], "title": title, **text}
    )
    assert r.status_code == 201, r.text
    return r.json()


def files(folder) -> list[str]:
    return sorted(p.name for p in folder.iterdir()) if folder.exists() else []


async def test_a_reviewer_adds_an_image_to_a_task(team, images_dir):
    """TEST-TT-071-01 verifies REQ-TT-071-01: stored under a random id, the client's name and type
    ignored, one history row."""
    task = await a_task(team)
    r = await upload(team["reviewer"], f"tasks/{task['id']}", png(4, 3), "text/html")
    assert r.status_code == 201, r.text
    out = r.json()
    hexid = URL.match(out["url"]).group(1)
    assert out["id"] == str(uuid.UUID(hexid))
    assert {k: out[k] for k in ("content_type", "width", "height")} == {
        "content_type": "image/png",
        "width": 4,
        "height": 3,
    }
    assert files(images_dir) == [hexid]
    assert out["size"] == (images_dir / hexid).stat().st_size

    got = await team["auditor"].get(out["url"])
    assert got.status_code == 200
    assert Image.open(io.BytesIO(got.content)).size == (4, 3)

    history = (await team["pa"].get(f"/api/tasks/{task['id']}/activity")).json()
    added = [h for h in history if h["action"] == "image_added"]
    assert [(h["summary"], h["actor"], h["actor_name"]) for h in added] == [
        ("Added an image", "user", "the.reviewer")
    ]


async def test_an_editor_adds_an_image_to_an_idea(team, db):
    """TEST-TT-071-02 verifies REQ-TT-071-02: owned by the idea, with an activity row."""
    idea = await an_idea(team)
    r = await upload(team["editor"], f"ideas/{idea['id']}", png())
    assert r.status_code == 201, r.text
    row = await db.get(ImageRow, uuid.UUID(r.json()["id"]))
    assert (row.idea_id, row.task_id, row.uploaded_by) == (idea["id"], None, team["editor_user"].id)
    actions = await db.scalars(
        select(ActivityLog.action).where(
            ActivityLog.entity_type == "idea", ActivityLog.entity_id == idea["id"]
        )
    )
    assert "image_added" in list(actions)
    assert (await team["reviewer"].get(r.json()["url"])).status_code == 200


async def test_the_type_comes_from_the_bytes(team, images_dir, db):
    """TEST-TT-071-03 verifies REQ-TT-071-03: only real PNG, JPEG, GIF or WebP."""
    task = await a_task(team)
    small = Image.new("RGB", (2, 2), (1, 2, 3))
    bodies = {
        "svg": (
            b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
            "image/svg+xml",
        ),
        "html as png": (b"<html><script>alert(1)</script></html>", "image/png"),
        "text": (b"hello", "text/plain"),
        "bmp": (encode(small, "BMP"), "image/bmp"),
        "tiff": (encode(small, "TIFF"), "image/tiff"),
        "empty": (b"", "image/png"),
        "truncated png": (png(64, 64)[:60], "image/png"),
    }
    for name, (body, kind) in bodies.items():
        r = await upload(team["editor"], f"tasks/{task['id']}", body, kind)
        assert r.status_code == 422, name
        assert r.json()["detail"] == ONLY, name
    assert files(images_dir) == []
    assert (await db.scalars(select(ImageRow))).all() == []
    history = (await team["pa"].get(f"/api/tasks/{task['id']}/activity")).json()
    assert [h["action"] for h in history] == ["created"]


async def test_size_and_pixel_limits(team, images_dir):
    """TEST-TT-071-04 verifies REQ-TT-071-04: over 10 MB is 413; too many pixels is 422."""
    task = await a_task(team)
    where = f"tasks/{task['id']}"
    big = await upload(team["editor"], where, b"\0" * (10 * 1024 * 1024 + 1))
    assert big.status_code == 413
    assert big.json()["detail"] == "Images can be at most 10 MB"

    bomb = await upload(team["editor"], where, huge_png_header(20000, 20000))
    assert bomb.status_code == 422
    assert bomb.json()["detail"] == "This image has too many pixels"

    frames = [Image.new("P", (2000, 2000), i) for i in range(26)]  # 4 MP x 26 > 100 MP
    gif = encode(frames[0], "GIF", save_all=True, append_images=frames[1:])
    long = await upload(team["editor"], where, gif)
    assert long.status_code == 422
    assert long.json()["detail"] == "This image has too many pixels"
    assert files(images_dir) == []


async def test_metadata_and_trailing_bytes_are_removed(team, images_dir):
    """TEST-TT-071-05 verifies REQ-TT-071-05: no EXIF, XMP, text chunks or appended bytes; the
    orientation is applied; the colour profile stays; animations keep their frames."""
    task = await a_task(team)
    where = f"tasks/{task['id']}"

    exif = Image.Exif()
    exif[0x0112] = 6  # orientation: rotate 90 degrees to show
    exif[0x010F] = "Phone maker"
    exif.get_ifd(0x8825)[2] = (51.0, 30.0, 0.0)  # GPS latitude
    photo = encode(Image.new("RGB", (40, 20), (9, 9, 9)), "JPEG", exif=exif, xmp=b"<x:xmpmeta/>")
    assert b"Exif" in photo
    r = await upload(team["editor"], where, photo)
    assert r.status_code == 201, r.text
    assert (r.json()["width"], r.json()["height"]) == (20, 40)
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert b"Exif" not in stored and b"xmpmeta" not in stored and b"Phone maker" not in stored
    clean = Image.open(io.BytesIO(stored))
    assert clean.format == "JPEG" and dict(clean.getexif()) == {}

    info = PngInfo()
    info.add_text("Author", "Someone Private")
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    polyglot = png(icc_profile=icc, pnginfo=info) + b"<html><script>alert(1)</script></html>"
    r = await upload(team["editor"], where, polyglot)
    assert r.status_code == 201, r.text
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert b"Someone Private" not in stored and b"<script" not in stored
    assert stored.endswith(b"IEND\xaeB`\x82")
    assert Image.open(io.BytesIO(stored)).info.get("icc_profile") == icc

    r = await upload(team["editor"], where, png(exif=exif))
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert b"eXIf" not in stored and b"Phone maker" not in stored

    frames = [Image.new("RGB", (8, 8), (i * 80, 10, 10)) for i in range(3)]
    gif = encode(
        frames[0],
        "GIF",
        save_all=True,
        append_images=frames[1:],
        comment=b"Someone Private",
        duration=[100, 200, 300],
    )
    r = await upload(team["editor"], where, gif)
    assert r.status_code == 201, r.text
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    animation = Image.open(io.BytesIO(stored))
    assert animation.n_frames == 3
    assert [f.info["duration"] for f in ImageSequence.Iterator(animation)] == [100, 200, 300]
    assert b"Someone Private" not in stored
    still = encode(frames[0], "GIF", comment=b"Someone Private")
    r = await upload(team["editor"], where, still)
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert b"Someone Private" not in stored

    webp = encode(Image.new("RGB", (5, 5)), "WEBP", exif=exif)
    r = await upload(team["editor"], where, webp)
    assert r.status_code == 201, r.text
    assert r.json()["content_type"] == "image/webp"
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert b"EXIF" not in stored and b"Phone maker" not in stored


async def test_only_people_who_can_see_the_owner_read_an_image(team, client, anon, as_user):
    """TEST-TT-071-06 verifies REQ-TT-071-06: one 404 for hidden, unknown and ownerless images."""
    task = await a_task(team)
    url = (await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"]
    idea = await an_idea(team)
    idea_url = (await upload(team["editor"], f"ideas/{idea['id']}", png())).json()["url"]
    for who in ("pa", "editor", "reviewer", "auditor", "app_auditor"):
        assert (await team[who].get(url)).status_code == 200, who
        assert (await team[who].get(idea_url)).status_code == 200, who

    missing = {"detail": "image not found"}
    for who in (team["outsider"], client):  # client: an application admin without membership
        for u in (url, idea_url):
            r = await who.get(u)
            assert (r.status_code, r.json()) == (404, missing)
    unknown = await team["editor"].get(f"/api/images/{uuid.uuid4().hex}")
    assert (unknown.status_code, unknown.json()) == (404, missing)
    assert (await anon.get(url)).status_code == 401

    personal = (await team["editor"].get("/api/me/personal")).json()
    mine = (
        await team["editor"].post("/api/tasks", json={"project_id": personal["id"], "title": "m"})
    ).json()
    private = (await upload(team["editor"], f"tasks/{mine['id']}", png())).json()["url"]
    assert (await team["editor"].get(private)).status_code == 200
    for who in ("pa", "reviewer", "app_auditor"):
        r = await team[who].get(private)
        assert (r.status_code, r.json()) == (404, missing), who

    # Lost access: removed from the project, the image is gone for them too.
    gone = await team["pa"].delete(
        f"/api/projects/{team['project']['id']}/members/{team['reviewer_user'].id}"
    )
    assert gone.status_code == 204
    assert (await team["reviewer"].get(url)).status_code == 404


async def test_a_token_reads_an_image(team):
    """TEST-TT-071-06 verifies REQ-TT-071-06: Claude's personal token works as a bearer."""
    from tests.test_tokens import bearer, new_token

    task = await a_task(team)
    url = (await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"]
    token = await new_token(team["auditor"])
    async with bearer(token["token"]) as c:
        assert (await c.get(url)).status_code == 200


async def test_images_are_served_with_safe_headers(team):
    """TEST-TT-071-07 verifies REQ-TT-071-07."""
    task = await a_task(team)
    url = (await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"]
    r = await team["editor"].get(url)
    assert r.headers["content-type"] == "image/png"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["content-security-policy"] == "default-src 'none'; sandbox"
    assert r.headers["cache-control"].startswith("private")


async def test_who_may_upload(team, anon, as_user, images_dir):
    """TEST-TT-071-08 verifies REQ-TT-071-08: roles, hidden owners, no session, no CSRF header."""
    task = await a_task(team)
    idea = await an_idea(team)
    assert (await upload(team["auditor"], f"tasks/{task['id']}", png())).status_code == 403
    assert (await upload(team["reviewer"], f"ideas/{idea['id']}", png())).status_code == 403
    assert (await upload(team["auditor"], f"ideas/{idea['id']}", png())).status_code == 403
    assert (await upload(team["outsider"], f"tasks/{task['id']}", png())).status_code == 404
    assert (await upload(team["outsider"], f"ideas/{idea['id']}", png())).status_code == 404
    assert (await upload(anon, f"tasks/{task['id']}", png())).status_code == 401
    del team["editor"].headers["X-CSRF-Token"]
    assert (await upload(team["editor"], f"tasks/{task['id']}", png())).status_code == 403
    assert files(images_dir) == []


async def test_deleting_the_owner_deletes_its_images(team, client, images_dir, db):
    """TEST-TT-071-09 verifies REQ-TT-071-09: task, idea, board and project deletes take the files;
    removing the markdown or the comment does not."""
    pid = team["project"]["id"]

    async def add(where):
        r = await upload(team["editor"], where, png())
        assert r.status_code == 201, r.text
        return r.json()["url"]

    kept = await a_task(team, "keeps its image")
    kept_url = await add(f"tasks/{kept['id']}")
    patched = await team["editor"].patch(
        f"/api/tasks/{kept['id']}", json={"description": f"![image]({kept_url})"}
    )
    assert patched.status_code == 200
    comment = await team["editor"].post(
        f"/api/tasks/{kept['id']}/comments", json={"body": f"![image]({kept_url})"}
    )
    await team["editor"].patch(f"/api/tasks/{kept['id']}", json={"description": ""})
    await team["editor"].delete(f"/api/comments/{comment.json()['id']}")
    assert (await team["editor"].get(kept_url)).status_code == 200

    task = await a_task(team)
    url = await add(f"tasks/{task['id']}")
    assert (await team["editor"].delete(f"/api/tasks/{task['id']}")).status_code == 204
    assert (await team["pa"].get(url)).status_code == 404

    idea = await an_idea(team)
    idea_url = await add(f"ideas/{idea['id']}")
    assert (await team["editor"].delete(f"/api/ideas/{idea['id']}")).status_code == 204
    assert (await team["pa"].get(idea_url)).status_code == 404
    assert len(files(images_dir)) == 1  # only the kept task's image

    second = (await team["pa"].post(f"/api/projects/{pid}/boards", json={"name": "Second"})).json()
    col = (await team["pa"].get(f"/api/projects/{pid}/boards/second")).json()["columns"][0]["id"]
    on_board = (
        await team["editor"].post(
            "/api/tasks", json={"project_id": pid, "title": "b", "column_id": col}
        )
    ).json()
    await add(f"tasks/{on_board['id']}")
    assert len(files(images_dir)) == 2
    r = await team["pa"].delete(f"/api/boards/{second['id']}", params={"delete_tasks": True})
    assert r.status_code == 204
    assert len(files(images_dir)) == 1

    await add(f"ideas/{(await an_idea(team))['id']}")
    assert len(files(images_dir)) == 2
    assert (await team["pa"].delete(f"/api/projects/{pid}")).status_code == 204
    assert files(images_dir) == []
    assert (await db.scalars(select(ImageRow))).all() == []


async def test_the_scheduler_removes_images_left_without_an_owner(db, images_dir):
    """TEST-TT-071-09 verifies REQ-TT-071-09: an ownerless row (a crash after a delete) and its
    file are removed on the next tick."""
    image_id = uuid.uuid4()
    db.add(ImageRow(id=image_id, content_type="image/png", size=3, width=1, height=1))
    await db.commit()
    images_dir.mkdir(parents=True, exist_ok=True)
    (images_dir / image_id.hex).write_bytes(b"png")
    await scheduler.tick()
    assert files(images_dir) == []
    db.expire_all()
    assert await db.get(ImageRow, image_id) is None


async def test_claude_reads_image_urls(team):
    """TEST-TT-071-10 verifies REQ-TT-071-10: absolute URLs in get_task and get_idea; no upload tool."""
    task = await a_task(team)
    first = (await upload(team["editor"], f"tasks/{task['id']}", png(2, 1))).json()
    second = (await upload(team["editor"], f"tasks/{task['id']}", png(1, 2))).json()
    idea = await an_idea(team)
    on_idea = (await upload(team["editor"], f"ideas/{idea['id']}", png())).json()

    def item(out):
        return {
            "url": settings.tracker_public_url + out["url"],
            "content_type": "image/png",
            "width": out["width"],
            "height": out["height"],
            "size": out["size"],
        }

    with acting_as(team["auditor_user"]):
        got = payload(await call("get_task", task_id=task["key"]))
        assert got["images"] == [item(first), item(second)]
        got = payload(await call("get_idea", idea_id=idea["id"]))
        assert got["images"] == [item(on_idea)]

    from app.mcp_server import mcp

    names = [t.name for t in await mcp.list_tools()]
    assert not [n for n in names if "image" in n]


async def test_promoting_an_idea_copies_its_images_to_the_task(team, images_dir, db):
    """TEST-TT-071-16 verifies REQ-TT-071-16: the task gets its own copy and the text points at
    it; deleting the idea leaves the task's image; access then follows the task."""
    other = await an_idea(team, "Other idea")
    other_url = (await upload(team["editor"], f"ideas/{other['id']}", png())).json()["url"]
    idea = await an_idea(team)
    own_url = (await upload(team["editor"], f"ideas/{idea['id']}", png(3, 3))).json()["url"]
    r = await team["editor"].patch(
        f"/api/ideas/{idea['id']}",
        json={"body": f"See ![image]({own_url}) and ![image]({other_url}) and again {own_url}"},
    )
    assert r.status_code == 200, r.text

    promoted = await team["editor"].post(f"/api/ideas/{idea['id']}/promote", json={})
    assert promoted.status_code == 200, promoted.text
    [task] = promoted.json()
    found = re.findall(r"/api/images/[0-9a-f]{32}", task["description"])
    copy_url = found[0]
    assert copy_url != own_url
    assert found == [copy_url, other_url, copy_url]
    copy = await db.get(ImageRow, uuid.UUID(URL.match(copy_url).group(1)))
    assert (copy.task_id, copy.idea_id) == (task["id"], None)
    assert (copy.width, copy.height) == (3, 3)

    assert (await team["editor"].delete(f"/api/ideas/{idea['id']}")).status_code == 204
    assert (await team["editor"].get(own_url)).status_code == 404
    assert (await team["reviewer"].get(copy_url)).status_code == 200
    assert (await team["outsider"].get(copy_url)).status_code == 404
    assert (await team["editor"].delete(f"/api/tasks/{task['id']}")).status_code == 204
    assert (await team["reviewer"].get(copy_url)).status_code == 404
    assert len(files(images_dir)) == 1  # the other idea's image


def animation(fmt: str, frames: int, size=(1, 1)) -> bytes:
    """`frames` frames that alternate between two colours (identical neighbours would be merged)."""
    pair = [Image.new("RGB", size, (255, 0, 0)), Image.new("RGB", size, (0, 0, 255))]
    rest = [pair[i % 2] for i in range(1, frames)]
    return encode(pair[0], fmt, save_all=True, append_images=rest, duration=40)


async def test_animations_have_at_most_500_frames(team, images_dir):
    """TEST-TT-071-04 verifies REQ-TT-071-04: a frame bomb (tiny frames, many of them) is refused
    before decoding; 500 frames are fine, in GIF and WebP."""
    task = await a_task(team)
    where = f"tasks/{task['id']}"
    for fmt in ("GIF", "WEBP"):
        bomb = await upload(team["editor"], where, animation(fmt, 501))
        assert (bomb.status_code, bomb.json()["detail"]) == (
            422,
            "Animations can have at most 500 frames",
        ), fmt
        ok = await upload(team["editor"], where, animation(fmt, 500))
        assert ok.status_code == 201, (fmt, ok.text)
        stored = (images_dir / URL.match(ok.json()["url"]).group(1)).read_bytes()
        assert Image.open(io.BytesIO(stored)).n_frames == 500


async def test_at_most_two_images_are_decoded_at_once(team, monkeypatch):
    """TEST-TT-071-04 verifies REQ-TT-071-04: uploads queue for the decoder (memory stays bounded)."""
    from app.services import images

    running, most, lock = 0, 0, threading.Lock()
    real = images.clean

    def slow(data):
        nonlocal running, most
        with lock:
            running += 1
            most = max(most, running)
        time.sleep(0.2)
        with lock:
            running -= 1
        return real(data)

    monkeypatch.setattr(images, "clean", slow)
    task = await a_task(team)
    replies = await asyncio.gather(
        *(upload(team["editor"], f"tasks/{task['id']}", png()) for _ in range(5))
    )
    assert [r.status_code for r in replies] == [201] * 5
    assert most == 2


async def test_the_body_is_read_only_after_the_access_check(team, images_dir):
    """TEST-TT-071-08 verifies REQ-TT-071-08: someone who may not upload gets 404/403, not 413;
    a body larger than its Content-Length says is still cut at the limit."""
    task = await a_task(team)
    big = b"\0" * (10 * 1024 * 1024 + 1)
    pulled = []

    async def body():
        for i in range(4):
            pulled.append(i)
            yield b"\0" * (3 * 1024 * 1024)

    for who, status in (("outsider", 404), ("auditor", 403)):
        pulled.clear()
        r = await team[who].post(f"/api/tasks/{task['id']}/images", content=body())
        assert (r.status_code, pulled) == (status, []), who
    lying = await team["editor"].post(
        f"/api/tasks/{task['id']}/images",
        content=big,
        headers={"Content-Type": "image/png", "Content-Length": "10"},
    )
    assert lying.status_code == 413
    assert files(images_dir) == []


async def test_uploads_to_an_archived_project_follow_its_write_rule(team):
    """TEST-TT-071-08 verifies REQ-TT-071-08: archiving changes nothing about who may write, so an
    upload behaves like a task edit there."""
    task = await a_task(team)
    r = await team["pa"].patch(f"/api/projects/{team['project']['id']}", json={"archived": True})
    assert r.status_code == 200, r.text
    edit = await team["editor"].patch(f"/api/tasks/{task['id']}", json={"description": "x"})
    added = await upload(team["editor"], f"tasks/{task['id']}", png())
    assert (edit.status_code, added.status_code) == (200, 201)
    assert (await upload(team["auditor"], f"tasks/{task['id']}", png())).status_code == 403


async def test_a_large_colour_profile_is_dropped(team, images_dir):
    """TEST-TT-071-05 verifies REQ-TT-071-05: an ICC profile over 256 KB is not kept."""
    task = await a_task(team)
    r = await upload(team["editor"], f"tasks/{task['id']}", png(icc_profile=b"\0" * 300_000))
    assert r.status_code == 201, r.text
    stored = (images_dir / URL.match(r.json()["url"]).group(1)).read_bytes()
    assert "icc_profile" not in Image.open(io.BytesIO(stored)).info
    assert len(stored) < 10_000


async def test_the_browser_revalidates_every_time(team):
    """TEST-TT-071-07 verifies REQ-TT-071-07: no-cache with the id as ETag; a match is a 304, and
    after access is lost the same request is a 404."""
    task = await a_task(team)
    url = (await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"]
    first = await team["reviewer"].get(url)
    etag = first.headers["etag"]
    assert etag == f'"{URL.match(url).group(1)}"'
    assert first.headers["cache-control"] == "private, no-cache"
    again = await team["reviewer"].get(url, headers={"If-None-Match": etag})
    assert (again.status_code, again.content) == (304, b"")
    assert again.headers["etag"] == etag
    gone = await team["pa"].delete(
        f"/api/projects/{team['project']['id']}/members/{team['reviewer_user'].id}"
    )
    assert gone.status_code == 204
    assert (await team["reviewer"].get(url, headers={"If-None-Match": etag})).status_code == 404


async def test_the_scheduler_removes_old_files_without_a_row(db, images_dir, team):
    """TEST-TT-071-09 verifies REQ-TT-071-09: files with no row (a crash between writing and
    committing) go after an hour; younger ones and files with a row stay."""
    task = await a_task(team)
    kept = URL.match((await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"])
    old = time.time() - 2 * 3600
    stray, part, fresh = uuid.uuid4().hex, uuid.uuid4().hex + ".part", uuid.uuid4().hex
    for name in (stray, part, fresh):
        (images_dir / name).write_bytes(b"x")
    for name in (stray, part, kept.group(1)):
        os.utime(images_dir / name, (old, old))
    await scheduler.tick()
    assert files(images_dir) == sorted([kept.group(1), fresh])


async def test_a_file_that_cannot_be_removed_never_fails_the_delete(team, images_dir, db):
    """TEST-TT-071-09 verifies REQ-TT-071-09: the delete is committed, so it answers 204 and the
    row goes; the file is logged by id for the next sweep."""
    task = await a_task(team)
    url = (await upload(team["editor"], f"tasks/{task['id']}", png())).json()["url"]
    path = images_dir / URL.match(url).group(1)
    path.unlink()
    path.mkdir()  # unlink() of a directory fails
    assert (await team["editor"].delete(f"/api/tasks/{task['id']}")).status_code == 204
    assert (await db.scalars(select(ImageRow))).all() == []


async def test_promoting_with_a_missing_image_file_still_works(team, images_dir):
    """TEST-TT-071-16 verifies REQ-TT-071-16: a source file that is gone is skipped; the task keeps
    the idea's URL (a 404 like any missing image) and the promotion succeeds."""
    idea = await an_idea(team)
    url = (await upload(team["editor"], f"ideas/{idea['id']}", png())).json()["url"]
    (images_dir / URL.match(url).group(1)).unlink()
    await team["editor"].patch(f"/api/ideas/{idea['id']}", json={"body": f"![image]({url})"})
    promoted = await team["editor"].post(f"/api/ideas/{idea['id']}/promote", json={})
    assert promoted.status_code == 200, promoted.text
    [task] = promoted.json()
    assert url in task["description"]
    assert (await team["editor"].get(url)).status_code == 404
