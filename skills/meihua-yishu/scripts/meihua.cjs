#!/usr/bin/env node
'use strict';
const { parseArgs } = require('node:util');
const E = require('./engine.cjs');
const K = require('./knowledge.cjs');

const { sources } = K;
const study=require('./study.cjs');
const readers=require('./readers.cjs');
const atlas=require('./atlas.cjs');
const brief=require('./brief.cjs');
const casebook=require('./casebook.cjs');
const {describe:describeReading}=require('./interpretation.cjs');
const {render:explain}=require('./explanation.cjs');
const {learn,learnText}=require('./learning.cjs');
const {lineName} = E;
const {scenes,windows,goals}=require('./context.cjs');
const {topics}=require('./interpret.cjs');
const {existing,fields}=require('./existing.cjs');
const {domains}=require('./domains.cjs');

const HELP = `梅间 · 梅花易数 v${E.SKILL_VERSION}
  node scripts/meihua.cjs numbers 6 3 5      三个正整数，依三字占分组移用
  node scripts/meihua.cjs character 梅         一字占，按输入字形分画
  node scripts/meihua.cjs existing 雷火丰 初九 --changed 雷山小过   只解原盘，不加时
  node scripts/meihua.cjs existing --lines 011011 --changed 风水涣 --source screenshot
  node scripts/meihua.cjs existing --stdin   从标准输入读取一份原盘 JSON
  可用 --base 卦名 或 --upper 上卦 --lower 下卦，--moving 爻名或自下 1–6；
  --changed 可反推动爻。可校验 --mutual、--opposite、--reversed、--body 上、--use 下。
  node scripts/meihua.cjs lookup 天时          查条目、条件和页码
  node scripts/meihua.cjs sources             列出原有 PDF 书目
  node scripts/meihua.cjs study               列出基础资料、对读、知几选读范围
  node scripts/meihua.cjs guide 丰 初九       查卦辞、大象、经解、意象与爻意，省略爻名可读六爻
  node scripts/meihua.cjs examples 水地比之坎为水    查卦例，也可用例号、主题或 GL-111
  node scripts/meihua.cjs lookup JJ-55-1     经解第55卦初爻。GL-H55 查意象，GL:17左 查例书页
  node scripts/meihua.cjs xiang 兑 信音       查一卦一栏，可单用 xiang 射色 或 xiang 泽水困
  node scripts/meihua.cjs book LF:149         查李峰本读书笔记，支持篇名或主题
  node scripts/meihua.cjs learn               列出专题和分批阅读入口
  node scripts/meihua.cjs learn zhiji        读知几。按批用 ZY1 至 ZY7、YF1 至 YF4
  node scripts/meihua.cjs lookup ZY-25       查丰初九“旬”的两读。YF-08 查观心，YF:3610 按转写稿行号查
  node scripts/meihua.cjs learn wenxin        同盘换条件，练习问心与分段核对
  node scripts/meihua.cjs learn payment       读到账专题、方法、对照书例与练习
  node scripts/meihua.cjs learn 1             读第 1 批整理内容，按编号分批通读
  node scripts/meihua.cjs lookup LF:134       按来源查页，分卷用 JP:卷四:55，李峰本可查 LF:卷三
  node scripts/meihua.cjs lookup LF-071       也可查 HX-021、JP 或关键词
  node scripts/meihua.cjs cases 误断         查判断过程，可查 P17、LF:149、题目和传本代号
  node scripts/meihua.cjs case LF-C03         对读古例与五卦图，不重新起卦

排卦可加 --topic general|weather|planning|transaction|recognition|travel|meeting|lost|marriage|sensitive
--at 2026-06-01T15:00 指原始北京时间；新卦用时辰，原盘只作时令参考。
--clock-only 09:20 只在原盘缺日期时标注核实的北京钟点，不重新排卦。
--asked-at 2026-06-01T18:30+08:00 原问时刻；--event-offset +08:00 事件当地固定时差。
--event-start 与 --event-end 使用带时差的时间，含开始不含结束。可只指定结束。
--setting indoor|heated|outdoor|transition|unknown 相遇环境。--activity active|ordinary|unknown 指对方活动。
--temperature 3 指目标环境摄氏度。--event-season 春|夏|秋|冬 指事件当地季节，或用 --hemisphere north|south 由事件月份粗辨。
--place 甲区 只用区域代称；--path first|onboard|next|journey|compare 座位问题的班次范围。
--weather rain|stop|clear|amount|duration|other；--rain-state unknown|dry|ongoing|prolonged|conditional
--intent ${Object.keys(goals).join('|')}
--scene ${scenes.join('|')}
--domain ${domains.join('|')}
--window ${Object.keys(windows).join('|')}
--month-branch 子（已核月支，unknown 可略去）或 --season 春|夏|秋|冬|季土
--day-branch 亥（仅在原日支已知时另列扶克，不重排）
--observation seen|heard|thought|mixed|none  仅标记当时确有的观察类型
--rounds 0|1|2 已补问轮数，--direct 跳过补问，--version 查看安装版本。
可用 --question "原问"。选择固定专题可避免在命令行留下原问。追问不重排。
--brief 精简为五卦与本题要点，可与 --json 同用。--diagram 只显示五卦图，--svg 输出独立矢量图。--json 返回逐爻图、结构化结果和五卦表，--compact 压缩排盘 JSON 的引文，--details 展开文字版依据。`;

function calculate(command, args, at, opts={}, input) {
  const keys=fields.filter(k=>k!=='at' && opts[k]!==undefined);
  if (command==='existing') {
    if (args.length>2) throw new Error('原盘只接受本卦和动爻两个位置参数。');
    const raw={};
    if (opts.stdin) {
      if (args.length || keys.length) throw new Error('使用 --stdin 时请把所有卦象字段放入同一份 JSON。');
      let record;
      try {
        const rawInput=input ?? readInput();
        if (Buffer.byteLength(rawInput)>8192) throw new Error();
        record=JSON.parse(rawInput);
      }
      catch { throw new Error('请从标准输入提供一份原盘 JSON（最多 8192 字节）。'); }
      const obj=record?.observed && Object.keys(record).every(k=>['observed','movingName','note'].includes(k)) ? record.observed : record;
      if (!obj || typeof obj!=='object' || Array.isArray(obj)) throw new Error('原盘须为一份字段对象。');
      if (obj.at!==undefined && at!==undefined) throw new Error('请只给一次原时间。');
      const result=existing(at===undefined?obj:{...obj,at},opts['clock-only']);
      if (record.movingName!==undefined && record.movingName!==result.movingName) throw new Error('识图结果的爻名与原盘不符。');
      return result;
    }
    for (const k of keys) raw[k]=opts[k];
    for (const [i,k] of ['base','moving'].entries()) if (args[i]!==undefined) {
      if (raw[k]!==undefined) throw new Error('同一原盘字段不要重复传入。');
      raw[k]=args[i];
    }
    if (at!==undefined) raw.at=at;
    return existing(raw,opts['clock-only']);
  }
  if (opts['clock-only']!==undefined) throw Error('--clock-only 仅适用于已成卦。');
  if (keys.length || opts.stdin) throw new Error('原盘字段仅供 existing，不能与三数或单字混用。');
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

function readInput() {
  const {readSync}=require('node:fs');
  const buffer=Buffer.alloc(8193);
  let offset=0;
  while (offset<buffer.length) {
    const n=readSync(0,buffer,offset,buffer.length-offset,null);
    if (!n) return buffer.toString('utf8',0,offset);
    offset+=n;
  }
  throw new Error('原盘字段过长。');
}

const {visual,diagram,phases,sign,svg}=require('./diagram.cjs');
const positions = { upper:'上',lower:'下' };
function metadata(c) {
  const notes = [
    `${lineName(c.movingLine-1, c.base.lines[c.movingLine-1])}动（自下第 ${c.movingLine} 爻） · 体在${positions[c.tiPosition]} ${sign(c.ti.number)} · 用 ${sign(c.yong.number)} · ${c.relation}`,
    c.mutualSource === 'changed' ? '纯乾或纯坤，从变卦取互。' : '按本卦二至四爻取下互，三至五爻取上互。'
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
  const states=season.states.filter(s=>s.phase!=='未定');
  if (states.length) out.push(states.map(s=>byKey(s.key)+s.name+s.element+' '+s.phase).join('，'));
  if (guide) {
    out.push('候选取象  '+guide.options.map(i=>i.trigram+'可取'+i.analogy).join('，')+'。',guide.limit+'。');
    out.push(`错卦${guide.opposite.name} · ${guide.opposite.check}`,`综卦${guide.reversed.name} · ${guide.reversed.check}`);
  }
  if (details) {
    for (const item of detail.mediation.bridges.filter(c=>c.inFocus)) out.push(`通关候选 ${item.path.map(byKey).join(' → ')}：${item.condition}，${item.scope}`);
    for (const item of detail.mediation.chains.filter(c=>c.inFocus)) out.push(`力度 ${byKey(item.source)}制${byKey(item.affected)}：${item.condition}`);
    for (const item of detail.timing.candidates) out.push(`应期候选（仅当限期跨月）${item.monthBranches.join('、')}月：${item.check}`);
    if (c.alternatives.length) out.push('辨别  '+c.alternatives.join(' / '));
    out.push(...[c.attainable,c.blocked].map(a=>(labels(a.evidence)||'无直接线索')+' · '+a.check));
    for (const [key,label] of Object.entries({bodyParty:'体党',useParty:'用党',sharedParty:'两边同类',drain:'耗泄'})) {
      if (forces[key].length) out.push(label+'  '+labels(forces[key]));
    }
    for (const link of detail.mediation.chains.filter(c=>c.inFocus)) out.push(byKey(link.source)+'制'+byKey(link.affected)+' · '+link.effect+'，'+link.scope);
    out.push(forces.rule,m.scope);
    if (external) out.push(external.use);
  }
  return out;
}
function textChart({chart:c,reading:r,visual:v,table,notes},details) {
  const out = [...c.steps,'',v.caption,v.text,'',...notes,...(details?['',table]:[]),'',r.label];
  if (!r.weather||!r.explanation||details) out.push(r.guidance);
  if (r.explanation) out.push(...explain(r.explanation,c.steps));
  if (r.event && !r.explanation) {
    const {time,place,notes:checks}=r.event;
    if (time.end) out.push('所问时段  '+(time.start||'未指定起点')+' 至 '+time.end+'（不含终点）');
    if (time.note) out.push([time.at||time.date,time.part,time.note].filter(Boolean).join(' '));
    if (place?.label) out.push('核对区域  '+place.label);
    out.push(...checks);
  }
  if (r.explanation && r.event) out.push(...r.event.notes);
  out.push(...require('./wenxin.cjs').display(r.wenxin));
  if (r.imagery && r.scope!=='imagery' && (!r.weather||details)) out.push(r.imagery.view,r.imagery.focus);
  if (r.domain) out.push(...r.domain.summary);
  if (r.ruling) out.push(...r.ruling.summary,...r.ruling.cautions);
  if (r.classic) {
    const {base:b,changed:ch}=r.classic;
    out.push(`《${b.name}》${b.line.name}：${b.line.text}`,`小象：${b.line.image}`);
    if (details) out.push(`《${b.name}》${b.statement}`,`彖：${b.tuan}`,`大象：${b.image}`,
      `变卦《${ch.name}》${ch.statement}`,`大象：${ch.image}`,b.source,b.url,ch.url,b.licenseUrl);
  }
  for (const item of r.relations) {
    const rel={比和:'与原体比和',生体:'生原体',克体:'克原体',体克:'受原体所克',体生:'由原体所生'};
    out.push(`${phases[item.role]}${positions[item.position]} ${item.trigram}${item.element} · ${rel[item.relationToOriginalBody]}`);
  }
  if (!r.explanation||details) for (const item of r.images) out.push(`${phases[item.role]}${positions[item.position]} ${item.trigram} · ${item.image}`);
  if (!r.explanation || !r.weather || details) out.push(...r.analysis.signals);
  if (r.context) out.push(r.context.focus,r.context.changes);
  if (r.detail) out.push(...r.detail.summary,...describe(r.detail,details));
  if (r.weatherSeason) out.push(monthText(r.weatherSeason));
  if (r.study) {
    const {notes,mutual,images,checks,examples,application:a}=r.study;
    if (!r.explanation || details || (!r.weather && r.scope!=='imagery')) out.push(...describeReading(r.study.interpretation,images,details));
    if (a && (!r.weather||details||!r.explanation)) {
      out.push('本盘与专题 · '+a.title+' · '+a.id,a.anchor,'书中方法的应用',a.principle,a.contrast);
      if (a.check) out.push(a.check.title+' · '+a.check.contrast);
      if (details) out.push('专题所据  '+[...new Set([...a.basis,...(a.check?.basis||[])])].join(' '));
    }
    if (r.study.caseMethod && details) out.push('对例 '+r.study.caseMethod.id+'　'+r.study.caseMethod.lesson);
    if (mutual && details) {
      const label=part=>(part.side==='upper'?'上互':'下互')+part.trigram+part.element;
      out.push('体互为'+label(mutual.body)+'，用互为'+label(mutual.use)+'，都看对原体'+mutual.reference+mutual.element+'的作用。');
    }
    if (!r.explanation||details) for (const item of checks) out.push(phases[item.role]+' '+item.pair+' · '+item.note);
    if (details) {
      for (const x of images) {
        out.push(x.id+' '+x.roles.join('、')+' '+x.trigram+' · '+x.column+' · '+x.cue+'（'+x.source+'）'+(x.supplement||''));
        for (const other of x.also) out.push(other.id+' '+other.cue);
      }
      for (const x of notes) out.push(x.id+' '+x.title,x.summary,x.limit,study.cite(study.entry(x.id)));
      for (const e of examples) out.push('参考书例 '+e.id+' · '+e.method);
    }
  }
  out.push(...require('./zhiji.cjs').display(r.zhiji,details));
  out.push(...readers.display(r.learning,details));
  if (r.sourceStatus==='partial') out.push('部分资料缺失，只引用已核到的内容。');
  if (r.analysis.clarifier) out.push('仅在这个条件未知且会改变判断时问一句', r.analysis.clarifier);
  if (r.references.length) out.push('可查依据  ' + r.references.map(e=>e.id).join(' '));
  if (details) for (const e of r.references) out.push('',`${e.id}  ${e.title}`,e.summary,...e.conditions,e.citation);
  return out.join('\n');
}
const statuses = { reading: '按专题选用', editor_note: '编者说明', school_only: '流派对照', pending:'待核', comparison:'对照', historic:'旧法参考', supplement:'仅限拆字补充' };
function cli(argv,input) {
  // node:util otherwise interprets a separate negative number as an option.
  const normalized=[];
  for (let i=0;i<argv.length;i++) {
    const flag=argv[i],value=argv[i+1];
    if ((flag==='--event-offset' && /^-\d\d:\d\d$/.test(value)) ||
        (flag==='--temperature' && /^-\d+(?:\.\d+)?$/.test(value))) {
      normalized.push(flag+'='+value);
      i++;
    } else normalized.push(flag);
  }
  argv=normalized;
  const {values,tokens,positionals: [command,...args]} = parseArgs({ args: argv, allowPositionals: true,tokens:true,
    options: { svg:{type:'boolean'}, diagram:{type:'boolean'}, json:{type:'boolean'}, details:{type:'boolean'}, question:{type:'string'},
      ...Object.fromEntries(fields.map(k=>[k,{type:'string'}])),stdin:{type:'boolean'},
      domain:{type:'string'},'day-branch':{type:'string'},
      'clock-only':{type:'string'},'asked-at':{type:'string'},'event-offset':{type:'string'},'event-start':{type:'string'},'event-end':{type:'string'},
      setting:{type:'string'},activity:{type:'string'},temperature:{type:'string'},'event-season':{type:'string'},hemisphere:{type:'string'},
      place:{type:'string'},path:{type:'string'},weather:{type:'string'},'rain-state':{type:'string'},
      brief:{type:'boolean'},compact:{type:'boolean'},version:{type:'boolean'},'month-branch':{type:'string'},season:{type:'string'},
      scene:{type:'string'},window:{type:'string'},observation:{type:'string'},rounds:{type:'string'},direct:{type:'boolean'},
      intent:{type:'string'}, topic:{type:'string'}, help:{type:'boolean',short:'h'} } });
  const options=tokens.filter(t=>t.kind==='option').map(t=>t.name);
  if (new Set(options).size!==options.length) throw new Error('同一参数只能指定一次，请核对输入。');
  if (values.version) return E.SKILL_VERSION;
  if (values.help || !command) return HELP;
  if (['lookup','sources','study','case','learn','xiang','book','cases','guide','examples'].includes(command) && Object.keys(values).some(k=>!['details','json'].includes(k))) {
    throw new Error('查资料无需指定问题或专题。');
  }
  let result, render;
  if (command==='guide') {
    if (!args.length||args.length>2) throw Error('请提供卦名或卦序，可加爻名或爻位。如 guide 丰 初九。');
    result=readers.guide(...args);
    render=()=>readers.guideText(result,values.details);
  } else if (command==='examples'||(['case','cases'].includes(command) && /^GL-\d+$/i.test(args[0]))) {
    if (args.length>1) throw Error('请一次查一个例号、卦名或主题。');
    result=readers.find(args[0]);
    render=()=>readers.examplesText(result,values.details);
  } else if (command==='cases'||(command==='case' && args.length===1 && /^p\d+$/i.test(args[0]))) {
    if (args.length>1) throw Error('请指定一个编号或主题，如 cases P17。');
    result=casebook.find(args[0]);
    render=()=>casebook.render(result,values.details);
  } else if (command==='xiang'||command==='book') {
    result=atlas[command](args);
    render=()=>atlas.render(result);
  } else if (command==='learn') {
    if (args.length>1) throw new Error('请一次选择一个专题或阅读批次。');
    result=learn(args[0]);
    render=()=>learnText(result);
  } else if (command==='study') {
    if (args.length) throw new Error('study 不接受参数，按书查询请用 lookup 和资料代号。');
    result=study.stats();
    render=()=>['随包知识 · '+result.books.length+' 种资料 · '+result.cards+' 条知识 · '+result.images+' 组类象 · '+result.cases+' 个书例',
      '本批资料的原文未随包提供。解卦时按需选用整理条目。',
      '另有 2 种整理读本，按独立口径计数。用 guide 查《六十四卦经解》 '+result.readers.hexagrams+' 卦、'+result.readers.lines+' 条爻意。',
      '用 examples 查《六爻梅花易卦例精解》 '+result.readers.examples+' 则学习例、'+result.readers.pairs+' 例可核单动本变，另有 '+result.readers.analogies+' 个意象练习。例 69 残，70、71 缺页。',
      ...(result.readers.missing.length?['读本资料缺项　'+result.readers.missing.join('、')]:[]),
      result.zhiji.missing.length?'知几选读缺失或校验不符。':
        '知几选读另计 · 《周易》'+result.zhiji.zhouyi+' 条，《阴符经集释》'+result.zhiji.yinfu+' 条，'+result.zhiji.trigrams+' 卦德、'+result.zhiji.hexagrams+' 卦、'+result.zhiji.checks+' 条爻位辨读。用 learn zhiji 或 guide 丰 初九，未附现代译注全文。',
      ...result.books.map(b=>b.id+'  '+b.title+' · 原资料 '+b.records+' 条 · 随包关联 '+b.links+' 条 · '+
        (values.details?'涉及 '+b.locations+' 个位置 · ':'')+b.scope),
      ...(values.details?[
        '原资料共 '+result.records+' 条正文记录，随包整理 '+result.collection.entries+' 项，引用范围涉及 '+result.locations+' 个不同位置。'+result.guides+' 条知识可提示解读，'+result.caseStatus.single+' 个书例可复核单动盘。',
        ...result.checked.map(p=>'李峰本《'+p.section+'》扫描页 '+p.scan+'，印刷页 '+p.print+'，'+p.version+' PDF 第 '+p.pdf+' 页。')
      ]:[]),
      '李峰本为主。用 xiang 查 '+result.atlas.categories+' 栏类属、'+result.atlas.responses+' 栏卦应和 '+result.atlas.hexagrams+' 卦取象，用 book 查 '+result.atlas.sections+' 组读书笔记。',
      '用 cases 查 '+result.casebook.entries+' 条判断过程（含原例再读、反例与传本定位）。',
      '用 lookup 检索题名、编号或关键词，用 case 和编号查看书例。'].join('\n');
  } else if (command==='case') {
    if (args.length!==1) throw new Error('请提供一个书例编号，如 LF-C03。');
    result=study.getCase(args[0]);
    render=()=>study.caseText(result);
  } else if (command === 'lookup') {
    if (args.length !== 1) throw new Error('请输入一个关键词或规则编号。');
    result = K.lookup(args[0]);
    render = () => result.map(e => {
      const label=[statuses[e.use]||e.use,e.layer,e.caseStatus].filter(Boolean).join(' · ');
      const lines=[e.id+' · '+e.title+'（'+label+'）',e.summary,...e.conditions,e.citation];
      if (e.related?.length) lines.push('相关条目　'+e.related.join(' '));
      if (e.caseStatus) lines.push('原记与复核　case '+e.id);
      if (values.details && e.section?.heading) lines.push('李峰本附近章节　'+e.section.heading);
      return lines.join('\n');
    }).join('\n\n')
      || '本版摘要未命中，可换关键词或查阅原书。';
  } else if (command === 'sources') {
    if (args.length) throw new Error('sources 不接受参数。');
    result = sources;
    const coverage = { reading:'部分规则已启用', comparison:'仅对照', catalogue:'仅书目' };
    render = () => sources.map(s => `${s.id}  ${s.title} · ${s.edition || s.publisher || '版次待核'} · ${coverage[s.coverage]}`).join('\n');
  } else {
    if (values.topic!==undefined && !Object.hasOwn(topics,values.topic)) throw new Error('专题无效，使用 --help 查看用法。');
    if (values.rounds!==undefined && !/^[012]$/.test(values.rounds)) throw new Error('补问轮数应为 0、1 或 2。');
    if (values.brief && (values.details||values.diagram||values.svg||values.compact)) throw Error('--brief 可单用或加 --json。需要完整依据请改用 --details。');
    if (values.compact && !values.json) throw new Error('--compact 需要配合 --json。');
    if ([values.svg,values.diagram,values.json].filter(Boolean).length>1 ||
        (values.details && (values.svg || values.diagram))) throw new Error('请只选一种图表输出格式。');
    const chart = calculate(command, args, values.at,values,input);
    if (values.svg) return svg(chart);
    const view=visual(chart);
    if (values.diagram) return [view.caption,view.text,...metadata(chart)].join('\n');
    const opts={scene:values.scene,window:values.window,monthBranch:values['month-branch'],season:values.season,
      dayBranch:values['day-branch'],domain:values.domain,
      askedAt:values['asked-at'],eventOffset:values['event-offset'],eventStart:values['event-start'],eventEnd:values['event-end'],
      setting:values.setting,activity:values.activity,temperature:values.temperature,eventSeason:values['event-season'],hemisphere:values.hemisphere,
      place:values.place,path:values.path,weather:values.weather,rainState:values['rain-state'],
      observation:values.observation,rounds:Number(values.rounds??0),direct:values.direct};
    const reading = K.evidence(chart, values.question, values.topic, values.intent,opts);
    if (values.compact) reading.references=reading.references.map(({id})=>id);
    result = { skillVersion:E.SKILL_VERSION,chart, visual:view, table:diagram(chart,view), notes:metadata(chart), reading };
    if (values.brief) return values.json?JSON.stringify(brief.shorten(result)):brief.concise(result);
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
