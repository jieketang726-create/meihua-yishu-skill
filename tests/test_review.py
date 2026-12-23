"""Use synthetic samples inside a fresh, isolated private directory on every run."""
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "skills" / "meihua-yishu" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import review
from cast import cast


SAMPLE = dict(at="2026-05-19T15:00", input="梅", scene="application",
              target="收到活动确认", window="本周内", known="已提交", prediction="no",
              ruling="本周内偏难。", basis="中途有制。", kind="prospective")


class Journal(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        recorded = patch.object(review, "now", return_value="2026-06-15T04:00:00+00:00")
        recorded.start()
        self.addCleanup(recorded.stop)
        env = patch.dict(os.environ, {"MEIHUA_REVIEW_HOME": str(Path(tmp.name) / "journal")})
        env.start()
        self.addCleanup(env.stop)
        self.path = review.location()

    def start(self, **updates):
        return review.store("start", data={**SAMPLE, **updates}, consent=True)["id"]

    def record(self, key, outcome, **updates):
        payload = {"outcome": outcome, "actual": "模拟反馈", **updates}
        return review.store("record", key, payload, True)["category"]

    def test_no_recording_without_consent_no_read_side_effects(self):
        for action in ("start", "record", "forget"):
            with self.assertRaises(ValueError):
                review.store(action, data=SAMPLE)
        self.assertEqual(review.store("stats")["total"], 0)
        self.assertEqual(review.store("recent"), [])
        self.assertFalse(self.path.parent.exists())
        for changes in ({"email": "extra"}, {"scene": "none"}, {"input": [True, 1, 1]},
                        {"input": "梅字"}, {"input": [1, 2]}, {"target": " "}, {"at": "bad"}):
            with self.assertRaises(ValueError):
                self.start(**changes)
        self.assertFalse(self.path.exists())

    def test_original_is_immutable_feedback_append_only(self):
        key = self.start()
        before = review.store("show", key)["original"]
        self.assertEqual(before["cast"]["movingName"], "六二")
        self.assertEqual(before["cast"]["chart"]["本卦"], "雷山小过")
        self.assertEqual(self.record(key, "unknown"), "unknown")
        self.assertEqual(self.record(key, "met", issue="timing"), "different")
        after = review.store("show", key)
        self.assertEqual(before, after["original"])
        self.assertEqual(len(after["feedback"]), 2)
        self.assertEqual(review.store("stats")["comparable"], 1)
        self.assertEqual(review.store("stats")["issues"], {"timing": 1})
        with self.assertRaises(ValueError):
            self.record(key, "met", prediction="yes")
        db = sqlite3.connect(self.path)
        try:
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("UPDATE original SET record='{}'")
        finally:
            db.close()

    def test_categories_respect_the_original_deadline(self):
        self.start()
        for result, params, expected in (
            ("late", {}, "matched"), ("late", {"prediction": "yes"}, "different"),
            ("partial", {}, "partial"), ("unknown", {}, "unknown"),
            ("missed", {"kind": "retrospective"}, "retrospective"),
            ("missed", {"prediction": "unclear"}, "undecided"),
            ("met", {"prediction": "yes"}, "matched"),
        ):
            self.assertEqual(self.record(self.start(**params), result), expected)
        self.assertEqual(self.record(self.start(), "missed", change="临时取消活动"), "changed")
        report = review.store("stats")
        self.assertEqual(report["total"], 9)
        self.assertEqual(report["comparable"], 3)
        self.assertEqual(report["categories"]["matched"], 2)
        self.assertEqual(report["observed"]["late"], 2)
        self.assertEqual(report["byScene"]["application"]["pending"], 1)
        self.assertNotIn(SAMPLE["target"], json.dumps(report, ensure_ascii=False))

    def test_forget_deletes_only_requested_case(self):
        first, second = self.start(), self.start(input=[6, 3, 5])
        self.record(first, "missed")
        with self.assertRaises(ValueError):
            review.store("forget", first)
        review.store("forget", first, consent=True)
        self.assertEqual(review.store("recent"), [{"id": second, "at": SAMPLE["at"], "scene": "application"}])
        self.assertEqual(review.store("stats")["total"], 1)
        self.assertEqual(review.store("show", second)["original"]["cast"]["input"], [6, 3, 5])
        with self.assertRaises(ValueError):
            review.store("show", first)
        with self.assertRaises(ValueError):
            review.store("show", "invalid")
        db = sqlite3.connect(self.path)
        try:
            self.assertEqual(db.execute("SELECT count(*) FROM feedback").fetchone()[0], 0)
        finally:
            db.close()

    def test_protects_unrelated_files_and_install_directory(self):
        self.path.parent.mkdir()
        self.path.write_bytes(b"not a journal")
        with self.assertRaises((ValueError, sqlite3.Error)):
            self.start()
        self.assertEqual(self.path.read_bytes(), b"not a journal")
        with patch.dict(os.environ, {"MEIHUA_REVIEW_HOME": str(SCRIPTS)}):
            with self.assertRaises(ValueError):
                self.start()

    def test_cli_stdin_and_restricted_outputs(self):
        def run(*args, data=None):
            return subprocess.run([sys.executable, "-B", "-X", "utf8", str(SCRIPTS / "review.py"), *args],
                                  input=json.dumps(data, ensure_ascii=False).encode(),
                                  capture_output=True, check=False)
        self.assertNotEqual(run("start", data=SAMPLE).returncode, 0)
        result = run("start", "--consent", data=SAMPLE)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn(SAMPLE["ruling"].encode(), result.stdout)
        key = json.loads(result.stdout)["id"]
        result = run("record", "--id", key, "--consent", data={"actual": "没收到", "outcome": "missed"})
        self.assertEqual(json.loads(result.stdout)["category"], "matched")
        self.assertNotIn(SAMPLE["ruling"].encode(), run("recent").stdout)
        self.assertEqual(json.loads(run("stats").stdout)["comparable"], 1)


class CastParity(unittest.TestCase):
    def test_python_matches_fixed_fixtures_and_line_names(self):
        fixtures = json.loads((SCRIPTS.parent / "references/data/fixtures.json").read_text("utf-8"))
        for sample in fixtures["examples"]:
            value = sample["input"]
            is_numbers = isinstance(value, list)
            got = cast("numbers" if is_numbers else "character",
                       list(map(str, value)) if is_numbers else [value], sample["at"])
            self.assertEqual([got["chart"][n] for n in ("本卦", "互卦", "变卦", "错卦", "综卦")], sample["names"])
            self.assertEqual(got["sums"], sample["sums"])
            self.assertEqual(got["skillVersion"], "3.3.0")
            self.assertEqual(int(got["chart"]["动爻"]), sample["movingLine"])
        self.assertEqual(cast("numbers", ["1", "1", "8"], "2026-12-21T01:00")["movingName"], "上九")


if __name__ == "__main__":
    unittest.main()
