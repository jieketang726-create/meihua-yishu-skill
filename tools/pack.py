"""Build a small, reproducible standalone skill archive from named public files."""
from pathlib import Path
import argparse
import subprocess
import hashlib
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "meihua-yishu"
FILES = (
    "SKILL.md", "LICENSE", "THIRD_PARTY.md", "agents/openai.yaml", "assets/plum.svg",
    "assets/reader.tpl", "scripts/make-reader.cjs", "scripts/readers.cjs", "scripts/readers.py", "references/readers.md",
    "scripts/zhiji.cjs", "references/zhiji.md", "references/data/zhiji.json",
    "references/data/readers.tsv", "references/data/examples.tsv",
    "scripts/context.cjs", "scripts/cast.py", "scripts/interpret.cjs", "scripts/engine.cjs", "scripts/knowledge.cjs", "scripts/meihua.cjs", "scripts/corpus.py",
    "scripts/study.cjs", "scripts/lessons.cjs", "scripts/learning.cjs", "references/study.md",
    "scripts/atlas.cjs", "scripts/casebook.cjs", "scripts/interpretation.cjs", "scripts/object-reading.cjs",
    "scripts/brief.cjs", "references/interpretation.md", "references/preface.md",
    "references/data/lifeng-images.tsv", "references/data/lifeng-trigrams.tsv", "references/data/lifeng-guides.tsv",
    "references/data/lifeng-reading.tsv", "references/data/lifeng-methods.tsv", "references/data/hexagram-sense.tsv",
    "references/data/reading-topics.tsv", "references/data/reading-cases.tsv",
    "references/data/practice.json",
    "references/data/study.json", "references/data/examples.json",
    "references/data/editions.json", "references/data/lifeng.json",
    "scripts/journey.cjs", "scripts/wenxin.cjs", "references/data/wenxin.json", "references/wenxin.md",
    "scripts/diagram.cjs", "scripts/imagery.cjs", "references/imagery.md",
    "scripts/season.cjs", "scripts/dynamics.cjs", "scripts/review.py",
    "scripts/existing.cjs", "scripts/screenshot.py", "scripts/domains.cjs", "scripts/strength.cjs",
    "scripts/ruling.cjs", "scripts/classic.cjs",
    "scripts/event-time.cjs", "scripts/situation.cjs", "scripts/explanation.cjs", "scripts/event.cjs", "scripts/weather.cjs", "references/event.md",
    "references/existing.md", "references/domains.md", "references/strength.md", "references/classic.md",
    "references/data/domains.json", "references/data/zhouyi.json",
    "references/judgment.md", "references/review.md", "references/data/scenes.json",
    "references/unseen.md", "references/schools.md", "references/method.md", "references/reading.md", "references/research.md",
    "references/data/characters.tsv", "references/data/hexagrams.tsv",
    "references/data/charts.csv", "references/data/rules.json", "references/data/cases.json",
    "references/data/fixtures.json", "references/data/locators.json", "references/data/sources.json"
)


def pack(with_reader: bool = False) -> None:
    if (ROOT / "LICENSE").read_bytes() != (SKILL / "LICENSE").read_bytes():
        raise ValueError("Keep the repository and skill licenses identical.")
    out = ROOT / "dist"
    out.mkdir(exist_ok=True)
    archive = out / (SKILL.name + ".zip")
    with zipfile.ZipFile(archive, "w") as zf:
        for relative in sorted(FILES):
            src = SKILL / relative
            if src.is_symlink() or not src.resolve().is_relative_to(SKILL.resolve()):
                raise ValueError("Expected a regular file in this skill.")
            entry = zipfile.ZipInfo(SKILL.name + "/" + relative, (2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            zf.writestr(entry, src.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(archive, "r") as zf:
        if zf.testzip() or len(zf.namelist()) != len(FILES):
            raise ValueError("The archive is incomplete.")
    result = hashlib.sha256(archive.read_bytes()).hexdigest() + "  " + archive.name + "\n"
    if with_reader:
        build = "process.stdout.write(require('./scripts/make-reader.cjs').build())"
        raw = subprocess.check_output(["node", "-e", build], cwd=SKILL)
        reader = out / "meijian-reader.html"
        if not raw.startswith(b"<!doctype html>") or b"<!--MODEL-->" in raw:
            raise ValueError("The offline reader is incomplete.")
        reader.write_bytes(raw)
        result += hashlib.sha256(raw).hexdigest() + "  " + reader.name + "\n"
    (out / "SHA256SUMS").write_bytes(result.encode("ascii"))
    print(result.strip())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--with-reader", action="store_true", help="Build the offline HTML reader as a separate asset (requires Node.js).")
    pack(parser.parse_args().with_reader)
