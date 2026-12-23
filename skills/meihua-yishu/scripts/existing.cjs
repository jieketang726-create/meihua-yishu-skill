'use strict';
// An observation of a completed chart, never an input to either casting method.
const E = require('./engine.cjs');
const fields = ['base','lines','upper','lower','moving','changed','mutual','opposite','reversed','body','use','source','at'];
const aliases = new Map();
const variants = new Map('為为 澤泽 風风 訟讼 師师 謙谦 隨随 蠱蛊 臨临 觀观 賁贲 剝剥 復复 頤颐 過过 離离 恆恒 遯遁 壯壮 晉晋 損损 昇升 無无 豐丰 漸渐 歸归 兌兑 渙涣 節节 濟济 習习'.split(' ').map(p=>[...p]));
const norm = s => String(s).normalize('NFKC').trim().replace(/\s+/gu,'').replace(/卦$/u,'')
  .replace(/[\u3400-\u9fff]/gu,c=>variants.get(c) || c);
for (const [pair, {name,number}] of Object.entries(E.hexagrams)) {
  const [upper,lower] = Array.from(pair,Number);
  const hex = E.hexagram(upper,lower);
  for (const key of [name, upper===lower ? name[0] : name.slice(2), String(number), String.fromCodePoint(0x4dbf+number)]) {
    aliases.set(key,hex);
  }
}
function resolveHex(value, label='本卦') {
  const key=norm(value);
  const h=aliases.get(key==='习坎'?'坎':key);
  if (!h) throw new Error(`${label}未识别，请核对卦名或文王卦序（1–64）。`);
  return {...h,lines:[...h.lines]};
}
function trigram(s) {
  const n=norm(s);
  const t=E.trigrams.find(t=>[t.name,t.image,String(t.number)].includes(n));
  if (!t) throw new Error('上下卦各用一个卦名或先天数 1–8。');
  return t.number;
}
function lineValue(value, base) {
  const s=norm(value).replace(/動/g,'动').replace(/动$/,'');
  const index=base.lines.findIndex((v,i)=>[String(i+1),'一二三四五六'[i],E.lineName(i,v)].includes(s));
  if (index<0) throw new Error('动爻须为自下 1–6，或与本卦阴阳相符的爻名；请核对动爻。');
  return index+1;
}
function assertSide(value,side,label) {
  if (value===undefined) return;
  if (![side,side==='upper'?'上':'下'].includes(norm(value))) throw new Error(`${label}位置和动爻不符，请核对原图。`);
}
function clockOnlyNote(chart,clock) {
  if (chart.method!=='existing' || chart.clock || typeof clock!=='string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock) ||
      (chart.clockOnly!==undefined && clock!==chart.clockOnly)) {
    throw Error('仅在原盘只知北京时间时使用 --clock-only HH:mm，不与完整日期合用。');
  }
  const {branch,hourBranch}=E.hourInfo(Number(clock.slice(0,2)));
  return '原盘只知北京时间 '+clock+'，属'+branch+'时（'+hourBranch+'）。日期未给，保留原爻，不据钟点推季节。';
}
function existing(raw,clockOnly) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('只接受一份原盘字段对象。');
  for (const [k,v] of Object.entries(raw)) {
    if (!fields.includes(k)) throw new Error('原盘含未识别字段；只传卦象和原时刻，不传报数、问题或图片路径。');
    if (!(typeof v==='string' && v.trim() && v.length<=48) &&
        !(Number.isInteger(v) && !['lines','at','source'].includes(k))) throw new Error(`请核对原盘 ${k} 字段。`);
  }
  const source=raw.source??'text';
  if (!['text','screenshot'].includes(source)) throw new Error('原盘来源为 text 或 screenshot。');
  const bases=[];
  if (raw.base!==undefined) bases.push(resolveHex(raw.base));
  if (raw.upper!==undefined || raw.lower!==undefined) {
    if (raw.upper===undefined || raw.lower===undefined) throw new Error('请同时提供上卦与下卦。');
    bases.push(E.hexagram(trigram(raw.upper),trigram(raw.lower)));
  }
  if (raw.lines!==undefined) {
    const bits=norm(raw.lines).replace(/[陽阳]/g,'1').replace(/[陰阴]/g,'0');
    if (!/^[01]{6}$/.test(bits)) throw new Error('本卦六爻从下往上，阳 1、阴 0，共六位。');
    const tri=part=>E.trigrams.find(t=>t.lines.join('')===part).number;
    bases.push(E.hexagram(tri(bits.slice(3)),tri(bits.slice(0,3))));
  }
  if (!bases.length) throw new Error('请提供本卦名、上下卦或自下而上的六爻。');
  const [base]=bases;
  if (bases.some(b=>b.number!==base.number)) throw new Error('本卦、上下卦或爻画冲突，请核对自下而上的顺序。');
  let moving=raw.moving===undefined?null:lineValue(raw.moving,base);
  if (raw.changed!==undefined) {
    const other=resolveHex(raw.changed,'变卦');
    const diff=base.lines.flatMap((v,i)=>v===other.lines[i]?[]:[i+1]);
    if (diff.length!==1) throw new Error(`本变相差 ${diff.length} 爻，本工具只处理单动爻原盘；请核对本、变两列。`);
    if (moving && moving!==diff[0]) throw new Error(`动爻与本变不符：两卦只在自下第 ${diff[0]} 爻不同，请核图。`);
    moving=diff[0];
  }
  if (!moving) throw new Error('还缺动爻或变卦，请核对原盘，不另起。');
  const c=E.structure(base.upper,base.lower,moving);
  assertSide(raw.body,c.tiPosition,'体卦');
  assertSide(raw.use,c.tiPosition==='upper'?'lower':'upper','用卦');
  for (const [k,label] of [['mutual','互卦'],['opposite','错卦'],['reversed','综卦']]) {
    if (raw[k]===undefined) continue;
    const shown=resolveHex(raw[k],label);
    if (c[k].number===shown.number) continue;
    // Other applications may use the base directly for pure Qian/Kun.
    if (k==='mutual' && c.mutualSource==='changed' && shown.number===base.number) {
      c.mutual=shown;
      c.mutualSource='base';
    } else throw new Error(`${label}与本卦结构不符，请检查列名与爻画，确认后再解。`);
  }
  const clock=raw.at===undefined?null:E.clockAt(raw.at);
  const clockText=clockOnly!==undefined?clockOnlyNote({method:'existing',clock},clockOnly):
    clock?`原盘北京时间 ${clock.beijing.replace('T',' ')}，仅作时令参考。`:'原时刻未提供，不用当前时间补盘。';
  const inferred=raw.moving===undefined;
  const input={source,base:base.name,moving:c.movingName,changed:c.changed.name,mutual:c.mutual.name};
  return {...c,method:'existing',version:'meijian-existing-v1',clock,...(clockOnly===undefined?{}:{clockOnly}),input,
    verification:{source,inferredMoving:inferred,observed:Object.keys(raw).sort(),
      derived:['mutual','changed','opposite','reversed'].filter(k=>raw[k]===undefined)},
    steps:[`${source==='screenshot'?'截图':'文字'}原盘 · 只解卦，不重起、不加时。`,
      `${base.name} ${c.movingName}动 → ${c.changed.name}。${inferred?'动爻由本变唯一差异反推。':''}`,
      clockText]};
}
module.exports={existing,fields,resolveHex,clockOnlyNote};
