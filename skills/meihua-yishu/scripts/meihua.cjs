#!/usr/bin/env node
'use strict';
const { parseArgs } = require('node:util');
const E = require('./engine.cjs');
const K = require('./knowledge.cjs');

const { sources } = K;

const HELP = `梅间 · 梅花易数
  node scripts/meihua.cjs numbers 6 3 5      三个正整数，依三字占分组移用
  node scripts/meihua.cjs character 梅         一字占，按输入字形分画
  node scripts/meihua.cjs lookup 天时          查条目、条件和页码
  node scripts/meihua.cjs sources             列出书目和覆盖范围

排卦可加 --topic general|weather|planning|transaction|recognition|travel|meeting|lost|marriage|sensitive
复算时可加 --at 2026-06-01T15:00（北京时间），只确定时辰，不可单独起卦。
另可指定 --intent result|deadline|reply|slot|choice|recovery|trend|cause|unclear。
可用 --question "原问"。选择固定专题可避免在命令行留下原问。追问不重排。
--json 返回结构化结果和五卦表，--details 展开摘要和定位。`;

function calculate(command, args, at) {
  if (command === 'numbers') {
    const input = args.join(' ').normalize('NFKC').trim().split(/[\s,、]+/u);
    if (input.length!==3 || !input.every(x => /^[0-9]{1,12}$/.test(x))) {
      throw new Error('请报三个正整数，按顺序用空格、顿号或逗号隔开。');
    }
    return E.byNumbers(input.map(Number),at);
  }
  if (command === 'character' && args.length===1) return E.byCharacter(args[0],at);
  throw new Error('新起一卦只需三个正整数或一个汉字，用 --help 查看示例。');
}

const phases = { base:'本卦', mutual:'互卦', changed:'变卦', opposite:'错卦', reversed:'综卦' };
const positions = { upper:'上',lower:'下' };
const sign = n => E.trigrams[n-1].name + E.trigrams[n-1].element;
const lineName = (index, yang) => {
  const fn = yang ? '九' : '六';
  return index===0 ? '初'+fn : index===5 ? '上'+fn : fn+'一二三四五六'[index];
};
function diagram(c) {
  const roles=Object.keys(phases);
  const row=(label,callback)=>'| '+[label,...roles.map(callback)].join(' | ')+' |';
  return [
    row('卦序',r=>phases[r]),
    '|:---:|:---:|:---:|:---:|:---:|:---:|',
    row('卦名',r=>c[r].name),
    row('上卦',r=>sign(c[r].upper)),
    ...[5,4,3,2,1,0].map(i=>row('初二三四五上'[i],r=>{
      const line = c[r].lines[i] ? '━━━━━' : '━━　━━';
      return r==='base' && i+1===c.movingLine ? line+' ◀' : line;
    })),
    row('下卦',r=>sign(c[r].lower)),
  ].join('\n');
}
function metadata(c) {
  const notes = [
    `${lineName(c.movingLine-1, c.base.lines[c.movingLine-1])}动（自下第 ${c.movingLine} 爻） · 体在${positions[c.tiPosition]} ${sign(c.ti.number)} · 用 ${sign(c.yong.number)} · ${c.relation}`,
    c.mutualSource === 'changed' ? '纯乾或纯坤，依异说从变卦取互。' : '按本卦二至四爻取下互，三至五爻取上互。'
  ];
  if (c.reversed.number===c.base.number) notes.push('本卦倒序不变，故综卦与本卦同名。');
  if (c.opposite.number===c.reversed.number) notes.push('本卦倒序恰与逐爻反转相同，故错、综同名。');
  return notes;
}
function textChart({chart:c,reading:r,table,notes},details) {
  const out = [...c.steps,'',table,'',...notes,'',r.label,r.guidance];
  for (const item of r.relations) {
    const rel={比和:'与原体比和',生体:'生原体',克体:'克原体',体克:'受原体所克',体生:'由原体所生'};
    out.push(`${phases[item.role]}${positions[item.position]} ${item.trigram}${item.element} · ${rel[item.relationToOriginalBody]}`);
  }
  for (const item of r.images) out.push(`${phases[item.role]}${positions[item.position]} ${item.trigram} · ${item.image}`);
  out.push(...r.analysis.signals);
  if (r.context) out.push(r.context.focus,r.context.changes);
  if (r.sourceStatus==='partial') out.push('部分资料缺失，只引用已核到的内容。');
  if (r.analysis.clarifier) out.push('仅在这个条件未知且会改变判断时问一句', r.analysis.clarifier);
  if (r.references.length) out.push('可查依据  ' + r.references.map(e=>e.id).join(' '));
  if (details) for (const e of r.references) out.push('',`${e.id}  ${e.title}`,e.summary,...e.conditions,e.citation);
  return out.join('\n');
}
const statuses = { reading: '按专题选用', editor_note: '编者说明', school_only: '流派对照', pending:'待核', comparison:'对照', historic:'旧法参考', supplement:'仅限拆字补充' };
function cli(argv) {
  const {values, positionals: [command,...args]} = parseArgs({ args: argv, allowPositionals: true,
    options: { json:{type:'boolean'}, details:{type:'boolean'}, question:{type:'string'},
      intent:{type:'string'}, at:{type:'string'}, topic:{type:'string'}, help:{type:'boolean',short:'h'} } });
  if (values.help || !command) return HELP;
  if (['lookup','sources'].includes(command) && (values.question !== undefined || values.topic !== undefined || values.at !== undefined || values.intent !== undefined)) {
    throw new Error('查资料无需指定问题或专题。');
  }
  let result, render;
  if (command === 'lookup') {
    if (args.length !== 1) throw new Error('请输入一个关键词或规则编号。');
    result = K.lookup(args[0]);
    render = () => result.map(e => [`${e.id} · ${e.title}（${statuses[e.use]}）`, e.summary, ...e.conditions, e.citation].join('\n')).join('\n\n')
      || '本版摘要未命中，可换关键词或查阅原书。';
  } else if (command === 'sources') {
    if (args.length) throw new Error('sources 不接受参数。');
    result = sources;
    const coverage = { reading:'部分规则已启用', comparison:'仅对照', catalogue:'仅书目' };
    render = () => sources.map(s => `${s.id}  ${s.title} · ${s.edition || s.publisher || '版次待核'} · ${coverage[s.coverage]}`).join('\n');
  } else {
    const chart = calculate(command, args, values.at);
    const reading = K.evidence(chart, values.question, values.topic, values.intent);
    result = { chart, table:diagram(chart), notes:metadata(chart), reading };
    render = () => textChart(result, values.details);
  }
  return values.json ? JSON.stringify(result, null, 2) : render();
}

module.exports = { calculate, cli, diagram, lineName };
if (require.main === module) {
  try { console.log(cli(process.argv.slice(2))); }
  catch (err) {
    console.error(err.code?.startsWith('ERR_PARSE_ARGS') ? '命令参数有误，使用 --help 查看用法。' : err.message);
    process.exitCode = 2;
  }
}
