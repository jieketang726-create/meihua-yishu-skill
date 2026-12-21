'use strict';
const engine = require('./engine.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { contextFor } = require('./context.cjs');
function readData(name) {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname,'../references/data',name+'.json'),'utf8'))||{}; }
  catch { return {}; }
}
const index=readData('rules');
const version=index.version || null;
const list=xs=>Array.isArray(xs)?xs.filter(e=>e && typeof e.id==='string'):[];
const sources=list(readData('sources').sources);
const catalogue=new Map(sources.map(s=>[s.id,s]));
const locators=list(readData('locators').locators).filter(p=>Array.isArray(p.supports));
const entries=list(index.entries).filter(e=>{
  const source=catalogue.get(e.source_id);
  return source?.title && [e.section,e.title,e.summary].every(x=>typeof x==='string' && x) &&
    Array.isArray(e.conditions) && Array.isArray(e.tags) &&
    Array.isArray(e.citations) && e.citations.length && e.citations.every(c=>
       Number.isInteger(c?.pdf_page) && c.pdf_page>0 && c.pdf_page<=source.pdf_pages && c.printed_page);
});
const rules = new Map(entries.map(e=>[e.id,e]));
const supplement = {
  'XL-002': 'xuelin-2003-contextual-reasoning',
  'XL-003': 'xuelin-2003-planning',
  'XL-004': 'xuelin-2003-transaction-traditional'
};
const { topics,analyze } = require('./interpret.cjs');

function active(e) {
  if (!e || e.status !== 'image_checked' || e.kind==='unresolved') return false;
  if (e.use==='supplement') return e.id==='TS-003' && e.source_id==='tieshi-meihua-01' && e.source_layer==='school_variant';
  if (e.use!=='reading') return false;
  return (e.source_id==='jiuzhou-2011' && /^JZ-0(?:0[1-8]|1[0-9])$/.test(e.id)) ||
    (e.source_id==='jiuzhou-2003-liyi' && /^LY-00[1-8]$/.test(e.id)) ||
    (e.source_id==='xuelin-2003-chen' && e.source_layer==='traditional_text' &&
      Object.hasOwn(supplement,e.id) && supplement[e.id]===e.method);
}
function cite(e) {
  const s = catalogue.get(e.source_id);
  const book = [s.title, s.publisher, s.edition].filter(Boolean).join(' · ');
  const pages = e.citations.map(c => `印刷页 ${c.printed_page}（PDF ${c.pdf_page}）`).join('、');
  return `${book} · ${e.section} · ${pages}`;
}
function lookup(term) {
  const q = term.trim().normalize('NFKC').toLowerCase();
  if (!q) throw new Error('请输入规则编号或关键词。');
  const matches = entries.filter(e => [e.id, e.title, e.section, e.source_id, e.summary,
    ...e.tags, ...e.conditions].some(k => k.toLowerCase().includes(q)));
  return matches.map(e => ({ ...e, eligible: active(e), citation: cite(e),
    locators: locators.filter(l => l.supports.includes(e.id)) }));
}
const normalized = q => String(q || '').normalize('NFKC')
  .replace(/[會嗎風雲氣時幾轉陰響買購搶劃項劑藥證診療術險錢賣貸訟資]/gu,
    c => '会吗风云气时几转阴响买购抢划项剂药证诊疗术险钱卖贷讼资'['會嗎風雲氣時幾轉陰響買購搶劃項劑藥證診療術險錢賣貸訟資'.indexOf(c)]);
function route(question = '', override) {
  const q = normalized(question);
  if (override && !Object.hasOwn(topics,override)) override='general';
  const risk = /股票|基金|期货|证券|投资|理财|贷款|收益|赌博|彩票|诊断|治疗|手术|诉讼|判刑|停药|用药|吃药|加药|剂量|病情|术后|术前|康复|伤口|药物|看病|身体不适|怀孕|生病|就诊|疾病|癌症|就医|诊疗|官司|自杀|轻生|借贷|借钱|虚拟币|比特币|炒股|获利|生死|人身安全|危险/.test(q);
  const weather = /(?:下|降|落|停|止|有|无|没|大|小|暴|阵|雷|风|连|久)雨|雨(?:会|能|要|停|下|势|量|天|水|雪|吗|不)|下雪|降雪|降水|晴(?:天|朗|雨|好|吗|么|了|？|\?|$)|(?:放|转|天|会|能|是|久)晴|阴天|天[气时]|刮风|起风|风力|雷电|打雷|起雾|散雾|多云|阴晴/.test(q);
  const event = /影响|耽误|延误|取消|延期|停办|成交|抢到|买到|能否出[行门]|能不能出[行门]|适合|适不适合|要不要|该不该|比赛.*(?:举行|进行)|航班.*(?:起飞|延误)|赶上|赚钱|卖出|摆摊|出摊|出发|顺利到达|照常举行|帶傘|带伞/.test(q);
  const transaction = /购买|买到|买下|买卖|购物|抢到|抢购|下单|订购|交易|成交|卖出|抢票|拍下|买不买得到/.test(q);
  const plan = /求谋|谋划|筹划|计划|规划|申请|项目.{0,12}(?:完成|推进|落地|交付|通过|上线)/.test(q);
  const extra = [
    ['lost',/丢了|遗失|失物|能找回|找得到|找回|落在哪|不见了/],
    ['marriage',/婚期|成婚|结婚|领证|订婚|婚事/],
    ['recognition',/录取|面试|录用|入选|求职|上岸|选拔|笔试|复试|通过考试|考上|拿到名额|考试/],
    ['meeting',/见面|约见|见到|谒见|会面/],
    ['travel',/成行|出发|出行|抵达|到达|航班|赶上车|赶上飞机/]
  ].find(([,re])=>re.test(q))?.[0];
  const indirect=/会不会影响|耽误|取消|赶上|是否照常|要不要|回消息|回复|回音|递补|转正|收到通知|恢复|修复|名额|解封|补位/.test(q);
  const aboutWeather=/(?:会不会|是否|几时|几点|多久|会|能|还有|有可能)(?:下雨|下雪|放晴|降雨|刮风|转晴|停雨|雨停)[呢呀吗么？?]*$/.test(q);
  const nextEvent=/发货|到货|收货|快递|配送|送到|签收|回消息|回我|回信|回电话|给我.{0,5}答复|回复|回音|收到通知|补位|递补|候补转正|恢复|修复|解封|白名单/.test(q);
  const topic = risk ? 'sensitive' : override || (aboutWeather || (weather && !event && !extra && !indirect) ? 'weather' :
    nextEvent ? 'general' :
    transaction && extra!=='lost' ? 'transaction' : extra || (plan ? 'planning' : 'general'));
  return { topic, label:topics[topic].label, weatherContext:weather && topic!=='weather' };
}
function relations(chart) {
  return ['mutual', 'changed'].flatMap(role => ['upper', 'lower'].map(position => {
    const t = engine.trigrams[chart[role][position] - 1];
    const rel = engine.relation(chart.ti.element, t.element).replace('用', '');
    return { role, position, trigram: t.name, element: t.element, relationToOriginalBody: rel };
  }));
}
function weatherImages(chart) {
  const symbols = { 乾: '晴明', 坤: '阴晦', 震: '雷，须看四时', 巽: '风',
    坎: '雨意，重见时留意', 离: '明朗，重见时留意', 艮: '山云，久雨时可取止意', 兑: '偏阴，未必有雨' };
  return ['base', 'mutual', 'changed'].flatMap(role => ['upper', 'lower'].map(position => {
    const name = engine.trigrams[chart[role][position] - 1].name;
    return { role, position, trigram: name, image: symbols[name], source: 'JZ-013' };
  }));
}
function evidence(chart, question = '', override, intent) {
  const method = route(question, override);
  const { topic } = method;
  const weather = topic === 'weather';
  const restricted = topic === 'sensitive';
  const spec=topics[topic];
  const ids = new Set();
  if (weather) {
    for (const id of ['JZ-012','JZ-013','JZ-014','JZ-015','JZ-016']) ids.add(id);
  } else if (!restricted) {
    for (const id of [spec.id,'JZ-002','JZ-003','JZ-004','JZ-005','JZ-010','XL-002']) ids.add(id);
    if (/体党|用党|助力|支持来源/.test(question)) ids.add('JZ-006');
    if (/生体|克体|取象/.test(question)) ids.add('JZ-007');
    if (/事理|借物|多个可能|不同解释/.test(question)) ids.add('JZ-011');
    if (/先天|后天|爻辞|取法/.test(question)) ids.add('LY-001');
    if (/外应|当时听|当时看/.test(question)) ids.add('LY-008');
  }
  for (const id of ['JZ-008','JZ-001','JZ-019']) ids.add(id);
  if (chart.method==='numbers') ids.add('JZ-018');
  if (chart.method==='character') {
    if (chart.character.layout==='左右') ids.add('JZ-017');
    else ids.add('TS-003');
  }
  const missing = [...ids].filter(id=>!active(rules.get(id)));
  const references = [...ids].filter(id=>!missing.includes(id)).map(id => {
    const e = rules.get(id);
    return { id, title: e.title, summary: e.summary, conditions: e.conditions,
      layer: e.source_layer, citation: cite(e) };
  });
  const related=weather || restricted ? [] : relations(chart);
  const images=weather ? weatherImages(chart).map(image=>missing.includes('JZ-013')?{...image,source:null}:image) : [];
  const context=contextFor(chart,method,normalized(question),intent,related);
  const analysis=analyze(chart,topic,related,images,normalized(question));
  if (context?.goal==='unclear') analysis.clarifier='你最想确认的是哪一件事会不会发生？';
  else if (context && context.goal!=='result') analysis.clarifier=null;
  return { version,...method,context,
    scope:restricted?'structure':method.topic==='general'?'general-analogy':'topic-analogy',
    sourceStatus:missing.length?'partial':'available', missing,
    guidance:spec.subject+(method.weatherContext?' 天气是事件背景。':''),
    relations:related, images, references, analysis };
}
module.exports = { sources, active, lookup, cite, route, relations, evidence };
