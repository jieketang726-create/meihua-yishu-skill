"""Tests use portable notes and artificial pages. No personal source directory."""
import contextlib
import csv
import hashlib
import importlib.util
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/meihua-yishu"


def module(key):
    spec = importlib.util.spec_from_file_location(key, SKILL/"scripts"/(key+".py"))
    obj = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(obj)
    return obj


cast = module("cast")
readers = module("readers")
corpus = module("corpus")


class Readers(unittest.TestCase):
    def test_python_fallback_checks_table(self):
        with (cast.DATA/"charts.csv").open(encoding="utf8") as stream:
            charts = list(csv.DictReader(stream))
        self.assertEqual(len(charts), 384)
        for chart in charts:
            items = cast.learning(chart)["items"]
            z = cast.zhiji(chart)
            self.assertEqual(z["moving"]["name"], cast.line_name(chart))
            self.assertEqual(z["moving"]["position"], int(chart["动爻"]))
            self.assertIn("？", z["moving"]["check"])
            self.assertEqual(len(items), 5)
            self.assertEqual([row["name"] for row in items], [chart[k] for k in ("本卦", "互卦", "变卦", "错卦", "综卦")])
            self.assertEqual(items[0]["moving"]["name"], cast.line_name(chart))
            self.assertEqual(sum("moving" in x for x in items), 1)
        with tempfile.TemporaryDirectory() as temp, patch.object(cast, "DATA", Path(temp)):
            f = Path(temp)/"readers.tsv"
            self.assertEqual(cast.learning(charts[0])["items"], [])
            self.assertEqual(cast.zhiji(charts[0])["missing"], ["zhiji"])
            f.write_text("顺序错误", encoding="utf8")
            self.assertEqual(cast.learning(charts[0])["missing"], ["readers"])
        raw = subprocess.check_output([sys.executable, "-B", "-X", "utf8", str(SKILL/"scripts/cast.py"),
                                       "existing", "雷火丰", "初九"])
        self.assertEqual(json.loads(raw)["learning"]["items"][0]["moving"]["page"], 246)

    def test_split_and_locate(self):
        text = "".join(f"<!-- PDF页{n}·{s}页 -->{n}{s}" for n in range(1,98)
                       for s in "左右" if (n,s)!=(2,"右"))
        pages, locate = readers.split_pages("GL", text)
        self.assertEqual(len(pages), 193)
        self.assertEqual(locate(text.index("51右")), "51右")
        self.assertEqual(locate(text.index("97右")), "97右")
        with self.assertRaises(ValueError):
            readers.split_pages("GL", text.replace("51·右页", "52·右页"))
        text = "".join("<!-- PDF页"+("8–9（合排）" if n==8 else str(n))+" -->文" for n in range(1,292) if n!=9)
        pages, _ = readers.split_pages("JJ", text)
        self.assertEqual(len(pages), 290)
        self.assertEqual(pages[7][1:3], (8,9))

    def test_no_implicit_overwrite_or_other_edition(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            db = root/"safe.sqlite"
            for file, _ in readers.EDITIONS.values():
                (root/file).write_text("错版", encoding="utf8")
            with self.assertRaisesRegex(ValueError, "版本不匹配"):
                readers.build(root, db)
            self.assertFalse(db.exists())
            pages = [("JJ",8,9,"","目录"),("GL",17,17,"左","图形"),("GL",17,17,"右","图形")]
            zhu = {55:("雷火丰","244","245","246","247","248","249","249","249")}
            data = pages, zhu, {55:"17左"}, {111:"66右"}
            with patch.object(readers,"parse",return_value=data), patch.object(readers,"verify_cards"):
                self.assertEqual(readers.build(root,None)["status"],"verified")
                self.assertFalse(db.exists())
                self.assertEqual(readers.build(root,db)["status"],"created")
                initial = hashlib.sha256(db.read_bytes()).digest()
                self.assertEqual(readers.build(root,db)["status"],"unchanged")
                self.assertEqual(corpus.entry(db,"jj-55-1")["locator"],"246")
                self.assertEqual(corpus.entry(db,"GL-070")["status"],"缺页")
                self.assertIsNone(corpus.entry(db,"GL-071")["locator"])
                self.assertEqual(corpus.entry(db,"GL-069")["status"],"残篇")
                self.assertEqual(corpus.entry(db,"GL-111")["locator"],"66右")
                self.assertEqual(corpus.pages(db,"目录","JJ",1,False)["matches"][0]["end_page"],9)
                sides = corpus.pages(db,"图形","GL",5,False)["matches"]
                self.assertEqual([r["leaf"] for r in sides],["左","右"])
                self.assertEqual(initial,hashlib.sha256(db.read_bytes()).digest())
                other = root/"other.sqlite"
                with contextlib.closing(sqlite3.connect(other)) as con:
                    con.execute("CREATE TABLE existing(x)")
                before = other.read_bytes()
                with self.assertRaisesRegex(ValueError, "未覆盖"):
                    readers.build(root,other)
                self.assertEqual(other.read_bytes(),before)


if __name__ == "__main__":
    unittest.main()
