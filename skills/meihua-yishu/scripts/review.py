#!/usr/bin/env python3
"""Optional private review journal. Not imported by the normal casting tools."""
import argparse
from collections import Counter
from contextlib import closing
from datetime import datetime, timezone, timedelta
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys

from cast import cast, existing

ROOT = Path(__file__).resolve().parents[1]
APP_ID = 0x4D4A5232
SCENES = {"general", "seat", "slot", "transaction", "reply", "application", "work",
          "lost", "system", "travel", "weather", "recognition", "marriage", "meeting", "identify", "locate"}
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
            raise ValueError("文件并非兼容的梅间复盘库，已停止。")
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


# v3.1 stores optional metadata inside the existing JSON records. Never promote
# legacy prose to a verified, time-stamped observation during a read.
PATHS = {"first", "onboard", "next", "journey"}
CHECKS = {"matched", "different", "unknown", "na"}


def moment(value):
    if not isinstance(value, str) or not re.fullmatch(
            r"\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00)", value):
        raise ValueError("复盘时间须含日期和 UTC 时差，如 2026-06-01T18:00+08:00。")
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        raise ValueError("复盘日期或时间无效。") from None


def scope_fields(data):
    fields = {}
    if "place" in data:
        label = text(data, "place")
        if not re.fullmatch(r"[a-zA-Z\u3400-\u9fff·-]{1,16}", label):
            raise ValueError("地点仅填写去标识的区域代称，如甲区。")
        fields["place"] = label
    if "path" in data:
        if data["path"] not in PATHS:
            raise ValueError("请核对原问涉及的班次。")
        fields["path"] = data["path"]
    return fields


def shorthand(window, chart):
    # Resolve only unambiguous calendar words. Pass start/end for other periods.
    stamp = (chart.get("clock") or {}).get("beijing")
    if not stamp:
        return {}
    today = moment(stamp + "+08:00").replace(hour=0, minute=0)
    if window in {"今天", "今日", "明日", "明天", "后天"}:
        start = today + timedelta(days={"明天": 1, "明日": 1, "后天": 2}.get(window, 0))
        end = start + timedelta(days=1)
    elif window in {"这个月", "本月", "本月内", "月底前", "本月底前", "这个月底前"}:
        start = today.replace(day=1)
        end = (start + timedelta(days=32)).replace(day=1)
    elif window in {"本周", "这周", "本周内", "这周内", "下周"}:
        start = today - timedelta(days=today.weekday()) + timedelta(days=7 if window == "下周" else 0)
        end = start + timedelta(days=7)
    else:
        return {}
    return {k: v.isoformat(timespec="minutes") for k, v in (("start", start), ("end", end))}


def period(data, chart):
    if "start" not in data and "end" not in data:
        return shorthand(text(data, "window"), chart)
    end = text(data, "end")
    finish = moment(end)
    if "start" not in data:
        return {"end": end}
    start = text(data, "start")
    if moment(start) >= finish:
        raise ValueError("截止时间须晚于起点。")
    return {"start": start, "end": end}


def facets(first, last, category):
    # Only evaluate details actually forecast before feedback. Do not count
    # a non-event as a short event, or use the result as its own explanation.
    result = {}
    for key in ("process", "timing"):
        if key not in first:
            continue
        check = (last or {}).get(key + "Check", "unknown")
        if category not in {"matched", "different"}:
            check = "unknown"
        elif last["outcome"] == "missed" and (key == "timing" or key + "Check" not in last):
            check = "na"
        elif key == "timing" and last["outcome"] == "late":
            check = "different"
        result[key] = check
    if "features" in first:
        unknown = ["unknown"] * len(first["features"])
        result["features"] = (last.get("featureChecks", unknown)
                              if category in {"matched", "different"} else unknown)
    return result


def check_scope(first, last):
    if last.get("change"):
        return "changed"
    if first.get("place"):
        if not last.get("place"):
            return "unknown"
        if first["place"] != last["place"]:
            return "different_scope"
    if first.get("path") and first["path"] != "journey":
        if not last.get("path"):
            return "unknown"
        if first["path"] != last["path"]:
            return "changed"
    occurred = moment(last["occurredAt"]) if "occurredAt" in last else None
    seen = moment(last["asOf"]) if "asOf" in last else None
    stamp = (first.get("cast", {}).get("clock") or {}).get("beijing")
    anchor = moment(stamp + "+08:00") if stamp else None
    if occurred and anchor and occurred < anchor:
        return "different_scope"
    if seen and anchor and seen < anchor:
        return "pending"
    witnessed = (first.get("mode") == "once" and last["outcome"] == "met"
                 and occurred is not None and seen is not None and occurred <= seen)
    if last.get("coverage") == "partial" and not witnessed:
        return "pending"
    if "end" not in first:
        if (re.search(r"[今明后][早晚]|凌晨|清晨|上午|下午|傍晚|晚上|夜间", first.get("window", ""))
                and last.get("coverage") != "complete"
                and (last["outcome"] != "met" or first.get("mode") in {"continuous", "final"})):
            return "pending"
        return None
    end = moment(first["end"])
    start = moment(first["start"]) if "start" in first else None
    if seen is None:
        return "unknown"
    if start and seen < start:
        return "pending"
    if occurred:
        if start and occurred < start:
            return "different_scope"
        if (occurred >= end) != (last["outcome"] == "late"):
            return "different_scope"
    if seen < end and (last["outcome"] != "met" or first.get("mode") in {"continuous", "final"}):
        return "pending"
    return None


def snapshot(data):
    validate(data, "at input target window known scene prediction ruling kind basis monthBranch dayBranch "
                   "place path start end mode process timing features")
    if (data.get("scene") not in SCENES or data.get("prediction") not in {"yes", "no", "unclear"}
            or data.get("kind") not in {"prospective", "retrospective"}):
        raise ValueError("请指定场景、原判方向和记录类型。")
    value = data.get("input")
    at = text(data, "at", optional=isinstance(value, dict)) or None
    if isinstance(value, dict):
        chart = existing(value, at)
    elif isinstance(value, list) and len(value) == 3 and all(type(n) is int for n in value):
        chart = cast("numbers", [str(n) for n in value], at)
    elif isinstance(value, str) and len(value) == 1:
        chart = cast("character", [value], at)
    else:
        raise ValueError("需提供原三数数组、一个字或已核原盘字段。")
    for key in ('monthBranch','dayBranch'):
        if key in data:
            branch=text(data,key)
            if len(branch)!=1 or branch not in '子丑寅卯辰巳午未申酉戌亥':
                raise ValueError('月支和日支各填一个已核地支，未知省略。')
            chart[key]=branch
    extra = {**scope_fields(data), **period(data, chart)}
    if "mode" in data:
        if data["mode"] not in {"once", "continuous", "opening", "final"}:
            raise ValueError("请核对核验条件。")
        extra["mode"] = data["mode"]
    for key in ("process", "timing"):
        if key in data:
            extra[key] = text(data, key)
    if "features" in data:
        values = data["features"]
        if not isinstance(values, list) or not values:
            raise ValueError("具体推测需逐条列出。")
        features = [text({"item": item}, "item") for item in values]
        if len(set(features)) != len(features):
            raise ValueError("相同推测只记一次。")
        extra["features"] = features
    return {**extra, "cast": chart, "scene": data["scene"], "kind": data["kind"], "prediction": data["prediction"],
            "target": text(data, "target"), "window": text(data, "window"),
            "known": text(data, "known", True), "ruling": text(data, "ruling"),
            "basis": text(data, "basis", True)}


def observation(data):
    validate(data, "outcome actual change issue place path coverage asOf occurredAt processCheck timingCheck featureChecks")
    if data.get("outcome") not in OUTCOMES or data.get("issue", "none") not in ISSUES:
        raise ValueError("请核对结果和差异类别。")
    extra = scope_fields(data)
    for key in ("asOf", "occurredAt"):
        if key in data:
            extra[key] = text(data, key)
            moment(extra[key])
    if "occurredAt" in extra and data["outcome"] not in {"met", "late"}:
        raise ValueError("只为已发生的结果填写实际时刻。")
    if "coverage" in data:
        if data["coverage"] not in {"complete", "partial"}:
            raise ValueError("请核对观察是否覆盖原时段。")
        extra["coverage"] = data["coverage"]
    for key in ("processCheck", "timingCheck"):
        if key in data:
            if data[key] not in CHECKS:
                raise ValueError("请分别核对过程和时间。")
            extra[key] = data[key]
    if "featureChecks" in data:
        checks = data["featureChecks"]
        if not isinstance(checks, list) or not checks or any(
                not isinstance(item, str) or item not in CHECKS for item in checks):
            raise ValueError("请按原顺序逐项核对细节，未核实填 unknown。")
        extra["featureChecks"] = checks
    return {**extra, "outcome": data["outcome"], "actual": text(data, "actual"),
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
    scope = check_scope(first, last)
    if scope:
        return scope
    return "matched" if (first["prediction"] == "yes") == (last["outcome"] == "met") else "different"


def stats(rows):
    counts = Counter()
    details = {"process": Counter(), "timing": Counter()}
    groups = {}
    outcomes, issues, methods = Counter(), Counter(), {}
    for first, last in rows:
        kind = classify(first, last)
        counts[kind] += 1
        for key, value in facets(first, last, kind).items():
            if key == "features":
                details.setdefault(key, Counter()).update(value)
            else:
                details[key][value] += 1
        groups.setdefault(first["scene"], Counter())[kind] += 1
        methods.setdefault(first['cast']['method'], Counter())[kind] += 1
        if last:
            outcomes[last["outcome"]] += 1
            if last["issue"] != "none":
                issues[last["issue"]] += 1
    return {"total": sum(counts.values()), "comparable": counts["matched"] + counts["different"],
            "details": details, "categories": counts, "byScene": groups, "byMethod": methods, "observed": outcomes, "issues": issues,
            "note": "只按原目标和原时限对照。逾期按未在期内达到处理。自愿记录不能证明预测准确率。"}


def read_cases(db):
    if db is None:
        return
    for first, last in db.execute("""
        SELECT a.record, b.record FROM original a LEFT JOIN feedback b
        ON b.seq=(SELECT MAX(seq) FROM feedback WHERE id=a.id)"""):
        yield json.loads(first), json.loads(last) if last else None


def compare(a, b):
    """Compare prior rulings without returning journal prose or changing either one."""
    def bound(record):
        if "end" in record:
            return (moment(record["start"]) if "start" in record else None, moment(record["end"]))
        # Legacy comparisons may use their known cast time. No writes.
        terms = shorthand(record["window"], record["cast"])
        if terms:
            return (moment(terms["start"]), moment(terms["end"]))
        return record["window"]
    differences = [k for k in ("scene", "target", "known", "kind", "place", "path", "mode")
                   if a.get(k) != b.get(k)]
    if bound(a) != bound(b):
        differences.append("window")
    def key(record):
        c=record['cast']['chart']
        return tuple(c[x] for x in ('本卦','动爻','互卦','变卦','错卦','综卦'))
    directions=[a['prediction'],b['prediction']]
    status=('different_scope' if differences else 'undecided' if 'unclear' in directions
            else 'consistent' if directions[0]==directions[1] else 'conflict')
    return {'status':status,'differentFields':differences,'sameStructure':key(a)==key(b),
            'directions':directions,'note':'先核对事项、范围及条件。明确时段按实际时刻比较，其余保留原词。'}


def store(action, case_id=None, data=None, consent=False, other=None):
    if action not in {"start", "record", "stats", "recent", "show", "forget", "compare"}:
        raise ValueError("未知复盘操作。")
    writing = action in {"start", "record", "forget"}
    if writing and not consent:
        raise ValueError("只有用户明确同意该次操作才可写入或删除。")
    if action=='compare':
        if not isinstance(other,str) or not re.fullmatch('[0-9a-f]{16}',other) or other==case_id:
            raise ValueError('请提供两条不同的记录编号。')
    elif other is not None:
        raise ValueError('--other 仅用于比较两条记录。')
    if action in {"record", "show", "forget", "compare"}:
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
            return [{"id": key, "at": (json.loads(body)["cast"]["clock"] or {}).get("beijing"),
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
        if action=='compare':
            second=db.execute('SELECT record FROM original WHERE id=?',(other,)).fetchone()
            if second is None:
                raise ValueError('没有找到第二条复盘。')
            return compare(json.loads(first[1]),json.loads(second[0]))
        if action == "forget":
            db.execute("DELETE FROM original WHERE id=?", (case_id,))
            return {"id": case_id, "removed": True}
        if action == "record":
            original = json.loads(first[1])
            recorded = now()
            if "end" in original or "occurredAt" in record:
                record.setdefault("asOf", recorded)
            if "occurredAt" in record and moment(record["occurredAt"]) > moment(record["asOf"]):
                raise ValueError("实际发生时间不能晚于观察时点。")
            if any(k + "Check" in record and k not in original for k in ("process", "timing")):
                raise ValueError("原判未提及该细节，不能事后补判。")
            if "featureChecks" in record and len(record["featureChecks"]) != len(original.get("features", [])):
                raise ValueError("逐项核对与原判数量不符，不能事后增删推测。")
            category = classify(original, record)
            db.execute("INSERT INTO feedback(id,created,record) VALUES (?,?,?)",
                       (case_id, recorded, json.dumps(record, ensure_ascii=False)))
            return {"id": case_id, "category": category, "details": facets(original, record, category)}
        history = [{"created": ts, "record": json.loads(body)} for ts, body in
                   db.execute("SELECT created,record FROM feedback WHERE id=? ORDER BY seq", (case_id,))]
        return {"id": case_id, "created": first[0], "original": json.loads(first[1]), "feedback": history}


def main():
    parser = argparse.ArgumentParser(description="梅间自愿复盘。文本只从标准输入读取。", allow_abbrev=False)
    parser.add_argument("action", choices=("start", "record", "show", "stats", "recent", "forget", "compare"))
    parser.add_argument('--other', help='要比较的另一条复盘编号')
    parser.add_argument("--id")
    parser.add_argument("--consent", action="store_true", help="用户已明确同意本次写入或删除")
    args = parser.parse_args()
    payload = None
    if args.action in {"start", "record"} and args.consent:
        raw = sys.stdin.buffer.read(16385)
        if len(raw) > 16384:
            raise ValueError("复盘数据过长。")
        payload = json.loads(raw.decode("utf-8-sig"))
    print(json.dumps(store(args.action, args.id, payload, args.consent, args.other), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (json.JSONDecodeError, UnicodeError, TypeError, RecursionError):
        sys.exit("请通过标准输入提供有效的 UTF-8 JSON。")
    except (sqlite3.Error, OSError, KeyError):
        sys.exit("无法访问私人复盘库或排盘资料，请检查目录和安装。")
    except ValueError as error:
        sys.exit(str(error))
