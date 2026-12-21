'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dir = path.join(__dirname, '../skills/meihua-yishu');
const script = path.join(dir, 'scripts/classic.cjs');
const { verse } = require(script);
const { structure } = require(path.join(dir, 'scripts/engine.cjs'));
const data = require(path.join(dir, 'references/data/zhouyi.json'));

test('《周易》按文王卦序收齐经传；384 个爻名与排卦独立比对', () => {
  const names = `乾 坤 屯 蒙 需 訟 師 比 小畜 履 泰 否 同人 大有 謙 豫
    隨 蠱 臨 觀 噬嗑 賁 剝 復 无妄 大畜 頤 大過 習坎 離 咸 恆
    遯 大壯 晉 明夷 家人 睽 蹇 解 損 益 夬 姤 萃 升 困 井
    革 鼎 震 艮 漸 歸妹 豐 旅 巽 兌 渙 節 中孚 小過 既濟 未濟`.split(/\s+/u);
  assert.equal(data.hexagrams.length, 64);
  assert.deepEqual(data.hexagrams.map(h => h.name), names);
  const seen = new Set();
  for (let upper = 1; upper <= 8; upper++) for (let lower = 1; lower <= 8; lower++) {
    for (let m = 1; m <= 6; m++) {
      const { base: { number }, movingName } = structure(upper, lower, m);
      const raw = data.hexagrams[number - 1];
      const v = verse(number, m);
      assert.equal(raw.lines.length, 6);
      assert.equal(v.number, number);
      assert.equal(v.name, names[number - 1]);
      assert.equal(v.line.name, movingName, `${v.name}第${m}爻`);
      assert.deepEqual(v.line, raw.lines[m - 1]);
      assert.equal('lines' in v, false);
      assert.equal('extra' in raw, number <= 2);
      assert.equal('extra' in v, number <= 2);
      assert.equal(v.source, data.source);
      assert.equal(v.license, 'CC-BY-SA-4.0');
      assert.ok(v.url.endsWith(`/${data.revision}/KR1a0001_${String(number).padStart(3, '0')}.txt`));
      for (const text of [v.statement, v.tuan, v.image, v.line.text, v.line.image]) {
        assert.match(text, /\p{Unified_Ideograph}.*[。？！]$/u);
        assert.doesNotMatch(text, /[<>¶\s�]|《(?:文言|彖|象)》曰：/u);
      }
      seen.add(`${number}-${m}`);
    }
  }
  assert.equal(seen.size, 384);
});

test('乾坤的用九、用六与所选爻分别返回，不作为第七爻', () => {
  const qian = verse(1, 1);
  assert.equal(qian.statement, '元亨，利貞。');
  assert.match(qian.tuan, /^大哉「乾元」.*萬國咸寧。$/u);
  assert.equal(qian.image, '天行健，君子以自強不息。');
  assert.deepEqual(qian.line, { name: '初九', text: '潛龍勿用。', image: '「潛龍勿用」、陽在下也。' });
  assert.equal(verse(1, 5).line.text, '飛龍在天，利見大人。');
  assert.deepEqual(qian.extra, { name: '用九', text: '見群龍无首，吉。', image: '「用九」、天德不可為首也。' });
  const kun = verse(2, 6);
  assert.equal(kun.line.text, '龍戰于野，其血玄黃。');
  assert.deepEqual(kun.extra, { name: '用六', text: '利永貞。', image: '「用六永貞」，以大終也。' });
  qian.extra.text = kun.line.text = '';
  assert.ok(verse(1, 1).extra.text && verse(2, 6).line.text);
});

test('跨分段的大象、卦辞中的重名、底本异字与末爻均保留', () => {
  assert.match(verse(10, 1).statement, /^履虎尾/);
  assert.equal(verse(31, 1).image, '山上有澤，《咸》。君子以虛受人。');
  assert.match(verse(49, 1).statement, /^巳日乃孚/);
  assert.equal(verse(62, 2).line.text, '過其祖，遇其妣。不及其君，遇其臣。无咎。');
  assert.deepEqual(verse(64, 6).line, {
    name: '上九', text: '有孚于飲酒，无咎。濡其首，有孚失是。', image: '「飲酒濡首」、亦不知節也。'
  });
});

test('越界、非整数与隐式转换均报错', () => {
  for (const bad of [undefined, null, '1', true, 0, -1, 1.5, NaN, Infinity, 65]) {
    assert.throws(() => verse(bad, 1), /文王卦序/);
    assert.throws(() => verse(1, bad), /动爻/);
  }
  for (const number of [1, 2]) assert.throws(() => verse(number, 7), /动爻/);
});

test('资料缺失、截断或合法 JSON 中经文被换字时明确报错，不污染原包', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meihua-classic-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const copy = path.join(tmp, 'scripts/classic.cjs');
  const file = path.join(tmp, 'references/data/zhouyi.json');
  fs.mkdirSync(path.dirname(copy));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(script, copy);
  const local = require(copy);
  assert.throws(() => local.verse(1, 1), /资料缺失.*zhouyi\.json/);
  const original = fs.readFileSync(path.join(dir, 'references/data/zhouyi.json'), 'utf8');
  for (const damaged of ['{', original.replace('飛龍在天', '潛龍勿用')]) {
    fs.writeFileSync(file, damaged);
    assert.throws(() => local.verse(1, 1), /校验失败.*zhouyi\.json/);
  }
  fs.writeFileSync(file, original);
  assert.deepEqual(local.verse(1, 1), verse(1, 1));
});
