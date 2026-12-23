"""Check locators against a privately held AI-readable edition, without extracting any text."""
from __future__ import annotations

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile

DATA = Path(__file__).resolve().parents[1] / "skills" / "meihua-yishu" / "references" / "data"


def load(name: str) -> dict:
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf8"))


def numbers(span: str) -> set[int]:
    result: set[int] = set()
    for term in span.split(","):
        start, _, end = term.partition("-")
        lo, hi = int(start), int(end or start)
        if not 0 < lo <= hi <= 10000:
            raise ValueError("页段编号无效")
        result.update(range(lo, hi + 1))
    return result


def lines(archive: ZipFile, key: str, digest: str) -> list[dict]:
    name = f"ai-readable/corpus/{key}.jsonl"
    if archive.namelist().count(name) != 1 or archive.getinfo(name).file_size > 16 * 1024 * 1024:
        raise ValueError(f"{name} 缺失、重名或超出本版预期大小")
    raw = archive.read(name)
    if sha256(raw).hexdigest() != digest:
        raise ValueError(f"{key} 来自不同的文本批次，需重新核对来源和位置")
    return [json.loads(row) for row in raw.decode("utf-8-sig").splitlines() if row.strip()]


def verify(filename: Path) -> None:
    meta, guide, study = load("editions"), load("lifeng"), load("study")
    books = meta["sources"]
    aliases = {book["source"]: k for k, book in books.items()}
    with ZipFile(filename) as z:
        corpus = lines(z, "corpus", meta["files"]["corpus"])
        chunks = lines(z, "chunks", meta["files"]["chunks"])
    for rows, field in ((corpus, "records"), (chunks, "chunks")):
        counts = Counter(row["source"] for row in rows if row["source"] != "index")
        if counts != {b["source"]: b[field] for b in books.values()}:
            raise ValueError(f"{field} 的来源或记录数不匹配")

    positions: set[tuple[str, str, int]] = set()
    order: Counter[str] = Counter()
    lf_text = []
    for row in corpus:
        if row["source"] == "index":
            continue
        key = aliases[row["source"]]
        order[key] += 1
        volume = row["volume"] or ""
        number = order[key] if books[key]["unit"] == "记录" else row["page"]
        loc = (key, volume, number)
        if loc in positions or not row["text"].strip():
            raise ValueError(f"{loc} 重号或为空")
        positions.add(loc)
        if key == "LF":
            lf_text.append(row["text"])
    if sha256("\n".join(lf_text).encode()).hexdigest() != guide["pagesDigest"]:
        raise ValueError("李峰本的正文记录或顺序有变")

    declared = set()
    for k, book in books.items():
        pages = book.get("pages", f"1-{book['records']}")
        for vol, ranges in (pages if isinstance(pages, dict) else {"": pages}).items():
            declared.update((k, vol, n) for n in numbers(ranges))
    if declared != positions:
        raise ValueError("扫描页号、缺页或记录顺序有变化")
    for start, _, _ in guide["sections"]:
        if ("LF", "", start) not in positions:
            raise ValueError(f"导览起页 {start} 缺失")

    entries = study["cards"] + study["images"] + load("examples")["cases"]
    links = 0
    used = set()
    for item in entries:
        for loc in item["at"]:
            links += 1
            for n in numbers(loc["span"]):
                target = (loc["book"], loc.get("volume", ""), n)
                if target not in positions:
                    raise ValueError(f"{item['id']} 找不到 {target}")
                used.add(target)
    print(f"已匹配 {len(books)} 种资料，正文 {len(positions)} 条，索引 {len(corpus)-len(positions)} 条。")
    print(f"{len(entries)} 个条目共 {links} 处来源标注，涉及 {len(used)} 个不同页码或记录。")
    print("本检查验证版本、编号与定位。内容的解释和字句校勘需要另行核对。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="该批次的原始 AI 可读版 ZIP")
    verify(parser.parse_args().archive)
