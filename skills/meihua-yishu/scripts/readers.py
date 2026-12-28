#!/usr/bin/env python3
"""Index two user-supplied Markdown transcriptions locally. No network or executable markup."""
from __future__ import annotations

import argparse
from bisect import bisect_right
import contextlib
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile

DATA = Path(__file__).resolve().parents[1] / "references" / "data"
DEFAULT_DB = Path.home() / ".config" / "meihua-yishu" / "readers.sqlite"
EDITIONS = {
    "JJ": ("六十四卦经解_AI易读版.md", "7369bb1f0240076c0c34c71340e45f6a5115d7cb33d8bc01f7d9ee90172848d9"),
    "GL": ("六爻梅花卦例_AI易读版.md", "f205109ecce8e195aa73903eb0717700e1d635167c6a6aef94a38c23531010db"),
}
MARK = re.compile(r"<!-- PDF页(\d+)(?:–(\d+)|·([左右])页)?[^>]*? -->")
LINE = re.compile(r"^(初[九六]|[九六][二三四五]|上[九六])[，：]", re.M)


def read_books(directory: Path) -> dict[str, str]:
    books = {}
    for sid, (name, digest) in EDITIONS.items():
        path = directory / name
        if not path.is_file() or path.stat().st_size > 4_000_000:
            raise ValueError(f"未找到对应的易读版文件或大小不符。请核对 {name}")
        text = path.read_text(encoding="utf-8-sig")
        if hashlib.sha256(text.encode()).hexdigest() != digest:
            raise ValueError(f"{sid} 版本不匹配。需重新核对页码和条目，未写入。")
        # Ignore scanner appendices, Markdown front matter, and contact details.
        books[sid] = text[:text.rindex("<!-- PDF页292–295")] if sid == "JJ" else re.sub(
            r"(?m)^(?:作者通讯地址|电话[：:]0|手机[：:]1)[^\n]*", "", text)
    return books


def split_pages(sid: str, text: str):
    markers = list(MARK.finditer(text))
    coordinates = [(int(m[1]), int(m[2] or m[1]), m[3] or "") for m in markers]
    expected = ([(n, 9 if n == 8 else n, "") for n in range(1, 292) if n != 9] if sid == "JJ"
                else [(n, n, side) for n in range(1, 98) for side in "左右" if (n, side) != (2, "右")])
    if coordinates != expected:
        raise ValueError(f"{sid} 的 PDF 分页标记不全或顺序有误。")
    starts = [m.start() for m in markers]
    pages = []
    for n, (m, coord) in enumerate(zip(markers, coordinates)):
        end = starts[n + 1] if n + 1 < len(starts) else len(text)
        pages.append((sid, *coord, text[m.end():end].strip()))

    def locate(offset: int) -> str:
        i = bisect_right(starts, offset) - 1
        if i < 0:
            raise ValueError("条目落在封面之前。")
        number, _, side = coordinates[i]
        return f"{number}{side}"

    return pages, locate


def parse(directory: Path):
    books = read_books(directory)
    z, j = books["JJ"], books["GL"]
    zp, zloc = split_pages("JJ", z)
    jp, jloc = split_pages("GL", j)
    classic = json.loads((DATA / "zhouyi.json").read_text("utf-8"))["hexagrams"]
    names = [row.split("\t")[1] for row in (DATA / "hexagrams.tsv").read_text("utf-8").splitlines()[1:]]
    markers = list(re.finditer(r"^### (\S+)\s*\n([\u4dc0-\u4dff])", z, re.M))
    if len(markers) != 64 or len(names) != 64 or len(classic) != 64:
        raise ValueError("经解需要六十四卦。")
    zhu, jia, cases = {}, {}, {}
    for i, m in enumerate(markers):
        stop = markers[i + 1].start() if i < 63 else z.index("## 六十四卦经解跋")
        name = m[1].replace("豐", "丰").replace("遯", "遁")
        expected = names[i][0] if names[i][1] == "为" else names[i][2:]
        if ord(m[2]) != 0x4dc0 + i or expected != name:
            raise ValueError(f"第 {i+1} 卦卦序或卦名不符。")
        found = {}
        for line in LINE.finditer(z, m.end(), stop):
            found.setdefault(line[1], zloc(line.start()))
        if list(found) != [line["name"] for line in classic[i]["lines"]]:
            raise ValueError(f"第 {i+1} 卦爻序不符。")
        first_line = LINE.search(z, m.end(), stop).start()
        first_note = re.search("象曰|象日", z[m.end():first_line])
        intro = zloc(m.end() + first_note.start()) if first_note else zloc(m.start())
        zhu[i+1] = (names[i], zloc(m.start()), intro, *found.values())
    for line in re.finditer(r"^[^#<\s].+", j[j.index("#### 一、乾宫"):j.index("## 第三章")], re.M):
        text = line[0].replace("火雷噬唛", "火雷噬嗑").replace("乾：", "乾为天：", 1)
        indices = [i + 1 for i, name in enumerate(names) if text.startswith(name)]
        if len(indices) != 1 or indices[0] in jia:
            raise ValueError("第二章意象无法唯一匹配。")
        jia[indices[0]] = jloc(j.index("#### 一、乾宫") + line.start())
    if len(jia) != 64:
        raise ValueError("第二章意象条目不全。")
    for m in re.compile(r"^例(\d+)[:：]", re.M).finditer(j, j.index("## 第三章")):
        k = int(m[1])
        if k in cases or (k >= 114) != (m.start() >= j.index("## 第四章")):
            raise ValueError("例号重复或章节错配。")
        cases[k] = jloc(m.start())
    if list(cases) != [n for n in range(1, 146) if n not in (70, 71)]:
        raise ValueError("例号与已核对的底本不一致。")
    return zp + jp, zhu, jia, cases


def entries(zhu, jia, cases):
    for n, (name, page, intro, *lines) in zhu.items():
        yield f"JJ-{n:02}", "JJ", name, page, "卦辞"
        yield f"JJ-{n:02}-X", "JJ", name, intro, "大象附近"
        for i, p in enumerate(lines, 1):
            yield f"JJ-{n:02}-{i}", "JJ", name, p, "爻辞起页"
        yield f"GL-H{n:02}", "GL", name, jia[n], "意象起页"
    for n in range(1, 146):
        yield (f"GL-{n:03}", "GL", f"例{n}", cases.get(n),
               "残篇" if n == 69 else "缺页" if n not in cases else "例文起页")


def verify_cards(zhu, jia, cases):
    cards = (DATA / "readers.tsv").read_text("utf-8").splitlines()[1:]
    examples = (DATA / "examples.tsv").read_text("utf-8").splitlines()[1:]
    if len(cards) != 64 or len(examples) != 145:
        raise ValueError("随包条目数不一致。")
    for n, row in enumerate(cards, 1):
        name, p, x, *lines = zhu[n]
        if row.split("\t")[:6] != [str(n), name, p, x, ",".join(lines), jia[n]]:
            raise ValueError(f"第 {n} 卦书页与易读本不符。")
    for n, row in enumerate(examples, 1):
        if row.split("\t")[:2] != [str(n), cases.get(n, "-")]:
            raise ValueError(f"例 {n} 定位与易读本不符。")


def build(directory: Path, db: Path | None):
    pages, zhu, jia, cases = parse(directory)
    verify_cards(zhu, jia, cases)
    index = list(entries(zhu, jia, cases))
    info = {"text_units": len(pages), "hexagrams": len(zhu), "lines": 6 * len(zhu),
            "images": len(jia), "case_starts": len(cases), "fragment": [69], "missing": [70, 71]}
    if db is None:
        return {**info, "status": "verified"}
    db = db.expanduser().absolute()
    if db.is_symlink() or db.suffix.lower() != ".sqlite":
        raise ValueError("请指定独立的 .sqlite 库。")
    if db.exists():
        with contextlib.closing(sqlite3.connect(db.as_uri()+"?mode=ro", uri=True)) as con:
            con.execute("PRAGMA trusted_schema=OFF")
            if (con.execute("PRAGMA application_id").fetchone()[0] == 0x4D4A3730 and
                    con.execute("SELECT * FROM pages ORDER BY rowid").fetchall() == pages and
                    con.execute("SELECT * FROM entries ORDER BY rowid").fetchall() == index):
                return {**info, "status": "unchanged"}
        raise ValueError("目标文件已存在且内容不同，未覆盖。")
    db.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(prefix="reader-", suffix=".sqlite", dir=db.parent)
    os.close(fd)
    try:
        with contextlib.closing(sqlite3.connect(temp)) as con, con:
            con.executescript("""
                PRAGMA application_id=0x4D4A3730;
                CREATE TABLE pages(source_id TEXT, pdf_page INTEGER, end_page INTEGER,
                                   leaf TEXT, full_text TEXT, PRIMARY KEY(source_id, pdf_page, leaf));
                CREATE TABLE entries(id TEXT PRIMARY KEY, source_id TEXT, name TEXT, locator TEXT, status TEXT);
            """)
            con.executemany("INSERT INTO pages VALUES(?,?,?,?,?)", pages)
            con.executemany("INSERT INTO entries VALUES(?,?,?,?,?)", index)
            if con.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                raise ValueError("本地书页库未通过完整性检查。")
        os.link(temp, db)  # Publish complete file atomically, never replace a pre-existing database.
    finally:
        Path(temp).unlink(missing_ok=True)
    return {**info, "status": "created"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="从两本指定易读版建本机索引，保留原有书库。")
    parser.add_argument("folder", type=Path, help="两本易读版 Markdown 所在文件夹")
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--db", type=Path, help="目标 .sqlite 文件，默认使用个人目录下的独立库")
    target.add_argument("--verify-only", action="store_true", help="只核对版本和随包页码，不写入")
    args = parser.parse_args()
    try:
        print(json.dumps(build(args.folder, None if args.verify_only else args.db or DEFAULT_DB), ensure_ascii=False))
    except (OSError, sqlite3.Error):
        sys.exit("无法安全读写本地书页库。请核对权限、源文件和独立目标位置。")
    except ValueError as exc:
        sys.exit(str(exc))
