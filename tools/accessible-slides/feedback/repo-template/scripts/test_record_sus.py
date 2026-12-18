# SPDX-License-Identifier: GPL-3.0-or-later
"""Tests for record_sus.py. Run: python3 -m unittest discover -s scripts"""

import csv
import datetime as dt
import importlib
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

GOOD = {"answers": [4, 2, 4, 1, 4, 2, 5, 1, 4, 2], "appVersion": "1.0.9", "build": "10", "comment": ""}


class RecordSUSTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        os.environ["SUS_DATA_DIR"] = self.dir.name
        os.environ["SUS_DAILY_CAP"] = "3"
        sys.path.insert(0, str(Path(__file__).parent))
        import record_sus
        self.sus = importlib.reload(record_sus)

    def tearDown(self):
        self.dir.cleanup()

    def test_scoring_matches_brooke(self):
        self.assertEqual(self.sus.sus_score([5, 1] * 5), 100.0)
        self.assertEqual(self.sus.sus_score([1, 5] * 5), 0.0)
        self.assertEqual(self.sus.sus_score([3] * 10), 50.0)
        self.assertEqual(self.sus.sus_score(GOOD["answers"]), 82.5)  # (16 + 17) × 2.5

    def test_rejects_bad_payloads(self):
        bad = [
            {**GOOD, "ip": "1.2.3.4"},
            {**GOOD, "answers": [1] * 9},
            {**GOOD, "answers": [True] * 10},
            {**GOOD, "answers": [6] * 10},
            {**GOOD, "appVersion": "macOS 27"},
            {**GOOD, "build": "10a"},
            {**GOOD, "comment": "x" * 2001},
        ]
        for payload in bad:
            with self.assertRaises(self.sus.InvalidPayload):
                self.sus.validate(payload)

    def test_record_rebuild_and_cap(self):
        day = dt.date(2026, 12, 18)
        self.sus.record(json.dumps(GOOD), "101", day)
        self.sus.record(json.dumps({**GOOD, "answers": [3] * 10, "appVersion": "1.0.10",
                                    "comment": "=HYPERLINK(\"x\")\x07"}), "102", day)
        self.sus.record(json.dumps(GOOD), "101", day)  # retry: no duplicate
        self.sus.record(json.dumps(GOOD), "103", day)
        self.assertIsNone(self.sus.record(json.dumps(GOOD), "104", day))  # cap of 3
        rows, summary = self.sus.rebuild()
        self.assertEqual(len(rows), 3)
        self.assertAlmostEqual(summary["mean"], (82.5 + 50 + 82.5) / 3)
        self.assertEqual(list(summary["by_version"]), ["1.0.9", "1.0.10"])

        saved = json.loads((Path(self.dir.name) / "responses" / "2026-12-18-101.json").read_text())
        self.assertEqual(set(saved), {"date", "answers", "appVersion", "build", "comment"})

        with open(Path(self.dir.name) / "sus-responses.csv", encoding="utf-8") as handle:
            table = list(csv.reader(handle))
        self.assertEqual(table[2][-1], "'=HYPERLINK(\"x\")")  # not a formula, bell removed
        self.assertEqual(table[1][-2], "82.5")

        from openpyxl import load_workbook
        book = load_workbook(Path(self.dir.name) / "sus-responses.xlsx")
        sheet = book["Responses"]
        self.assertTrue(str(sheet["O2"].value).startswith("=IF(COUNT(E2:N2)=10"))
        self.assertEqual(sheet["P3"].data_type, "s")
        self.assertEqual(sheet["P3"].value, "=HYPERLINK(\"x\")")
        self.assertIn("1.0.10", [c.value for c in book["Summary"]["A"]])
        self.assertIn("Mean SUS score: **71.7**", (Path(self.dir.name) / "SUMMARY.md").read_text())


if __name__ == "__main__":
    unittest.main()
