'use strict';
// Each column follows the fixed order below. These are qualitative baselines,
// not additive scores. Interpret the question and its deadline before answering.
const fs = require('node:fs');
const path = require('node:path');
let symbols=[];
try { symbols = fs.readFileSync(path.join(__dirname,'../references/data/hexagrams.tsv'),'utf8')
  .trimEnd().split(/\r?\n/).slice(1).map(row=>{
    const [number,name,theme,check]=row.split('\t');
    return {number:Number(number),name,theme,check};
  });
} catch { symbols=[]; }
function prompts(chart) {
  if (symbols.length!==64 || symbols.some((s,i)=>s.number!==i+1)) return [];
  if (['base','mutual','changed','opposite','reversed'].some(k=>symbols[chart[k].number-1].name!==chart[k].name)) return [];
  return ['base','mutual','changed','opposite','reversed'].map(role=>{
    const symbol=symbols[chart[role].number-1];
    const use={base:'看原问',mutual:'核对过程，先看两个单卦',changed:'核对后段条件',
      opposite:'只作相反条件的对照',reversed:'只作换位观察'}[role];
    return {role,use,...symbol};
  });
}

const sequence = ['体克用','用克体','体生用','用生体','比和'];
const topics = {
  general: {
    id:'LY-002', label:'人事',
    subject:'先分清主体、所求的事与时限，互变都对照原体。',
    cues:['可主导，偏向可推进','外在制约较强，偏难推进','需要付出，回报未明','外部助力较强，偏顺','双方条件相合，偏顺'],
    question:'你具体要判断哪件事能否发生？'
  },
  transaction: {
    id:'XL-004',label:'交易',
    subject:'以交易是否做成为准，区分取得资格、下单和付款。不能凭卦推定库存。',
    cues:['偏能取得','偏难成交','成交费力，留意损耗','偏易成交并有所得','双方条件相合，偏易成交'],
    question:'只算第一次就买到，还是之后补货买到也算？'
  },
  planning: {
    id:'XL-003',label:'求谋',
    subject:'分开判断最终能否办成和能否按期完成。',
    cues:['能推进，偏晚成','阻力大，偏难成','投入多而收效少','得助，较易成','条件相合，偏顺'],
    question:'现在是在准备，还是已经交出、只等对方决定？'
  },
  recognition: {
    id:'LY-004',label:'求名',
    subject:'把古代求名类比到实际的选拔环节，不能据此捏造成绩或录取通知。',
    cues:['有望取得，进度可能偏慢','偏难取得','费力，取得名额偏难','较易获得认可','取得名额偏顺'],
    question:'你问的是通过这一轮，还是拿到最终名额？'
  },
  marriage: {
    id:'LY-003',label:'婚事',
    subject:'只讨论双方明确的婚事进展，不臆测对方想法。',
    cues:['可成而迟','阻碍偏大','推进费力','有助，偏易成','双方相合，偏顺'],
    question:'你们已经谈过具体婚期，还是还没确定双方意愿？'
  },
  travel: {
    id:'LY-005',label:'出行',
    subject:'围绕行程能否成行，现实安全以预警和交通通知为准。',
    cues:['偏可成行','受阻，成行偏难','可能耗费较多精力或费用','出行有助力','行程偏顺'],
    question:'这次以能出发为准，还是必须按时到达？'
  },
  meeting: {
    id:'LY-006',label:'谒见',
    subject:'区分是否见到人和能否谈成事情。',
    cues:['偏能见到','偏难见到','费力，见到也未必有收获','偏能见到且有所获','见面偏顺'],
    question:'对方已经确认见面时间了吗？'
  },
  lost: {
    id:'LY-007',label:'失物',
    subject:'只谈能否寻回及可核查的范围，不能凭卦指认拿走物品的人。',
    cues:['有望找回，偏晚','偏难找回','不易发现','偏容易寻回','较可能仍在可找回的范围'],
    question:'最后一次确认东西还在，是在什么地方？'
  },
  weather: {
    id:'JZ-012',label:'天时',
    subject:'仅看本互变的六个单卦和实际成立的条件。不用体用吉凶，不按票数或分数判天气。',
    question:'你关心的是哪段时间的天气？'
  },
  sensitive: {
    label:'重大决定',
    subject:'限于结构和文化背景。就医、投资、法律和安全决定应依据可靠信息及专业意见。'
  }
};
const interpretStep = {
  生体:'单卦生原体，出现助力',克体:'单卦克原体，受制',
  体生:'原体生此卦，需投入',体克:'原体克此卦，仍能制约',比和:'与原体同类，趋于协调'
};
function weatherSignals(images) {
  const has = name => images.some(i=>i.trigram===name);
  const signals=[];
  if (has('坎')) signals.push('见坎，有雨意。核对所在阶段以及乾、离的反向线索。');
  if (has('离') || has('乾')) signals.push('见乾或离，存在晴明线索。若同时见坎，应按位置交代晴雨变化。');
  if (has('巽')) signals.push('见巽，有风象。风本身不足以推出下雨。');
  if (has('兑') || has('坤')) signals.push('见兑或坤，考虑偏阴。阴天与落雨应区别。');
  if (has('艮')) signals.push('艮有山云和止意。须已知久雨，才把止意用于雨停。');
  if (has('震')) signals.push('震可取雷象。须核对季节和当地情况，不能只凭震断打雷。');
  return signals;
}
function analyze(chart,topic,relations,images,question='') {
  const spec=topics[topic];
  if (topic==='sensitive') return {signals:[],clarifier:null};
  const signals=[];
  if (topic==='weather') signals.push(...weatherSignals(images));
  else {
    signals.push(`${spec.label}按${chart.relation}看，${spec.cues[sequence.indexOf(chart.relation)]}。`);
    const process=relations.filter(r=>r.role==='mutual').map(r=>r.relationToOriginalBody);
    const ending=relations.find(r=>r.role==='changed' && r.position!==chart.tiPosition);
    const middle=[...new Set(process)].map(x=>interpretStep[x]).join('，同时');
    signals.push(`过程看上下互，${middle}。`);
    signals.push(`后段看变动的一侧，${ending.trigram}${ending.element}${interpretStep[ending.relationToOriginalBody]}。`);
  }
  let clarifier=spec.question;
  if (topic==='transaction' && !/抢|买到|首发|限量|补货/.test(question)) clarifier='你以双方谈妥为准，还是需要实际完成交易？';
  if (topic==='general' && question && !/这件事|这事|如何|怎么样|咋样/.test(question)) clarifier=null;
  if ((topic==='weather' && /今天|明天|今晚|后天|小时|本周|周[一二三四五六日]|早上|下午|晚上|\d+点/.test(question)) ||
      (topic==='transaction' && /首轮|第一轮|补货也算|付款成功|下单成功/.test(question)) ||
      (topic==='recognition' && /最终|第一轮|笔试|初试|复试|录取|录用/.test(question)) ||
      (topic==='planning' && /已经提交|已提交|只等|已交|准备阶段/.test(question))) clarifier=null;
  if (topic==='transaction' && /订座|预订|选座|等座|车票|抢票|演唱会|退票/.test(question)) {
    clarifier=/候补|退票|只算|首轮|第一轮/.test(question)?null:'只算开票时买到，还是后来补到也算？';
  }
  if ((topic==='travel' && /按时到达|按时抵达|能否出发|准点|已经出发|赶上|误车|赶得上/.test(question)) ||
      (topic==='meeting' && /已约好|已经确认|定好时间/.test(question)) ||
      (topic==='lost' && /最后一次|最后看到/.test(question)) ||
      (topic==='marriage' && /已定|谈过婚期/.test(question))) clarifier=null;
  return {signals,clarifier,contextPrompts:topic==='weather'?[]:prompts(chart)};
}

module.exports={topics,analyze};
