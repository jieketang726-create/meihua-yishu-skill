"""Build the offline Zhouyi from the pinned Kanseki Repository TLS transcription.

Pass the directory containing KR1a0001_001.txt through KR1a0001_064.txt.
See skills/meihua-yishu/references/classic.md for provenance and licensing.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'skills/meihua-yishu/references/data/zhouyi.json'
REVISION = '8284adbf9e3435d713180e24f05bf75f8b7d1d96'
SHA256 = 'd8374bc8d79bfdd8542765250057e2b6078b7004fbdac63665df5bc4ce90fa11'


def after(text, prefix):
    if not text.startswith(prefix) or len(text) == len(prefix):
        raise ValueError(f'Expected {prefix} followed by text, got {text[:24]}')
    return text[len(prefix):]


def parse(number, text):
    # Remove layout only. Do not normalize glyphs, punctuation or quotations.
    compact = re.sub(r'[\s¶]', '', text)
    if number in (1, 2):
        compact = compact.split('《文言》曰：', 1)[0].rsplit('<pb:', 1)[0]
    _, heading, statement, *sections = re.split(
        rf'<pb:KR1a0001_tls_{number:03d}-\d+a>', compact)
    name = re.match(r'\*\*《(.+?)第', heading)[1]
    statement = after(statement, f'《{name}》')
    # Only the glyph paired with lower and upper trigram names identifies the figure.
    glyph = chr(0x4DC0 + number - 1)
    lower, upper = re.search(glyph + r'(.)下(.)上$', heading).groups()
    bits = '坤震坎兌艮離巽乾'
    pattern = bits.index(lower) | (bits.index(upper) << 3)
    labels = ['九' if pattern & (1 << i) else '六' for i in range(6)]
    names = ['初' + labels[0], *(a+b for a, b in zip(labels[1:5], '二三四五')), '上' + labels[5]]
    if number in (1, 2):
        names.append('用九' if number == 1 else '用六')

    if number == 1:
        # 乾: seven line texts precede the 彖; all eight 象 share a single block.
        *texts, tuan, images = sections
        sentences = images.split('。')
        if len(sentences) != 9 or sentences[-1]:
            raise ValueError('Expected eight sentences in 乾象')
        image, *small = [s + '。' for s in sentences[:-1]]
    else:
        tuan, image, *pairs = sections
        if number == 31:  # 咸: the 大象 spans blocks 4a and 5a.
            image += pairs.pop(0)
        texts = pairs[::2]
        small = [after(block, '《象》曰：') for block in pairs[1::2]]

    lines = []
    for label, block, line_image in zip(names, texts, small, strict=True):
        separator = '、' if number == 1 and label == '初九' else '：'
        lines.append({'name': label, 'text': after(block, label + separator), 'image': line_image})
    entry = {'number': number, 'name': name, 'statement': statement,
             'tuan': after(tuan, '《彖》曰：'), 'image': after(image, '《象》曰：'),
             'lines': lines[:6]}
    if len(lines) == 7:
        entry['extra'] = lines[6]
    return entry


def build(directory):
    inputs = [(directory / f'KR1a0001_{n:03d}.txt').read_bytes() for n in range(1, 65)]
    if hashlib.sha256(b''.join(inputs)).hexdigest() != SHA256:
        raise ValueError(f'Unexpected input. Use KR1a0001 at {REVISION} with LF line endings.')
    records = []
    for n, raw in enumerate(inputs, 1):
        try:
            records.append(parse(n, raw.decode('utf-8')))
        except (ValueError, AttributeError, TypeError) as exc:
            raise ValueError(f'KR1a0001_{n:03d}.txt: {exc}') from exc
    data = {
        'source': '《周易》· Kanseki Repository / TLS · KR1a0001',
        'repository': 'https://github.com/kanripo/KR1a0001',
        'revision': REVISION,
        'credit': '© Kanseki Repository；© TLS Project。梅间摘录、去排版标记并分卦分爻。',
        'license': 'CC-BY-SA-4.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by-sa/4.0/',
        'hexagrams': records,
    }
    return (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--check', action='store_true', help='Compare without writing.')
    args = parser.parse_args()
    contents = build(args.directory)
    if args.check:
        if OUT.read_bytes() != contents:
            raise SystemExit('Bundled zhouyi.json differs from the rebuilt edition.')
    else:
        OUT.write_bytes(contents)
    print(hashlib.sha256(contents).hexdigest(), OUT.name)


if __name__ == '__main__':
    main()
