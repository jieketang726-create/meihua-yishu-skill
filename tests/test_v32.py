"""Fictional observations in a temporary journal. No user records are opened."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from xml.etree import ElementTree
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "skills" / "meihua-yishu" / "scripts"
sys.path.insert(0, str(SCRIPTS))
import review
from cast import chart_index, existing, visual

FIRST = dict(at="2026-08-10T14:20", input={"base": "雷火丰", "moving": "初九"},
             kind="prospective", scene="identify", target="物品是折扇", prediction="yes",
             window="本次揭晓", ruling="浅色折扇，有转轴。", features=["浅色", "有转轴"])


class Drawing(unittest.TestCase):
    def test_all_rows_are_top_down_and_respect_a_locked_mutual(self):
        rows, _ = chart_index()
        lines = {r["本卦"]: r["自下爻序"] for r in rows}
        for row in rows:
            view = visual(row)
            for i, item in enumerate(view["rows"]):
                self.assertEqual(item["position"], 6-i)
                for j, col in enumerate(("本卦", "互卦", "变卦", "错卦", "综卦")):
                    self.assertEqual(item["bits"][j], str(int(lines[row[col]][5-i] == "阳")))
                self.assertEqual(item["moving"], int(row["动爻"]) == 6-i)
        orig = existing({"base": "乾", "moving": 3, "mutual": "乾"})
        self.assertIn("互·乾为天", visual(orig["chart"])["caption"])

    @unittest.skipUnless(shutil.which("node"), "Node required for cross-runtime comparison")
    def test_same_captions_rows_and_text_in_both_runtimes(self):
        code = """
const {structure}=require('./engine.cjs'),{visual}=require('./diagram.cjs');
const rows=[];
for(let a=1;a<=8;a++) for(let b=1;b<=8;b++) for(let i=1;i<=6;i++)
  rows.push(visual(structure(a,b,i)));
process.stdout.write(JSON.stringify(rows));
"""
        data = subprocess.check_output(["node", "-e", code], cwd=SCRIPTS, encoding="utf-8")
        actual = json.loads(data)
        self.assertEqual(len(actual), 384)
        for row in chart_index()[0]:
            a,b,m = (int(row[k])-1 for k in ("上卦数", "下卦数", "动爻"))
            self.assertEqual(actual[a*48+b*6+m], visual(row))

    def test_documented_chart_can_be_read_back_on_a_phone(self):
        # Exercise the existing screenshot detector, independently of font availability.
        try:
            from PIL import Image, ImageDraw
        except ImportError:
            self.skipTest("Optional Pillow is unavailable")
        from screenshot import detect
        root = ElementTree.parse(SCRIPTS.parents[2]/"docs"/"five-hexagrams.svg").getroot()
        image = Image.new("RGB", (int(root.get("width")), int(root.get("height"))), "white")
        paint = ImageDraw.Draw(image)
        for rect in root.iter("{http://www.w3.org/2000/svg}rect"):
            x,y,w,h = (int(rect.get(attr)) for attr in ("x","y","width","height"))
            paint.rectangle((x,y,x+w-1,y+h-1), fill=rect.get("fill"))
        for sample in (image, image.resize((360,205))):
            read = detect(sample)
            self.assertEqual(read["movingName"], "初九")
            self.assertEqual(read["observed"], dict(source="screenshot",base="雷火丰",moving=1,
                mutual="泽风大过",changed="雷山小过",opposite="风水涣",reversed="火山旅"))

    def test_python_cli_returns_json_or_just_the_figure(self):
        args = [sys.executable, "-B", "-X", "utf8", str(SCRIPTS/"cast.py"),
                "character", "梅", "--at", "2026-03-15T15:00"]
        packed = json.loads(subprocess.check_output(args, encoding="utf-8"))
        text = subprocess.check_output([*args, "--diagram"], encoding="utf-8").strip()
        self.assertEqual(text, packed["visual"]["caption"]+"\n"+packed["visual"]["text"])


class DetailChecks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, {"MEIHUA_REVIEW_HOME": str(Path(tmp.name) / "isolated")})
        env.start()
        self.addCleanup(env.stop)

    def start(self, data=FIRST, **changes):
        return review.store("start", data={**data, **changes}, consent=True)["id"]

    def feedback(self, key, **changes):
        data = dict(outcome="missed", actual="揭晓为浅色手帕")
        return review.store("record", key, {**data, **changes}, True)

    def test_wrong_object_can_have_a_correct_feature_without_rescuing_the_guess(self):
        key = self.start()
        first = review.store("show", key)["original"]
        result = self.feedback(key, featureChecks=["matched", "different"])
        self.assertEqual(result["category"], "different")
        self.assertEqual(result["details"]["features"], ["matched", "different"])
        totals = review.store("stats")
        self.assertEqual(totals["comparable"], 1)
        self.assertEqual(totals["categories"], {"different": 1})
        self.assertEqual(totals["details"]["features"], {"matched": 1, "different": 1})
        self.assertNotIn("浅色", json.dumps(totals, ensure_ascii=False))
        self.feedback(key, featureChecks=["unknown", "different"])
        saved = review.store("show", key)
        self.assertEqual(saved["original"], first)
        self.assertEqual(len(saved["feedback"]), 2)
        self.assertEqual(review.store("stats")["details"]["features"], {"unknown": 1, "different": 1})
        self.assertNotIn("转轴", str(review.store("compare", key, other=self.start())))

    def test_no_invented_checks_or_duplicate_claims(self):
        key = self.start()
        for bad in [[], None, "yes", ["unknown"], ["maybe", "na"], ["matched"]*3, [{}, "na"]]:
            with self.assertRaises(ValueError):
                self.feedback(key, featureChecks=bad)
        self.assertFalse(review.store("show", key)["feedback"])
        for bad in [[], "一个", [""], ["细节", " 细节 "], [None]]:
            with self.assertRaises(ValueError):
                self.start(features=bad)
        legacy = self.start({k:v for k,v in FIRST.items() if k != "features"})
        with self.assertRaises(ValueError):
            self.feedback(legacy, featureChecks=["matched"])
        self.assertEqual(self.feedback(legacy)["details"], {})

    def test_changed_scope_or_unknown_evidence_cannot_reward_a_detail(self):
        key = self.start(place="甲区")
        r = self.feedback(key, place="乙区", featureChecks=["matched", "matched"])
        self.assertEqual(r["category"], "different_scope")
        self.assertEqual(r["details"]["features"], ["unknown", "unknown"])
        self.assertEqual(self.feedback(key, place="甲区")["details"]["features"], ["unknown"]*2)

    def test_an_independent_process_can_be_checked_when_the_outcome_fails(self):
        key = self.start(dict(at="2026-08-10T14:20", input="梅", kind="prospective",
                              scene="work", target="交付", prediction="no", window="今天",
                              ruling="缺件，今天交不出", process="缺件", timing="下午送达"))
        r = self.feedback(key, actual="确认缺件，未交付", asOf="2026-08-11T00:00+08:00",
                          processCheck="matched", timingCheck="matched")
        self.assertEqual(r["category"], "matched")
        self.assertEqual(r["details"], {"process":"matched", "timing":"na"})

    def test_time_anchor_and_partial_coverage(self):
        key = self.start(scene="weather", target="雨", window="今天", mode="once")
        data = dict(outcome="met", asOf="2026-08-10T16:00+08:00", coverage="partial", actual="观察到雨")
        self.assertEqual(self.feedback(key, **data)["category"], "pending")
        self.assertEqual(self.feedback(key, **data, occurredAt="2026-08-10T06:19+00:00")["category"],
                         "different_scope")
        self.assertEqual(self.feedback(key, **data, occurredAt="2026-08-10T06:20+00:00")["category"],
                         "matched")
        key = self.start(scene="weather", window="今晚", prediction="no")
        self.assertEqual(self.feedback(key, asOf="2026-08-10T14:22+08:00")["category"], "pending")
        self.assertEqual(self.feedback(key, asOf="2026-08-11T01:00+08:00", coverage="complete")["category"],
                         "matched")
