"""TEST-TT-056-27 verifies REQ-TT-056-27: the rules editor lists exactly the server's 19 rules.

The editor's labels live in frontend/src/lib/columnRules.ts; the rules themselves in `RULES` of
backend/app/services/column_rules.py. Both must name the same ids, in the same order.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SERVICE = ROOT / "backend" / "app" / "services" / "column_rules.py"
EDITOR = ROOT / "frontend" / "src" / "lib" / "columnRules.ts"


def server_ids() -> list[str]:
    table = SERVICE.read_text().split("RULES: dict[str, Rule] = {", 1)[1].split("\n}", 1)[0]
    return re.findall(r'^\s+"([a-z_]+)": Rule\(', table, flags=re.M)


def editor_ids() -> list[str]:
    table = EDITOR.read_text().split("COLUMN_RULES: RuleInfo[] = [", 1)[1].split("\n];", 1)[0]
    return re.findall(r'\{ id: "([a-z_]+)"', table)


class ColumnRuleIds(unittest.TestCase):
    def test_the_editor_and_the_server_list_the_same_rules(self):
        self.assertEqual(len(server_ids()), 19)
        self.assertEqual(editor_ids(), server_ids())


if __name__ == "__main__":
    unittest.main()
