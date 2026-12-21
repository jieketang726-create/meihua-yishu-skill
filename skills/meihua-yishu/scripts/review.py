#!/usr/bin/env python3
"""Optional private review journal. Not imported by the normal casting tools."""
import argparse
from collections import Counter
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys

from cast import cast

ROOT = Path(__file__).resolve().parents[1]
APP_ID = 0x4D4A5232
SCENES = {"general", "seat", "slot", "transaction", "reply", "application", "work",
          "lost", "system", "travel", "weather", "recognition", "marriage", "meeting"}
OUTCOMES = {"met", "missed", "late", "partial", "unknown"}
ISSUES = {"goal", "timing", "analogy", "condition", "other", "none"}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def location():
    base = os.environ.get("MEIHUA_REVIEW_HOME")
    if base and not Path(base).is_absolute():
        raise ValueError("自定义复盘目录须为绝对路径。")
    folder = Path(base) if base else Path.home() / ".local" / "share" / "meihua-yishu"
    if folder.resolve().is_relative_to(ROOT) or folder.is_symlink():
        raise ValueError("请使用技能安装目录以外的私人目录。")
    return folder / "reviews-v2.sqlite3"


def connect(path, writing, create):
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError("复盘文件无效。")
    fresh = False
    if not path.exists():
        if not create:
            return None
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        os.close(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600))
        fresh = True
    db = sqlite3.connect(path.as_uri() + ("?mode=rw" if writing else "?mode=ro"), uri=True)
    try:
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA foreign_keys=ON")
        if fresh:
            db.executescript(f"""
                BEGIN;
                PRAGMA application_id={APP_ID};
                CREATE TABLE original (id TEXT PRIMARY KEY, created TEXT NOT NULL, record TEXT NOT NULL);
                CREATE TABLE feedback (seq INTEGER PRIMARY KEY, id TEXT REFERENCES original ON DELETE CASCADE,
                                       created TEXT NOT NULL, record TEXT NOT NULL);
                CREATE INDEX by_case ON feedback(id, seq);
                CREATE TRIGGER keep_original BEFORE UPDATE ON original
                BEGIN SELECT RAISE(ABORT, 'immutable snapshot'); END;
                COMMIT;
            """)
        if db.execute("PRAGMA application_id").fetchone()[0] != APP_ID:
            raise ValueError("文件并非梅间第二版复盘库，已停止。")
        if writing:
            db.execute("PRAGMA secure_delete=ON")
        return db
    except Exception:
        db.close()
        raise


def text(data, field, optional=False):
    val = data.get(field, "")
    if not isinstance(val, str) or len(val) > 360 or (not optional and not val.strip()):
        raise ValueError("请填写简短、去标识的文字。")
    return val.strip()


def validate(data, fields):
    if not isinstance(data, dict) or data.keys() - set(fields.split()):
        raise ValueError("只接收复盘约定的字段，请去除额外信息。")


def snapshot(data):
    validate(data, "at input target window known scene prediction ruling kind basis")
    if (data.get("scene") not in SCENES or data.get("prediction") not in {"yes", "no", "unclear"}
            or data.get("kind") not in {"prospective", "retrospective"}):
        raise ValueError("请指定场景、原判方向和记录类型。")
    at = text(data, "at")
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}", at):
        raise ValueError("请使用原始北京时间 YYYY-MM-DDTHH:mm。")
    value = data.get("input")
    if isinstance(value, list) and len(value) == 3 and all(type(n) is int for n in value):
        chart = cast("numbers", [str(n) for n in value], at)
    elif isinstance(value, str) and len(value) == 1:
        chart = cast("character", [value], at)
    else:
        raise ValueError("需提供原三数数组或一个字。")
    return {"cast": chart, "scene": data["scene"], "kind": data["kind"], "prediction": data["prediction"],
            "target": text(data, "target"), "window": text(data, "window"),
            "known": text(data, "known", True), "ruling": text(data, "ruling"),
            "basis": text(data, "basis", True)}


def observation(data):
    validate(data, "outcome actual change issue")
    if data.get("outcome") not in OUTCOMES or data.get("issue", "none") not in ISSUES:
        raise ValueError("请核对结果和差异类别。")
    return {"outcome": data["outcome"], "actual": text(data, "actual"),
            "change": text(data, "change", True), "issue": data.get("issue", "none")}


def classify(first, last):
    if not last:
        return "pending"
    if last["outcome"] in {"unknown", "partial"}:
        return last["outcome"]
    if first["kind"] == "retrospective":
        return "retrospective"
    if first["prediction"] == "unclear":
        return "undecided"
    if last["change"]:
        return "changed"
    return "matched" if (first["prediction"] == "yes") == (last["outcome"] == "met") else "different"


def stats(rows):
    counts = Counter()
    groups = {}
    outcomes, issues = Counter(), Counter()
    for first, last in rows:
        kind = classify(first, last)
        counts[kind] += 1
        groups.setdefault(first["scene"], Counter())[kind] += 1
        if last:
            outcomes[last["outcome"]] += 1
            if last["issue"] != "none":
                issues[last["issue"]] += 1
    return {"total": sum(counts.values()), "comparable": counts["matched"] + counts["different"],
            "categories": counts, "byScene": groups, "observed": outcomes, "issues": issues,
            "note": "只按原目标和原时限对照。逾期按未在期内达到处理。自愿记录不能证明预测准确率。"}


def read_cases(db):
    if db is None:
        return
    for first, last in db.execute("""
        SELECT a.record, b.record FROM original a LEFT JOIN feedback b
        ON b.seq=(SELECT MAX(seq) FROM feedback WHERE id=a.id)"""):
        yield json.loads(first), json.loads(last) if last else None


def store(action, case_id=None, data=None, consent=False):
    if action not in {"start", "record", "stats", "recent", "show", "forget"}:
        raise ValueError("未知复盘操作。")
    writing = action in {"start", "record", "forget"}
    if writing and not consent:
        raise ValueError("只有用户明确同意该次操作才可写入或删除。")
    if action in {"record", "show", "forget"}:
        if not isinstance(case_id, str) or not re.fullmatch("[0-9a-f]{16}", case_id):
            raise ValueError("请给出本条复盘的编号。")
    elif case_id is not None:
        raise ValueError("本操作不接受编号。")
    record = snapshot(data) if action == "start" else observation(data) if action == "record" else None
    db = connect(location(), writing, action == "start")
    if db is None:
        if action == "stats":
            return stats([])
        if action == "recent":
            return []
        raise ValueError("没有找到这条复盘。")
    with closing(db), db:
        if action == "stats":
            return stats(read_cases(db))
        if action == "recent":
            return [{"id": key, "at": json.loads(body)["cast"]["clock"]["beijing"],
                     "scene": json.loads(body)["scene"]} for key, body in
                    db.execute("SELECT id,record FROM original ORDER BY rowid DESC LIMIT 20")]
        if writing:
            db.execute("BEGIN IMMEDIATE")
        if action == "start":
            key = secrets.token_hex(8)
            db.execute("INSERT INTO original VALUES (?,?,?)", (key, now(), json.dumps(record, ensure_ascii=False)))
            return {"id": key, "saved": True}
        first = db.execute("SELECT created,record FROM original WHERE id=?", (case_id,)).fetchone()
        if first is None:
            raise ValueError("没有找到这条复盘。")
        if action == "forget":
            db.execute("DELETE FROM original WHERE id=?", (case_id,))
            return {"id": case_id, "removed": True}
        if action == "record":
            db.execute("INSERT INTO feedback(id,created,record) VALUES (?,?,?)",
                       (case_id, now(), json.dumps(record, ensure_ascii=False)))
            return {"id": case_id, "category": classify(json.loads(first[1]), record)}
        history = [{"created": ts, "record": json.loads(body)} for ts, body in
                   db.execute("SELECT created,record FROM feedback WHERE id=? ORDER BY seq", (case_id,))]
        return {"id": case_id, "created": first[0], "original": json.loads(first[1]), "feedback": history}


def main():
    parser = argparse.ArgumentParser(description="梅间自愿复盘。文本只从标准输入读取。", allow_abbrev=False)
    parser.add_argument("action", choices=("start", "record", "show", "stats", "recent", "forget"))
    parser.add_argument("--id")
    parser.add_argument("--consent", action="store_true", help="用户已明确同意本次写入或删除")
    args = parser.parse_args()
    payload = None
    if args.action in {"start", "record"} and args.consent:
        raw = sys.stdin.buffer.read(16385)
        if len(raw) > 16384:
            raise ValueError("复盘数据过长。")
        payload = json.loads(raw.decode("utf-8-sig"))
    print(json.dumps(store(args.action, args.id, payload, args.consent), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (json.JSONDecodeError, UnicodeError, TypeError, RecursionError):
        sys.exit("请通过标准输入提供有效的 UTF-8 JSON。")
    except (sqlite3.Error, OSError, KeyError):
        sys.exit("无法访问私人复盘库或排盘资料，请检查目录和安装。")
    except ValueError as error:
        sys.exit(str(error))
