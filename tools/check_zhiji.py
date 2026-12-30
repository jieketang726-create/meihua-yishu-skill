"""Check the two optional transcriptions against public locators, without exporting source text."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "skills/meihua-yishu/references/data"
BOOKS = {
    "ZY": ("周易.md", "2e286116a62b86f8b2d8ffedefafe7d0b2d3f1d9e3de062d9a54409449a453f7"),
    "YF": ("阴符经集释.md", "22cbd386f6d533b6057586a63daa0bce69d947cf5eca1fd2033cdb01d2896c3a"),
}


def check(ok, label):
    if not ok:
        raise ValueError(f"定位不符，需人工复核 {label}")


def source(folder: Path, key: str):
    filename, digest = BOOKS[key]
    raw = (folder / filename).read_bytes()
    check(hashlib.sha256(raw).hexdigest() == digest, filename + " 版本或换行")
    text = [""] + raw.decode("utf-8-sig").splitlines()
    sections = {}
    for pos, line in enumerate(text):
        m = re.fullmatch(r'<a id="sec-(\d+)"></a>', line)
        if m:
            sections[int(m[1])] = pos
    sections[len(sections)+1] = len(text)
    return text, sections


def plain(text: str) -> str:
    return re.sub("[①-⑳®]", "", text)


def verify(folder: Path):
    books = {key: source(folder, key) for key in BOOKS}
    data = json.loads((DATA / "zhiji.json").read_text("utf-8"))
    classic = json.loads((DATA / "zhouyi.json").read_text("utf-8"))["hexagrams"]
    check(len(data["notes"]) == 50, "选读总数")
    for row in data["notes"]:
        label = row["id"]
        text, bounds = books[label[:2]]
        first, last = row["lines"]
        sec = row["section"]
        check(bounds[sec] <= first <= last < bounds[sec+1], label)
        check(any(row["phrase"] in plain(line) for line in text[first:last+1]), label)
    text, bounds = books["ZY"]
    for t in data["trigrams"]:
        check(t["name"] + "，" + t["quality"][0] + "也" in text[t["at"]], t["name"])
    annotations = {(44, 1): "①系于", (55, 2): "①丰其蔀"}
    check(len(data["hexagrams"]) == len(classic) == 64, "卦数")
    for number, (h, original) in enumerate(zip(data["hexagrams"], classic), 1):
        sec = h["section"]
        start, end = h["range"]
        check(h["number"] == number and sec == number + (12 if number <= 30 else 13), number)
        check(start == bounds[sec] and end + 1 == bounds[sec+1], number)
        check(text[start+2].startswith("### " + h["name"] + "（"), number)
        check(len(h["lines"]) == 6, number)
        previous = start
        for pos, (line, canon) in enumerate(zip(h["lines"], original["lines"]), 1):
            label = h["name"] + line["name"]
            at = line["at"]
            check(previous < at <= end and line["name"] == canon["name"], label)
            if (number, pos) in annotations:
                check(line.get("anchor") and text[at].startswith(annotations[number, pos]), label)
            else:
                check("anchor" not in line and plain(text[at]).startswith(line["name"]), label)
                check("【注释】" in "".join(text[at+1:at+5]), label)
            previous = at
    return "50 条短引，8 卦德，64 卦，384 个爻位（含两处注释定位）核对通过。仅核定位，不代表版本已经校勘。"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="两份原始 Markdown 转写稿所在目录")
    try:
        print(verify(parser.parse_args().directory))
    except OSError:
        parser.exit(2, "无法读取转写稿或随包数据。请核对文件名与所在目录。\n")
    except (ValueError, IndexError, KeyError) as exc:
        parser.exit(2, f"{exc}\n")
