// 梅间的独立排卦实现。爻数组自下而上，卦序按文王六十四卦。
'use strict';
const SKILL_VERSION = '3.6.1';
const VERSION = 'meijian-sancai-hour-v1';
const fs = require('node:fs');
const path = require('node:path');
const trigramData = [
  ['乾', '天', '金', 7], ['兑', '泽', '金', 3], ['离', '火', '火', 5], ['震', '雷', '木', 1],
  ['巽', '风', '木', 6], ['坎', '水', '水', 2], ['艮', '山', '土', 4], ['坤', '地', '土', 0]
];
const trigrams = trigramData.map(([name, image, element, bits], index) => ({
  number: index + 1, name, image, element, lines: [0, 1, 2].map(i => (bits >> i) & 1)
}));
// King Wen order, each pair specifies upper / lower trigram numbers.
const pairs = ['11','88','64','76','61','16','86','68','51','12','81','18','13','31','87','48',
  '24','75','82','58','34','73','78','84','14','71','74','25','66','33','27','45',
  '17','41','38','83','53','32','67','46','72','54','21','15','28','85','26','65',
  '23','35','44','77','57','42','43','37','55','22','56','62','52','47','63','36'];
const names = ['乾为天','坤为地','水雷屯','山水蒙','水天需','天水讼','地水师','水地比','风天小畜','天泽履',
  '地天泰','天地否','天火同人','火天大有','地山谦','雷地豫','泽雷随','山风蛊','地泽临','风地观',
  '火雷噬嗑','山火贲','山地剥','地雷复','天雷无妄','山天大畜','山雷颐','泽风大过','坎为水','离为火',
  '泽山咸','雷风恒','天山遁','雷天大壮','火地晋','地火明夷','风火家人','火泽睽','水山蹇','雷水解',
  '山泽损','风雷益','泽天夬','天风姤','泽地萃','地风升','泽水困','水风井','泽火革','火风鼎',
  '震为雷','艮为山','风山渐','雷泽归妹','雷火丰','火山旅','巽为风','兑为泽','风水涣','水泽节',
  '风泽中孚','雷山小过','水火既济','火水未济'];
const hexagrams = Object.fromEntries(pairs.map((pair, i) => [pair, { name: names[i], number: i + 1 }]));
const remainder = (value, divisor) => value % divisor || divisor;
function trigramFromLines(lines) {
  return trigrams.find(t => t.lines.every((line, i) => line === lines[i])).number;
}
function hexagram(upper, lower) {
  return { ...hexagrams[`${upper}${lower}`], upper, lower, lines: [...trigrams[lower - 1].lines, ...trigrams[upper - 1].lines] };
}
function fromLines(lines) { return hexagram(trigramFromLines(lines.slice(3)), trigramFromLines(lines.slice(0, 3))); }
const generates = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const controls = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
function relation(ti, yong) {
  if (ti === yong) return '比和';
  if (generates[yong] === ti) return '用生体';
  if (generates[ti] === yong) return '体生用';
  return controls[ti] === yong ? '体克用' : '用克体';
}
function lineName(index, yang) {
  if (!Number.isInteger(index) || index<0 || index>5 || ![0,1].includes(yang)) throw new Error('爻位或阴阳无效。');
  const fn = yang ? '九' : '六';
  return index===0 ? '初'+fn : index===5 ? '上'+fn : fn+'一二三四五六'[index];
}
function structure(upper, lower, movingLine) {
  if (![upper, lower].every(n => Number.isInteger(n) && n >= 1 && n <= 8) || !Number.isInteger(movingLine) || movingLine < 1 || movingLine > 6) throw new Error('卦数或动爻不在有效范围内。');
  const base = hexagram(upper, lower);
  const changedLines = [...base.lines];
  changedLines[movingLine - 1] ^= 1;
  const changed = fromLines(changedLines);
  const opposite = fromLines(base.lines.map(line => 1-line));
  const reversed = fromLines([...base.lines].reverse());
  const mutualSource = base.lines.every(x => x === base.lines[0]) ? 'changed' : 'base';
  const source = mutualSource === 'changed' ? changed.lines : base.lines;
  const mutual = fromLines([...source.slice(1, 4), ...source.slice(2, 5)]);
  const tiPosition = movingLine <= 3 ? 'upper' : 'lower';
  const ti = trigrams[(tiPosition === 'upper' ? upper : lower) - 1];
  const yong = trigrams[(tiPosition === 'upper' ? lower : upper) - 1];
  return { version: VERSION, base, mutual, changed, opposite, reversed, mutualSource, movingLine,
    movingName:lineName(movingLine-1,base.lines[movingLine-1]), tiPosition, ti, yong,
    relation: relation(ti.element, yong.element) };
}

const branches = '子丑寅卯辰巳午未申酉戌亥';
function hourInfo(hour) {
  if (!Number.isInteger(hour) || hour<0 || hour>23) throw new Error('请核对北京时间的小时。');
  const hourBranch = Math.floor((hour+1)/2)%12+1;
  return { hourBranch, branch:branches[hourBranch-1] };
}
function clockAt(at = new Date()) {
  let beijing;
  if (at instanceof Date && Number.isFinite(at.getTime())) {
    beijing = new Date(at.getTime() + 8*3600000).toISOString().slice(0,16);
  } else if (typeof at === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) {
    const parsed = new Date(at + ':00+08:00');
    if (Number.isFinite(parsed.getTime()) && clockAt(parsed).beijing===at) beijing=at;
  }
  if (!beijing) throw new Error('请使用有效的起卦时间，北京时间 YYYY-MM-DDTHH:mm。');
  return { beijing, utcOffset:'+08:00', ...hourInfo(Number(beijing.slice(11,13))) };
}
function cast(a, b, subtotal, input, method, firstStep, at) {
  const clock = clockAt(at);
  const total = subtotal + clock.hourBranch;
  const upper = remainder(a,8), lower = remainder(b,8), moving = remainder(total,6);
  return { ...structure(upper,lower,moving), method, input, sums:[a,b,total], clock, subtotal,
    steps:[firstStep, `上数 ${a} 取 ${upper}（${trigrams[upper-1].name}），下数 ${b} 取 ${lower}（${trigrams[lower-1].name}）。`,
      `北京时间 ${clock.beijing.replace('T',' ')}，${clock.branch}时取 ${clock.hourBranch}，${subtotal} + ${clock.hourBranch} = ${total}，除六余 ${total%6}，取第 ${moving} 爻。`] };
}
function byNumbers(numbers, at) {
  if (!Array.isArray(numbers) || numbers.length !== 3 ||
      !numbers.every(n => Number.isSafeInteger(n) && n>0 && n<=999999999999)) {
    throw new Error('请报三个正整数，每个最多十二位，用空格或逗号分开。');
  }
  const [a,b,c] = numbers;
  return cast(a, b+c, a+b+c, [...numbers], 'numbers',
    `按三字占的分组移用于三数。首数 ${a} 为上数，后两数 ${b} + ${c} 为下数，三数之和再加时辰数取爻。`, at);
}

let glyphData;
function glyphInfo(glyph) {
  if (typeof glyph!=='string' || !/^\p{Unified_Ideograph}$/u.test(glyph)) {
    throw new Error('字占只收一个汉字，请单独给一个字或改报三个正整数。');
  }
  glyphData ??= '\n'+fs.readFileSync(path.join(__dirname,'../references/data/characters.tsv'),'utf8');
  const i = glyphData.indexOf('\n'+glyph+'\t');
  if (i < 0) throw new Error('该字缺少可靠的分画依据。请另给一个结构清楚的汉字，如“梅”，或改报三个数。');
  const end = glyphData.indexOf('\n',i+1);
  const [,layout,one,two,sum] = glyphData.slice(i+1,end<0 ? undefined : end).trim().split('\t');
  const first = Number(one), second = Number(two), total=Number(sum);
  const positions = { 左右:['左','右'], 上下:['上','下'], 外内:['外','内'],
    左中右:['左','中右合计'], 上中下:['上','中下合计'] }[layout];
  if (!positions || !Number.isInteger(first) || !Number.isInteger(second) ||
      first<1 || second<1 || first+second!==total) throw new Error('字形表校验失败，请重新下载完整技能。');
  return {glyph, layout, positions, first, second, total};
}
function byCharacter(glyph, at) {
  const spec = glyphInfo(glyph);
  const {layout,positions:[a,b],first,second,total} = spec;
  const note = layout==='左右' ? '依左右分画' :
    layout.length===3 ? '按三部件分组约定' : '依上下或内外扩展取法';
  return { ...cast(first,second,total,glyph,'character',
    `“${glyph}”${note}，${a} ${first} 画，${b} ${second} 画，共 ${total} 画。`, at), character:spec };
}
module.exports = { VERSION, SKILL_VERSION, lineName, trigrams, hexagrams, hexagram, structure, clockAt, hourInfo, byNumbers, byCharacter, glyphInfo, remainder, relation };
