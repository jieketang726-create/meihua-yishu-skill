#!/usr/bin/env node
'use strict';
const { parseArgs } = require('node:util');
const E = require('./engine.cjs');
const K = require('./knowledge.cjs');

const { sources } = K;
const {lineName} = E;
const {scenes,windows,goals}=require('./context.cjs');
const {topics}=require('./interpret.cjs');

const HELP = `梅间 · 梅花易数 v${E.SKILL_VERSION}
  node scripts/meihua.cjs numbers 6 3 5      三个正整数，依三字占分组移用
  node scripts/meihua.cjs character 梅         一字占，按输入字形分画
  node scripts/meihua.cjs lookup 天时          查条目、条件和页码
  node scripts/meihua.cjs sources             列出书目和覆盖范围

排卦可加 --topic general|weather|planning|transaction|recognition|travel|meeting|lost|marriage|sensitive
复算时可加 --at 2026-06-01T15:00（北京时间），只确定时辰，不可单独起卦。
--intent ${Object.keys(goals).join('|')}
--scene ${scenes.join('|')}
--window ${Object.keys(windows).join('|')}
--month-branch 子（已核月支，unknown 可略去）或 --season 春|夏|秋|冬|季土
--observation seen|heard|thought|mixed|none  仅标记当时确有的观察类型
--rounds 0|1|2 已补问轮数，--direct 跳过补问，--version 查看安装版本。
可用 --question "原问"。选择固定专题可避免在命令行留下原问。追问不重排。
--json 返回结构化结果和五卦表，--compact 压缩排盘 JSON 的引文，--details 展开文字版依据。`;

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
function diagram(c) {
  const roles=Object.keys(phases);
  const row=(label,callback)=>'| '+[label,...roles.map(callback)].join(' | ')+' |';
  return [
    row('本卦爻位',r=>phases[r]),
    '|:---:|:---:|:---:|:---:|:---:|:---:|',
    row('卦名',r=>c[r].name),
    row('上卦',r=>sign(c[r].upper)),
    ...[5,4,3,2,1,0].map(i=>row(lineName(i,c.base.lines[i]),r=>{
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
function monthText(m) {
  return [m.branch?m.branch+'月':m.season,m.dominant?m.dominant+'旺':null,m.note].filter(Boolean).join(' · ');
}
function describe(detail,details) {
  const {guide,movement:m,forces,season,comparison:c,parts,external}=detail;
  const byKey=key=>parts.find(p=>p.key===key).label;
  const labels=keys=>keys.map(byKey).join('、');
  const out=[`${m.line}${m.change}，${positions[m.side]}卦由${m.from}变${m.to}。可看${m.stage}。`,
    '对照目标  '+c.target, c.transition+'。'+c.timing, monthText(season.month)];
  if (season.variant) out.push(season.variant);
  const states=season.states.filter(s=>!['未定','未列旺衰'].includes(s.state));
  if (states.length) out.push(states.map(s=>byKey(s.key)+s.name+s.element+' '+s.state).join('，'));
  if (guide) {
    out.push('候选取象  '+guide.options.map(i=>i.trigram+'可取'+i.analogy).join('，')+'。',guide.limit+'。');
    out.push(`错卦${guide.opposite.name} · ${guide.opposite.check}`,`综卦${guide.reversed.name} · ${guide.reversed.check}`);
  }
  if (details) {
    if (c.alternatives.length) out.push('辨别  '+c.alternatives.join(' / '));
    out.push(...[c.attainable,c.blocked].map(a=>(labels(a.evidence)||'无直接线索')+' · '+a.check));
    for (const [key,label] of Object.entries({bodyParty:'体党',useParty:'用党',sharedParty:'两边同类',drain:'耗泄'})) {
      if (forces[key].length) out.push(label+'  '+labels(forces[key]));
    }
    for (const link of forces.chains) out.push(byKey(link.source)+'制'+byKey(link.affected)+' · '+link.effect+'，'+link.scope);
    out.push(forces.rule,m.scope);
    if (external) out.push(external.use);
  }
  return out;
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
  if (r.detail) out.push(...describe(r.detail,details));
  if (r.weatherSeason) out.push(monthText(r.weatherSeason));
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
      compact:{type:'boolean'},version:{type:'boolean'},'month-branch':{type:'string'},season:{type:'string'},
      scene:{type:'string'},window:{type:'string'},observation:{type:'string'},rounds:{type:'string'},direct:{type:'boolean'},
      intent:{type:'string'}, at:{type:'string'}, topic:{type:'string'}, help:{type:'boolean',short:'h'} } });
  if (values.version) return E.SKILL_VERSION;
  if (values.help || !command) return HELP;
  if (['lookup','sources'].includes(command) && Object.keys(values).some(k=>!['details','json'].includes(k))) {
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
    if (values.topic!==undefined && !Object.hasOwn(topics,values.topic)) throw new Error('专题无效，使用 --help 查看用法。');
    if (values.rounds!==undefined && !/^[012]$/.test(values.rounds)) throw new Error('补问轮数应为 0、1 或 2。');
    if (values.compact && !values.json) throw new Error('--compact 需要配合 --json。');
    const chart = calculate(command, args, values.at);
    const opts={scene:values.scene,window:values.window,monthBranch:values['month-branch'],season:values.season,
      observation:values.observation,rounds:Number(values.rounds??0),direct:values.direct};
    const reading = K.evidence(chart, values.question, values.topic, values.intent,opts);
    if (values.compact) reading.references=reading.references.map(({id})=>id);
    result = { skillVersion:E.SKILL_VERSION,chart, table:diagram(chart), notes:metadata(chart), reading };
    render = () => textChart(result, values.details);
  }
  return values.json ? JSON.stringify(result, null, values.compact?0:2) : render();
}

module.exports = { calculate, cli, diagram, lineName };
if (require.main === module) {
  try { console.log(cli(process.argv.slice(2))); }
  catch (err) {
    console.error(err.code?.startsWith('ERR_PARSE_ARGS') ? '命令参数有误，使用 --help 查看用法。' : err.message);
    process.exitCode = 2;
  }
}
