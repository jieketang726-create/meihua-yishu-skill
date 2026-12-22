"""Exercise v3.1 observations using fictional, isolated events only."""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills" / "meihua-yishu" / "scripts"))
import review

SAMPLE = dict(at="2026-05-31T18:00", input=[6, 3, 5], scene="weather", kind="prospective",
              target="校园降雨", window="明天", prediction="yes", ruling="有短雨", timing="十分钟内", place="甲区")
NOON = "2026-06-01T12:00+08:00"
END = "2026-06-02T00:00+08:00"


class ScopedReview(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, {"MEIHUA_REVIEW_HOME": str(Path(tmp.name) / "test")})
        env.start()
        self.addCleanup(env.stop)

    def start(self, **updates):
        return review.store("start", data={**SAMPLE, **updates}, consent=True)["id"]

    def feedback(self, key, **updates):
        data = dict(outcome="missed", actual="合成实况", place="甲区", asOf=END)
        return review.store("record", key, {**data, **updates}, True)

    def test_no_rain_is_not_short_rain(self):
        key = self.start()
        original = review.store("show", key)["original"]
        self.assertEqual(original["end"], END)
        self.assertEqual(self.feedback(key, asOf=NOON)["category"], "pending")
        self.assertEqual(self.feedback(key, coverage="partial")["category"], "pending")
        self.assertEqual(self.feedback(key, place="乙区")["category"], "different_scope")
        self.assertEqual(review.store("stats")["comparable"], 0)
        result = self.feedback(key, timingCheck="matched")
        self.assertEqual(result["category"], "different")
        self.assertEqual(result["details"], {"timing": "na"})
        self.assertEqual(review.store("stats")["details"]["timing"], {"na": 1})
        self.assertEqual(original, review.store("show", key)["original"])
        self.assertEqual(self.feedback(self.start(prediction="no"), asOf=NOON)["category"], "pending")

    def test_missing_area_or_detail_cannot_be_filled_in_from_a_result(self):
        key = self.start()
        self.assertEqual(review.store("record", key, dict(outcome="met", actual="下了", asOf=END),
                                      consent=True)["category"], "unknown")
        with self.assertRaises(ValueError):
            self.feedback(key, processCheck="matched")
        self.assertEqual(self.feedback(key, outcome="met", timingCheck="different")["details"],
                         {"timing": "different"})

    def test_ride_and_counterfactual_are_separate(self):
        trip = dict(scene="seat", window="回程", target="坐到座位", process="有人腾出座位",
                    ruling="途中坐到", timing="后半程")
        key = self.start(**trip, path="journey")
        got = self.feedback(key, path="next", outcome="met", processCheck="different")
        self.assertEqual(got["category"], "matched")
        self.assertEqual(got["details"], {"process": "different", "timing": "unknown"})
        first = self.start(**trip, path="onboard")
        alt = self.feedback(first, path="next", outcome="met", processCheck="matched")
        self.assertEqual(alt["category"], "changed")
        self.assertEqual(alt["details"]["process"], "unknown")
        self.assertEqual(review.store("stats")["comparable"], 1)

    def test_exact_instants_offsets_and_coverage(self):
        key = self.start(start="2026-06-01T00:00+08:00", end=END)
        self.assertEqual(self.feedback(key, outcome="met", occurredAt="2026-06-01T00:00+00:00",
                                       asOf=NOON)["category"], "matched")
        self.assertEqual(self.feedback(key, outcome="met", occurredAt=END)["category"], "different_scope")
        self.assertEqual(self.feedback(key, outcome="met",
                                       occurredAt="2026-05-31T14:00+00:00")["category"], "different_scope")
        self.assertEqual(self.feedback(key, outcome="late", occurredAt=END)["category"], "different")
        self.assertEqual(self.feedback(key, outcome="late", occurredAt=END)["details"]["timing"], "different")
        self.assertEqual(self.feedback(self.start(mode="continuous"), outcome="met", asOf=NOON)["category"], "pending")
        self.assertEqual(self.feedback(self.start(mode="final"), outcome="met", asOf=NOON)["category"], "pending")
        self.assertEqual(self.feedback(key, asOf="2026-05-31T22:05+08:00")["category"], "pending")

    def test_compare_resolved_dates_and_locations_preserves_prose_privacy(self):
        key = self.start(window="今天")
        next_day = self.start(window="今天", at="2026-06-01T09:00")
        different = self.start(window="今天", place="乙区")
        month = self.start(window="本月")
        same = self.start(window="这个月", at="2026-05-23T13:00")
        self.assertEqual(review.store("compare", key, other=next_day)["differentFields"], ["window"])
        result = review.store("compare", key, other=different)
        self.assertEqual(result["differentFields"], ["place"])
        self.assertNotIn("甲区", str(result))
        self.assertEqual(review.store("compare", month, other=same)["status"], "consistent")
        self.assertNotIn("甲区", str(review.store("stats")))

    def test_invalid_ranges_and_legacy_records(self):
        for data in [dict(start=END, end=NOON), dict(end="2026-02-30T10:30+08:00"),
                     dict(end="2026-01-02T08:10"), dict(mode="bad"), dict(path="compare"),
                     dict(place="甲路9号")]:
            with self.assertRaises(ValueError):
                self.start(**data)
        key = self.start()
        for data in [dict(coverage="bad"), dict(asOf="today"), dict(timingCheck="maybe"),
                     dict(occurredAt=END), dict(outcome="met", asOf=NOON, occurredAt=END)]:
            with self.assertRaises(ValueError):
                self.feedback(key, **data)
        first = dict(prediction="yes", kind="prospective", scene="general", cast=dict(method="numbers"))
        last = dict(outcome="met", actual="收到", issue="none", change="")
        self.assertEqual(review.stats([(first, last)])["comparable"], 1)
        self.assertEqual(review.facets(first, last, "matched"), {})
