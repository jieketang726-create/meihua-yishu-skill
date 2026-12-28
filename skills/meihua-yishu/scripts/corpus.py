#!/usr/bin/env python3
"""Read-only, opt-in lookup of local book pages. No model, uploads, or writes."""
from __future__ import annotations

import argparse
import contextlib
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import unicodedata

CONFIG = Path.home() / ".config" / "meihua-yishu" / "corpus.json"
READERS = CONFIG.with_name("readers.sqlite")


def normalize(value: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", value or ""))


def configuration() -> dict:
    if not CONFIG.is_file():
        return {}
    data = json.loads(CONFIG.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        raise ValueError("本地书目配置需要是 JSON 对象。")
    return data


def locate(source: str, config: dict) -> dict:
    item = config.get("books", {}).get(source)
    if not isinstance(item, dict):
        raise ValueError("本地未关联该书源。")
    path = Path(item["path"]).expanduser()
    if not path.is_absolute() or path.suffix.lower() != ".pdf" or not path.is_file():
        raise ValueError("对应的本地 PDF 路径无效。")
    verified = False
    if item.get("sha256"):
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != item["sha256"].lower():
            raise ValueError("本地版本指纹与登记记录不符，请重新核对页码。")
        verified = True
    return {"source_id": source, "local_pdf": str(path), "digest_checked": verified}


def pages(database: Path, term: str | None, source: str | None, limit: int, snippet: bool) -> dict:
    if not database.is_file():
        raise ValueError("未找到配置的本地书页库。")
    uri = database.resolve().as_uri() + "?mode=ro"
    with contextlib.closing(sqlite3.connect(uri, uri=True, timeout=3)) as connection:
        connection.execute("PRAGMA query_only=ON")
        connection.execute("PRAGMA trusted_schema=OFF")
        columns = {row[1] for row in connection.execute("PRAGMA table_info(pages)")}
        if not {"pdf_page", "source_id", "full_text"} <= columns:
            raise ValueError("库中缺少书页索引。请指定书籍语料库。")
        if source and not connection.execute(
            "SELECT 1 FROM pages WHERE source_id=? LIMIT 1", (source,)
        ).fetchone():
            raise ValueError("该书源未收录于此检索库。")
        if term is None:
            stats = connection.execute(
                """SELECT count(DISTINCT source_id), count(*),
                       coalesce(sum(trim(coalesce(full_text,''))!=''),0)
                   FROM pages WHERE ? IS NULL OR source_id=?""", (source, source)
            ).fetchone()
            return dict(zip(("sources", "pages", "pages_with_text"), stats))
        q = normalize(term)
        if not 1 <= len(q) <= 64:
            raise ValueError("请输入 1 至 64 字的检索词。")
        has_sides = {"leaf", "end_page"} <= columns
        extras = "end_page,leaf" if has_sides else "pdf_page,''"
        cursor = connection.execute(
            f"""SELECT source_id, pdf_page, full_text, {extras} FROM pages
                WHERE (? IS NULL OR source_id=?) AND length(full_text)>0
                ORDER BY source_id, pdf_page, 5 DESC""", (source, source)
        )
        results = []
        for sid, number, raw, end, leaf in cursor:
            text = normalize(raw)
            start = text.find(q)
            if start < 0:
                continue
            hit = {"source_id": sid, "pdf_page": number}
            if leaf:
                hit["leaf"] = leaf
            if end != number:
                hit["end_page"] = end
            if snippet:
                piece = text[max(0, start-18):start+len(q)+18]
                hit["unverified_snippet"] = re.sub(r"\d[\d()\-]{5,}", "〔略〕", piece) if has_sides else piece
            results.append(hit)
            if len(results) == limit:
                break
        return {"status": "unreviewed", "note": "命中仅供定位，需回看页图。", "matches": results}


def entry(database: Path, key: str) -> dict:
    if not database.is_file():
        raise ValueError("本机未建立易读版索引，可用 meihua.cjs lookup 查随包知识。")
    with contextlib.closing(sqlite3.connect(database.resolve().as_uri()+"?mode=ro", uri=True)) as con:
        con.execute("PRAGMA query_only=ON")
        con.execute("PRAGMA trusted_schema=OFF")
        if con.execute("PRAGMA application_id").fetchone()[0] != 0x4D4A3730:
            raise ValueError("需指定易读版索引。")
        row = con.execute("SELECT id,source_id,name,locator,status FROM entries WHERE id=?",
                          (key.upper(),)).fetchone()
        if not row:
            raise ValueError("未找到该编号。可查 JJ-55、JJ-55-1、GL-H55 或 GL-111。")
        return dict(zip(("id", "source_id", "name", "locator", "status"), row))


def main() -> None:
    parser = argparse.ArgumentParser(description="只读查询自备的本地书籍索引。")
    parser.add_argument("term", nargs="?")
    parser.add_argument("--source", help="只搜索这个书源 ID")
    parser.add_argument("--limit", type=int, choices=range(1, 11), default=5)
    parser.add_argument("--db", type=Path, help="仅指定书页库 SQLite 文件")
    parser.add_argument("--snippet", action="store_true", help="附带很短的待核片段")
    parser.add_argument("--stats", action="store_true", help="显示索引的覆盖情况")
    parser.add_argument("--readers", action="store_true", help="在本机另建的两本易读版索引内检索")
    parser.add_argument("--entry", help="按 JJ-55-1 或 GL-111 等编号定位到自备易读版")
    parser.add_argument("--locate", metavar="ID", help="仅按显式请求返回自备 PDF 的本机位置")
    args = parser.parse_args()
    if sum([args.term is not None, args.stats, bool(args.locate), bool(args.entry)]) != 1:
        parser.error("请选择检索词、--stats、--entry 或 --locate 之一。")
    if args.snippet and not args.term:
        parser.error("--snippet 仅用于检索。")
    if args.entry:
        if args.source:
            parser.error("--entry 已指定书源。")
        result = entry((args.db or READERS).expanduser(), args.entry)
    elif args.locate:
        if args.readers:
            parser.error("--locate 仅用于自备 PDF。")
        result = locate(args.locate, configuration())
    else:
        if args.readers or args.source in ("JJ", "GL"):
            path = args.db or READERS
        else:
            path = args.db or os.getenv("MEIHUA_CORPUS_DB") or configuration().get("db")
        if not path:
            raise ValueError("未设置本地书页库。仍可用 meihua.cjs lookup 查询随包摘要。")
        result = pages(Path(path).expanduser(), args.term, args.source, args.limit, args.snippet)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (KeyError, TypeError, AttributeError, OSError, sqlite3.Error, json.JSONDecodeError):
        sys.exit("无法读取本地书目或书页库，请检查路径、格式和权限。")
    except ValueError as error:
        sys.exit(str(error))
