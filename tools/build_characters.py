"""Build a small offline stroke table from BabelStone IDS and Unicode kTotalStrokes.

Inputs, fingerprints and permissions are in the skill's THIRD_PARTY.md.
No dictionary text, translations or glyph images are bundled.
"""
from collections import Counter
from pathlib import Path
import argparse
import hashlib
import re

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "skills/meihua-yishu/references/data/characters.tsv"
DIGESTS = [
    "cc2a0a97e6a51ed6ebe59870ef2af66e83f3c3c27387d79b4441bb2d791d78b1",
    "33b37518686bda5c320eabd83ae0d4651e3d5932915308aa7a85b54f312f1e56"
]
# IDS operators. Reject a top-level overlay. Nested counts must match the whole.
BINARY = "⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽"
TERNARY = "⿲⿳"
SHAPES = {"⿰":"左右","⿱":"上下","⿲":"左中右","⿳":"上中下",
          **{op:"外内" for op in "⿴⿵⿶⿷⿸⿹⿺⿼⿽"}}
# Strokes not covered by kTotalStrokes, using mainland-style components.
EXTRAS = {"⺆":2, "⺅":2, "⺈":2, "⺄":1, "⺉":2, "⺊":2, "⺌":3, "⺍":3, "⺘":3,
          "⺗":4, "⺖":3, "⺡":3, "⺣":4, "⺮":6, "⺾":3, "⻌":3, "⻏":2, "⻖":2,
          "⻂":5, "⺧":4, "⺁":2, "⺀":2, "⻊":7, "⺲":5, "⺶":6, "⺹":4,
          "⻗":8, "⻃":6, "⻍":4}
# Clear two-part stroke groups where the ideograph is itself an IDS leaf.
MANUAL = {"人":("左右",1,1), "八":("左右",1,1), "入":("左右",1,1),
          "二":("上下",1,1), "儿":("左右",1,1), "川":("左中右",1,2),
          "三":("上中下",1,2), "合":("上下",3,3), "会":("上下",3,3),
          "雨":("上下",1,7), "龍":("左右",9,7), "心":("左右",1,3)}


def totals(text):
    table = {**EXTRAS, **{chr(code):1 for code in range(0x31C0,0x31E6)}}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        span, value = line.split("\t")
        ends = [int(part,16) for part in span.split("..")]
        for code in range(ends[0], ends[-1]+1):
            table[chr(code)] = int(value.split()[0])
    return table


def strokes(tokens, counts):
    token = next(tokens)
    if token in BINARY or token in TERNARY:
        parts = [strokes(tokens,counts) for _ in range(3 if token in TERNARY else 2)]
        if not all(parts):
            return None
        return sum(parts)
    return counts.get(token)


def split(glyph, fields, counts):
    total = counts.get(glyph)
    if not total or total < 2:
        return None
    if glyph in MANUAL:
        shape, left, right = MANUAL[glyph]
        assert left+right==total
        return shape, left, right
    variants = [v for v in fields if v.startswith("^") and "$" in v]
    if not variants:
        return None
    # Use the G form if it exists. Do not search other variants for a preferred outcome.
    record = next((v for v in variants if "G" in v.split("$",1)[1]), variants[0])
    ids = record[1:].split("$",1)[0]
    if not ids or ids[0] not in SHAPES or re.search(r"[？{}〾⿾⿿]", ids):
        return None
    tokens = iter(ids[1:])
    try:
        parts = [strokes(tokens,counts) for _ in range(3 if ids[0] in TERNARY else 2)]
    except StopIteration:
        return None
    if next(tokens,None) is not None or not all(parts) or sum(parts)!=total:
        return None
    return SHAPES[ids[0]],parts[0],sum(parts[1:])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("ids", type=Path)
    ap.add_argument("total_strokes", type=Path)
    args=ap.parse_args()
    inputs=[args.ids.read_bytes(),args.total_strokes.read_bytes()]
    if [hashlib.sha256(data).hexdigest() for data in inputs]!=DIGESTS:
        raise SystemExit("Input versions differ. Review the source change before rebuilding.")
    counts=totals(inputs[1].decode("utf-8-sig"))
    rows={}
    for record in inputs[0].decode("utf-8-sig").splitlines():
        if not record.startswith("U+"):
            continue
        _, glyph, *fields=record.split("\t")
        if len(glyph)!=1:
            continue
        parts=split(glyph,fields,counts)
        if parts:
            rows[glyph]=parts
    lines=["字\t分法\t上数\t下数\t全画"]
    for g,(shape,a,b) in sorted(rows.items()):
        lines.append(f"{g}\t{shape}\t{a}\t{b}\t{a+b}")
    OUT.write_text("\n".join(lines)+"\n",encoding="utf-8",newline="\n")
    print(len(rows),Counter(value[0] for value in rows.values()))


if __name__=="__main__":
    main()
