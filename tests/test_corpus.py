"""Use only synthetic records. Tests never open the operator's book corpus."""
import contextlib
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
TOOL = ROOT / "skills/meihua-yishu/scripts/corpus.py"


class CastFallbackTest(unittest.TestCase):
    def test_all_examples(self):
        spec = importlib.util.spec_from_file_location("cast", TOOL.with_name("cast.py"))
        module = importlib.util.module_from_spec(spec)
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
        examples = json.loads((module.DATA/"fixtures.json").read_text(encoding="utf8"))
        for case in examples["examples"]:
            item = case["input"]
            data = (module.cast("numbers", list(map(str,item)),case["at"]) if isinstance(item,list)
                    else module.cast("character",[item],case["at"]))
            chart = data["chart"]
            self.assertEqual(data["sums"],case["sums"])
            self.assertEqual(data["clock"]["hourBranch"],case["hourBranch"])
            self.assertEqual([chart[k] for k in ("本卦","互卦","变卦","错卦","综卦")],case["names"])
            self.assertEqual(int(chart["动爻"]),case["movingLine"])
            self.assertEqual(chart["体用"],case["relation"])
        for method, args in [("numbers",["2","3"]),("character",["🍃"]),("now",[])]:
            with self.assertRaises(ValueError):
                module.cast(method,args)


class LocalBooksTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.home = Path(folder.name)
        self.db = self.home / "带 空格 #1.sqlite"
        self.env = os.environ.copy()
        for key in ("MEIHUA_CORPUS_DB", "HOMEDRIVE", "HOMEPATH"):
            self.env.pop(key, None)
        self.env.update(HOME=str(self.home), USERPROFILE=str(self.home))
        with contextlib.closing(sqlite3.connect(self.db)) as connection:
            connection.execute("CREATE TABLE pages(source_id TEXT, pdf_page INTEGER, full_text TEXT)")
            connection.executemany(
                "INSERT INTO pages VALUES (?,?,?)",
                [("one", 1, "前 言 天\n时 择 日"), ("two", 2, "示例 天时"), ("two", 3, None)]
            )
            connection.commit()

    def invoke(self, *args, ok=True):
        proc = subprocess.run([sys.executable, "-X", "utf8", str(TOOL), *args], cwd=self.home,
                              env=self.env, capture_output=True, text=True, encoding="utf-8")
        if ok:
            self.assertEqual(proc.returncode, 0, proc.stderr)
            return json.loads(proc.stdout)
        self.assertNotEqual(proc.returncode, 0)
        self.assertNotIn("Traceback", proc.stderr)
        self.assertNotIn(str(self.home), proc.stderr)
        return proc.stderr

    def test_read_only(self):
        snapshot = self.db.read_bytes()
        self.assertEqual(self.invoke("--db", self.db, "--stats"),
                         {"pages": 3, "sources": 2, "pages_with_text": 2})
        result = self.invoke("--db", self.db, "天时", "--limit", "1")
        self.assertEqual(result["status"], "unreviewed")
        self.assertEqual(result["matches"], [{"source_id": "one", "pdf_page": 1}])
        result = self.invoke("--db", self.db, "天时", "--source", "two", "--snippet")
        self.assertEqual(result["matches"][0]["unverified_snippet"], "示例天时")
        self.assertEqual(self.invoke("--db", self.db, "%")["matches"], [])
        self.assertEqual(self.db.read_bytes(), snapshot)
        self.assertEqual(list(self.home.iterdir()), [self.db])

    def test_no_fallback_to_personal_files(self):
        self.assertIn("未设置", self.invoke("--stats", ok=False))
        self.invoke("--db", self.db, "天时", "--limit", "11", ok=False)
        self.invoke("--db", self.db, "天时", "--source", "unlisted", ok=False)
        missing = self.home / "absent.sqlite"
        self.invoke("--db", missing, "--stats", ok=False)
        self.assertFalse(missing.exists())
        self.env["MEIHUA_CORPUS_DB"] = str(self.db)
        self.assertEqual(self.invoke("--stats")["sources"], 2)

    def test_optional_path_and_edition_check(self):
        conf = self.home / ".config/meihua-yishu/corpus.json"
        conf.parent.mkdir(parents=True)
        book = self.home / "local.pdf"
        book.write_bytes(b"synthetic data for digest test")
        digest = hashlib.sha256(book.read_bytes()).hexdigest()
        conf.write_text(json.dumps({"db": str(self.db), "books": {
            "one": {"path": str(book), "sha256": digest}
        }}), encoding="utf-8")
        self.assertTrue(self.invoke("--locate", "one")["digest_checked"])
        self.assertEqual(self.invoke("--stats")["pages"], 3)
        book.write_bytes(b"another edition")
        self.assertIn("指纹", self.invoke("--locate", "one", ok=False))


if __name__ == "__main__":
    unittest.main()
