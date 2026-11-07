#!/usr/bin/env python3
"""Regenerate the favicon copies from frontend/public/favicon.svg (TT-062).

Draws PNGs with `rsvg-convert` (librsvg: `brew install librsvg`) and packs 16, 32 and 48 px into
favicon.ico (an ICO of PNG images, which every current browser reads); apple-touch-icon.png is 180 px.
Run it after changing favicon.svg: `python3 scripts/make_favicon.py`.
"""

import struct
import subprocess
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent.parent / "frontend" / "public"
SOURCE = PUBLIC / "favicon.svg"
ICO_SIZES = (16, 32, 48)


def png(size: int) -> bytes:
    return subprocess.run(
        ["rsvg-convert", "-w", str(size), "-h", str(size), str(SOURCE)],
        check=True,
        capture_output=True,
    ).stdout


def ico(images: dict[int, bytes]) -> bytes:
    """An ICO file holding PNG images: a header, one directory entry per image, then the images."""
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = len(header) + 16 * len(images)
    entries, data = b"", b""
    for size, image in images.items():
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(image), offset)
        offset += len(image)
        data += image
    return header + entries + data


def main() -> None:
    (PUBLIC / "favicon.ico").write_bytes(ico({size: png(size) for size in ICO_SIZES}))
    (PUBLIC / "apple-touch-icon.png").write_bytes(png(180))


if __name__ == "__main__":
    main()
