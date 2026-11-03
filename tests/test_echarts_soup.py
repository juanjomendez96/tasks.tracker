"""TEST-TT-009-19 verifies REQ-TT-009-19: ECharts is pinned and imported module by module."""

import json
import re
import unittest
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "frontend" / "src"
CHART_MODULE = SRC / "features" / "analytics" / "echarts.ts"
ALLOWED = {"echarts/core", "echarts/charts", "echarts/components", "echarts/renderers"}
IMPORT = re.compile(r"""(?:from|import)\s*\(?\s*["'](echarts[^"']*)["']""")


class EchartsSoup(unittest.TestCase):
    def test_version_is_an_exact_pin_at_least_two_weeks_old(self):
        package = json.loads((ROOT / "frontend" / "package.json").read_text())
        version = package["dependencies"]["echarts"]
        self.assertRegex(version, r"^\d+\.\d+\.\d+$")  # no ^, ~ or range
        lock = json.loads((ROOT / "frontend" / "package-lock.json").read_text())
        self.assertEqual(lock["packages"]["node_modules/echarts"]["version"], version)
        # 6.1.0 was published on 2026-05-19; a newer pin must be re-checked against the rule
        released = {"6.1.0": date(2026, 5, 19)}
        self.assertIn(version, released, "record the release date of the new version here")
        self.assertGreaterEqual((date.today() - released[version]).days, 14)

    def test_only_the_chart_module_imports_echarts_and_only_the_listed_parts(self):
        found = {}
        for path in SRC.rglob("*.ts*"):
            for name in IMPORT.findall(path.read_text()):
                found.setdefault(path, set()).add(name)
        self.assertEqual(set(found), {CHART_MODULE}, "only features/analytics/echarts.ts imports")
        self.assertLessEqual(found[CHART_MODULE], ALLOWED)  # never the full "echarts" entry point

    def test_the_chart_module_registers_what_the_page_draws(self):
        text = CHART_MODULE.read_text()
        for part in (
            "LineChart",
            "BarChart",
            "PieChart",
            "CustomChart",
            "ScatterChart",  # TT-018: cycle time per task
            "MarkLineComponent",  # TT-018: its median and p85 lines
            "GridComponent",
            "TooltipComponent",
            "LegendComponent",
            "CanvasRenderer",
        ):
            self.assertIn(part, text)


if __name__ == "__main__":
    unittest.main()
