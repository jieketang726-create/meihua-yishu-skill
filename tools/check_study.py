"""Check locators against a privately held AI-readable edition, without extracting any text."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import csv
import re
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


def table(name: str) -> list[dict[str, str]]:
    with (DATA / f"{name}.tsv").open(encoding="utf8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def audit_interpretation(positions, guide, entries, lf_text, report: Path | None) -> None:
    locations: dict[int, list[str]] = defaultdict(list)
    chapters: dict[int, list[str]] = defaultdict(list)
    counted = Counter()

    def add(label: str, span: str, code: str = "LF", volume: str = "") -> None:
        for n in numbers(span):
            if (code, volume, n) not in positions:
                raise ValueError(f"{label} 缺少 {code} {volume} {n} 的记录")
            if code == "LF":
                locations[n].append(label)

    for item in entries:
        for loc in item["at"]:
            add(item["id"], loc["span"], loc["book"], loc.get("volume", ""))
    for note in table("lifeng-reading"):
        for n in numbers(note["扫描页"]):
            chapters[n].append(note["主题"])
    if set(chapters) != {n for b, _, n in positions if b == "LF"}:
        raise ValueError("通读笔记与李峰本扫描页未完整对应")
    for row in table("lifeng-guides"):
        add(row["编号"], row["扫描页"])
    for row in table("lifeng-images"):
        counted[row["篇"]] += 1
        add(row["篇"] + row["卦"], row["扫描页"])
    for row in table("lifeng-trigrams"):
        for key in ("寻物页", "射色页"):
            add(row["卦"] + key[:-1], row[key])
    for row in table("lifeng-methods"):
        add("附录", row["扫描页"])
    for row in table("hexagram-sense"):
        if row["参照"] != "象":
            add("卦义", row["参照"])
    sources = Counter()
    ids = {x["id"] for x in entries}
    for row in table("reading-topics"):
        if row["依据"] not in ids:
            raise ValueError(f"{row['专题']} 缺少来源")
    for row in table("reading-cases"):
        if row["关联"] != "-" and row["关联"] not in ids:
            raise ValueError(f"{row['编号']} 缺少对照条目")
        for loc in re.split(r",(?=[A-Z0-9]{2}:)", row["定位"]):
            book, *vol, span = loc.split(":")
            add(row["编号"], span, book, "".join(vol))
            sources[book] += 1
    if set(sources) != {b for b, _, _ in positions}:
        raise ValueError("过程对读来源未覆盖九种材料")
    print(f"李峰本 {len(chapters)} 条记录均有段落笔记。类属 {counted['类属']} 栏，卦应 {counted['卦应']} 栏。")
    print(f"解卦读法 {len(table('lifeng-guides'))} 条，判断过程 {len(table('reading-cases'))} 条，均可定位。")
    if report is None:
        return
    out = [
        "# 梅间 3.5 · 解卦知识核对表", "",
        "主本为海南出版社《梅花易数》，李峰标点、注释。按指定的 AI 可读版记录顺序定位。"
        "下表逐条列出读书笔记与有关方法，便于查缺。", "",
        "## 怎么读", "",
        "- 扫描号采用资料包编号。纸书正文从扫描第 25 页开始。仅列已登记的原图对照页，不能将页差套到封面和附页。",
        "- 正文、注解、歌诀和举例等标记由识别稿的字面线索生成，可能漏标，也可能命中篇名或目录。跨页时标记只出现在有线索的一页。",
        "- 每行列所在段落的摘要主题及可查编号。LF 为基础条目，LF-C 为原记书例，J 为篇章读法，P 为判断过程。"
        "例如用 book LF:149、lookup J34、cases P30、case LF-C03 查阅。",
        "- 覆盖段落只说明内容已通读并整理，未逐字校勘。识别有疑处不反向补造。如需核对语句请另查手头版本。",
        "- 附录收录字诀。解卦时优先看所问、本互变、体用、作用条件和最能区分不同结果的现实线索。",
        "", "## 主本逐页索引", "",
        "|资料包扫描页|段落主题|文字线索|条目和查表入口|已登记对图|",
        "|---:|---|---|---|---|",
    ]
    checked = {v["scan"]: f"印刷 {v['print']} / PDF {v['pdf']}" for v in guide["checked"]}
    for n, text in enumerate(lf_text, 1):
        labels = [label for label, expr in (
            ("正文", r"【原文】"), ("注解", r"【注解】"),
            ("歌诀", r"歌|赋|诀"), ("举例", r"例[一二三四五六七八九十]|例如|譬如|又如|按："),
        ) if re.search(expr, re.sub(r"\s+", "", text))]
        names = "、".join(chapters[n])
        refs = " ".join(dict.fromkeys(locations[n]))
        out.append(f"|{n}|{names}|{'、'.join(labels) or '—'}|{refs or '段落笔记'}|{checked.get(n, '—')}|")
    out.extend(["", "## 辅本的使用方式", "",
                "此表另列八本材料在判断过程中的补充与校读位置。同一故事在多本出现只作传文对照。", "",
                "|编号|标题|定位|使用范围|", "|---|---|---|---|"])
    for row in table("reading-cases"):
        if not row["定位"].startswith("LF:") or re.search(r",(?=[A-Z0-9]{2}:)", row["定位"]):
            out.append(f"|{row['编号']}|{row['标题']}|{row['定位']}|{row['类别']}|")
    with report.open("x", encoding="utf8", newline="\n") as stream:
        stream.write("\n".join(out) + "\n")


def verify(filename: Path, report: Path | None = None) -> None:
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
    audit_interpretation(positions, guide, entries, lf_text, report)
    print("本检查验证版本、编号与定位。内容的解释和字句校勘需要另行核对。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="该批次的原始 AI 可读版 ZIP")
    parser.add_argument("--report", type=Path, help="另存本地核对表，不含原文")
    args = parser.parse_args()
    if args.report and (args.report.suffix.lower() != ".md" or args.report.exists()):
        parser.error("核对表请指定新的 .md 文件，已有文件不会覆盖")
    verify(args.archive, args.report)
