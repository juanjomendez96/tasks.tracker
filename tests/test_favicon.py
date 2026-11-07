"""TEST-TT-062-04 verifies REQ-TT-062-04: the favicon copies hold the sizes browsers ask for.

favicon.ico has 16, 32 and 48 px PNG images and apple-touch-icon.png is 180 px, both made from
favicon.svg by scripts/make_favicon.py.
"""

import struct
import unittest
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent.parent / "frontend" / "public"
PNG = b"\x89PNG\r\n\x1a\n"


def png_size(data: bytes) -> tuple[int, int]:
    assert data.startswith(PNG)
    return struct.unpack(">II", data[16:24])


class Favicon(unittest.TestCase):
    def test_the_ico_holds_16_32_and_48_px_pngs(self):
        data = (PUBLIC / "favicon.ico").read_bytes()
        reserved, kind, count = struct.unpack("<HHH", data[:6])
        self.assertEqual((reserved, kind, count), (0, 1, 3))
        sizes = []
        for i in range(count):
            w, h, _, _, _, _, length, offset = struct.unpack("<BBBBHHII", data[6 + 16 * i : 22 + 16 * i])
            self.assertEqual(png_size(data[offset : offset + length]), (w, h))
            sizes.append(w)
        self.assertEqual(sizes, [16, 32, 48])

    def test_the_apple_touch_icon_is_180_px(self):
        self.assertEqual(png_size((PUBLIC / "apple-touch-icon.png").read_bytes()), (180, 180))

    def test_the_svg_is_the_source_and_has_no_text(self):
        svg = (PUBLIC / "favicon.svg").read_text()
        self.assertIn('viewBox="0 0 32 32"', svg)
        self.assertNotIn("<text", svg)


if __name__ == "__main__":
    unittest.main()
