'use strict';
const engine = require('./engine.cjs');
const study=require('./study.cjs');
const {select}=require('./lessons.cjs');
const {eventTime}=require('./event-time.cjs');
const {build:explain,presentation}=require('./explanation.cjs');
const {situation,clarify}=require('./situation.cjs');
const {eventContext,isPayout,ambiguousAward,documentTarget,shipment}=require('./event.cjs');
const {structural,lostItem,appearance,imagery,structureAnalysis}=require('./imagery.cjs');
const {weatherReading}=require('./weather.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { contextFor,isSeat,validateOptions } = require('./context.cjs');
const { dynamics,positions,imageId } = require('./dynamics.cjs');
const { calendar, dayContext } = require('./season.cjs');
const { assess } = require('./strength.cjs');
const { resolve } = require('./ruling.cjs');
const { verse } = require('./classic.cjs');
const readers = require('./readers.cjs');
const {rideTarget}=require('./journey.cjs');
const wenxin=require('./wenxin.cjs');
const zhiji=require('./zhiji.cjs');
const { inferTopic, domainTopic, describeDomain, eventOf } = require('./domains.cjs');
function readData(name) {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname,'../references/data',name+'.json'),'utf8'))||{}; }
  catch { return {}; }
}
const sceneData=readData('scenes');
const index=readData('rules');
const version=index.version || null;
const list=xs=>Array.isArray(xs)?xs.filter(e=>e && typeof e.id==='string'):[];
const sources=list(readData('sources').sources);
const catalogue=new Map(sources.map(s=>[s.id,s]));
const locators=list(readData('locators').locators).filter(p=>Array.isArray(p.supports));
const entries=list(index.entries).filter(e=>{
  const source=catalogue.get(e.source_id);
  return source?.title && typeof source.title==='string' && [e.section,e.title,e.summary].every(x=>typeof x==='string' && x) &&
    Array.isArray(e.conditions) && e.conditions.every(s=>typeof s==='string') &&
    Array.isArray(e.tags) && e.tags.every(s=>typeof s==='string') &&
    Array.isArray(e.citations) && e.citations.length && e.citations.every(c=>
       Number.isInteger(c?.pdf_page) && c.pdf_page>0 && c.pdf_page<=source.pdf_pages && c.printed_page);
});
const rules = new Map(entries.map(e=>[e.id,e]));
const supplement = {
  'XL-002': 'xuelin-2003-contextual-reasoning',
  'XL-003': 'xuelin-2003-planning'
};
const { topics,analyze } = require('./interpret.cjs');

function active(e) {
  if (!e || e.status !== 'image_checked' || e.kind==='unresolved') return false;
  if (e.use==='supplement') return e.id==='TS-003' && e.source_id==='tieshi-meihua-01' && e.source_layer==='school_variant';
  if (e.use!=='reading') return false;
  if (e.id==='JZ-016') return e.source_id==='jiuzhou-2011' && e.source_layer==='editorial_synthesis';
  if (e.source_layer!=='traditional_text') return false;
  return (e.source_id==='jiuzhou-2011' && /^JZ-0(?:0[1-8]|1[0-9])$/.test(e.id)) ||
    (e.source_id==='jiuzhou-2003-liyi' && /^LY-0(?:0[1-9]|1[0-9]|2[0-3])$/.test(e.id)) ||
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
  // A citation in another note is not an exact lookup of that note.
  const key=q.toUpperCase();
  if (/^(?:ZY|YF)(?:$|:|-)/.test(key)) return zhiji.lookup(key);
  if (/^(?:JJ|GL)(?:$|:|-)/.test(key)) return readers.lookup(key);
  if (/^J\d+$/.test(key)) return require('./atlas.cjs').lookup(key);
  if (/^P\d+$/.test(key)) return require('./casebook.cjs').lookup(key);
  if (/^(?:LF|HX)-(?:[CX])?\d+$/.test(key) || study.sourceList.some(s=>s.id===key)) return study.lookup(q);
  const exact=rules.get(key);
  const matches = exact ? [exact] : entries.filter(e => [e.id, e.title, e.section, e.source_id, e.summary,
    ...e.tags, ...e.conditions].some(k => k.toLowerCase().includes(q)));
  return matches.map(e => ({ ...e, eligible: active(e), citation: cite(e),
    locators: locators.filter(l => l.supports.includes(e.id)) })).concat(exact?[]:study.lookup(q),exact?[]:readers.lookup(q),exact?[]:zhiji.lookup(q));
}
const normalized = q => String(q || '').normalize('NFKC')
  .replace(/[鐵車搶買訂選補位座轉機錄取聯絡復業學問約審還發賣過開關險]/gu,
    c=>'铁车抢买订选补位座转机录取联络复业学问约审还发卖过开关险'['鐵車搶買訂選補位座轉機錄取聯絡復業學問約審還發賣過開關險'.indexOf(c)])
  .replace(/[隊願換兩頭後節廂獎與筆額賬齊]/gu,
    c => '队愿换两头后节厢奖与笔额账齐'['隊願換兩頭後節廂獎與筆額賬齊'.indexOf(c)])
  .replace(/[會嗎風雲氣時幾轉陰響買購搶劃項劑藥證診療術險錢賣貸訟資]/gu,
    c => '会吗风云气时几转阴响买购抢划项剂药证诊疗术险钱卖贷讼资'['會嗎風雲氣時幾轉陰響買購搶劃項劑藥證診療術險錢賣貸訟資'.indexOf(c)]);
function focusOf(question) {
  // Strip a rejected *target*, not a negative outcome ("不再联系") or a factual condition.
  const full=normalized(question)
    // A separate request about answer style must not replace the last event clause.
    .replace(/(?:[,。;!?]\s*(?:请|麻烦)?(?:直断|直接断|直接说|简单说|直接给结论|不要补问|不用补问|只押一个(?:结果)?|只要结论|仅给答案|不用解释|不要解释|给出依据|请详解|展开说明|讲讲五卦|五卦都讲一下)[吧呀啊呢]?\s*)+[,。;!?\s]*$/u,'')
    .replace(/(?:我)?(?:不(?:是|想)?问|不关心|不要求|不考虑)(?!题)[^,。;!?]*?(?=只(?:问|看|关心|想)|[,。;!?]|$)/g,'')
    .replace(/(?:录用|到岗|入职|到账|发放)(?:的事)?以后再说/g,'')
    .replace(/^[,。;!?\s]+|[,。;!?\s]+$/g,'').trim();
  const explicit=full.split(/只(?:关心|看|问|想问|想知道)|问的是/).at(-1).trim();
  if (explicit===full || explicit.length<2) return full;
  if (/购买|买到|抢到|抢购|下单|锁单|开售|开抢/.test(full) &&
      /^(?:在)?(?:开售|开抢|发售|首轮|第一批|第一轮|第[二三2-9]轮|补货|抢购|开卖)/.test(explicit) &&
      !/发货|送达|到账|退款|退货|签收/.test(explicit)) return full;
  // “奖学金……只问能否收到一笔” still needs the noun in the previous clause.
  if (isPayout(full) && (!isPayout(explicit) || /奖学金|助学金|补助|补贴|报销款|工资|奖金|分批|分两笔|分两次|一半/.test(full))) return full;
  // Keep the journey conditions when the last clause names only the seat test.
  if (isSeat(full) && /座|坐到|坐下|换乘|车厢|上车|第[一二12]段|[两每各一]段|[班趟]车/.test(explicit)) return full;
  if (lostItem.test(full) && /位置|在哪里|在哪儿|什么地方|方位|从哪找|找回|找到/.test(explicit)) return full;
  if (/雨/.test(full) && /雨|放晴|转晴|天晴|(?:能|会)停|雨势|多久/.test(explicit) &&
      !/影响|耽误|改期|取消|延期|航班|能赶上|出行/.test(explicit)) return full;
  if (/^(?:今[天早晚日]|明[天早晚日]|后天|[本下这]周[一二三四五六日天]?|[本下]月|这[个]月|上车|中途|全程|这一?[班趟]|第[一1][班趟]|能否|会不会|会|能|停|晴|多久|多大|雨势|哪里|在哪|哪儿|有没有座|[\s?。])+[呢吗]?$/.test(explicit)
      || /(?:已|确定|正式).{0,5}(?:取消|关闭|停办|撤销)/.test(full)) return full;
  return explicit;
}
function route(question = '', override) {
  const q = focusOf(question);
  if (override && !Object.hasOwn(topics,override)) override='general';
  const safetyText=normalized(question).replace(/(?:去医院)?看病(?:的)?路上/g,'').replace(/急诊(?:楼|大楼|室门口|部附近)|诊疗中心(?:门口|附近)|投资大厦(?:站|附近)/g,'');
  const driving=/(?:开车|开高速|驾驶|开回|继续开|驾车|骑(?:自行|电动|摩托)?车|开过|开进)/.test(safetyText) &&
    /酒|微醺|醉|困得|打盹|睁不开眼|疲劳|打瞌睡|通宵|没睡|积水|洪水|山洪|漫水/.test(safetyText.replace(/酒店|酒楼|酒吧门口/g,''));
  const risk = driving || /药(?:物)?(?:先|自己|给|暂时)?(?:停|断|减|加量|换)|自行(?:停|减|加|换)(?:服|量|药)|涉水|强行过河|冒险过桥|疲劳驾驶|(?:很困|犯困|想睡|打瞌睡|喝了酒|喝酒|醉了).{0,16}(?:开车|开高速|驾驶)|酒驾|安全到家|股票|基金|期货|证券|投资|理财|贷款|收益|赌博|彩票|诊断|治疗|手术|诉讼|判刑|停药|用药|吃药|加药|剂量|病情|术后|术前|康复|伤口|药物|看病|身体不适|怀孕|生病|就诊|疾病|癌症|就医|诊疗|官司|自杀|轻生|借贷|借钱|虚拟币|比特币|炒股|获利|生死|人身安全|危险|急救|急诊|胸痛|自残|跳楼|自伤|自盡|自尽|是否安全|安全吗|能否安全|开刀|药量|借款|诊治|重病|意外事故/.test(safetyText);
  const weather = /见到太阳|见太阳|出太阳|见到阳光|天放晴|雨.{0,12}(?:停|止)|(?:已经|连|已)?下了?.{1,4}天的?雨|(?:下|降|落|停|止|有|无|没|大|小|暴|阵|雷|风|连|久)雨|雨(?:大|小|快结束|是不是|刚停|还要|还会|一直|已经|会|能|要|停|下|势|量|天|水|雪|吗|不)|下着雨|落着雨|下没下雨|下过(?:了)?(?:一场|一阵|一点)?雨|这场雨|下雪|降雪|雨夹雪|有雪|无雪|飘雪|降水|晴(?:天|朗|雨|好|吗|么|了|？|\?|$)|(?:放|转|天|会|能|是|久)晴|阴天|天[气时]|刮风|起风|风力|雷电|打雷|起雾|散雾|多云|阴晴/.test(q);
  const event = /影响|耽误|延误|取消|延期|停办|成交|抢到|买到|能否出[行门]|能不能出[行门]|适合|适不适合|要不要|该不该|比赛.*(?:举行|进行)|航班.*(?:起飞|延误)|赶上|赚钱|卖出|摆摊|出摊|出发|顺利到达|照常举行|帶傘|带伞/.test(q);
  const transaction = /购买|买到|买下|买上|锁单|[抢买]得[到上]|抢[上下]|买卖|购物|抢到|抢购|下单|订购|交易|成交|卖出|抢票|拍下|买不买得到|买票|订票|选座|(?:买|订到|订上).{0,6}(?:票|座)|预订/.test(q);
  const plan = /开幕前|装好|安装完|求谋|谋划|筹划|计划|规划|申请|审批|批复|批得?下|项目.{0,12}(?:完成|推进|落地|交付|通过|上线)/.test(q);
  const extra = (lostItem.test(q)?'lost':inferTopic(q)) || [
    ['lost',/丢了|遗失|失物|能找回|找得到|找回|落在哪|不见了/],
    ['marriage',/婚期|成婚|结婚|领证|订婚|婚事/],
    ['recognition',/(?:两科|[23]科|一科).{0,8}(?:过|及格|达标)|评上|评选|获评|授予|录取|面试|录用|入选|求职|上岸|选拔|笔试|复试|通过考试|考上|拿到名额|考试/],
    ['meeting',/见面|约见|见到|谒见|会面/],
    ['travel',/成行|出发|出行|抵达|到达|航班|赶上车|赶上飞机|误车|末班.{0,5}赶得上|赶上.{0,6}(?:车|地铁|航班)/]
  ].find(([,re])=>re.test(q))?.[0];
  const indirect=/会不会影响|耽误|取消|赶上|是否照常|要不要|回消息|回复|回音|递补|转正|收到通知|恢复|修复|名额|解封|补位/.test(q);
  const aboutWeather=/(?:会不会|是否|几时|几点|多久|会|能|还有|有可能)(?:下雨|下雪|有雪|降雪|放晴|降雨|刮风|转晴|停雨|雨停)[呢呀吗么？?]*$/.test(q);
  const alreadyBought=/(?:已(?:经)?|刚刚?)(?:成功|在网上|提前|顺利|在线)?(?:购买|买到|抢到|买了|买票|买下|付款|订票|下单)|(?:买|抢)到票了|订好了/.test(q) ||
    /(?:买到|买来|买回|刚买)的.{0,10}(?:坏|耐用|寿命|能用多久|丢了|不见)/.test(q);
  const nextEvent=!!shipment(q) || /发货|到货|收货|快递|配送|送到|签收|回消息|回我|回信|回电话|给我.{0,5}答复|回复|回音|收到.{0,8}通知|有消息|面试通知|回覆|补位|递补|候补转正|恢复|修复|解封|白名单/.test(eventOf(q));
  const ride=isSeat(q) && extra!=='lost';
  const impact=weather && /影响|耽误|延误|取消|延期|停办|照常|按时到|赶到/.test(q);
  const topic = risk ? 'sensitive' : override || (isPayout(q)?'general':
    documentTarget(q) && extra!=='lost' && !aboutWeather?'planning':
    appearance(q) && extra!=='lost' && !transaction && !aboutWeather?'general':
    /(?:考试|面试|开会)前.{0,6}赶到|赶得及到/.test(q)?'travel':
    impact && /航班|列车|到达|出发|赶到|行程|成行|飞机|机场|车站|出行/.test(q) && !ride ? 'travel' :
    impact && /考试|比赛/.test(q) && !/通过|合格|夺冠|晋级/.test(q) && !ride ? 'general' :
    aboutWeather || (weather && !event && !indirect && !ride && (!extra || /见到太阳|见到阳光/.test(q))) ? 'weather' :
    nextEvent || ride || /抢到.{0,5}(?:名额|资格|白名单|使用权)/.test(q) ? 'general' :
    transaction && !alreadyBought && extra!=='lost' ? 'transaction' : extra || (plan ? 'planning' : 'general'));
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
function evidence(chart, question = '', override, intent, options={}) {
  const sceneTopics={seat:'general',slot:'general',reply:'general',system:'general',application:'planning',
    transaction:'transaction',travel:'travel',lost:'lost',work:'general',general:'general'};
  const inferredTopic = Object.hasOwn(sceneTopics,options.scene) ? sceneTopics[options.scene] :
    ['seat','reply','slot','recovery'].includes(intent)?'general':undefined;
  const focused = focusOf(question);
  const domainDefault=domainTopic(options.domain);
  const fixed=structural(intent)?(intent==='locate'?'lost':'general'):undefined;
  const method = route(question, override || (options.weather!==undefined?'weather':undefined) || fixed || (!focused && domainDefault) ||
    (inferTopic(focused) ? undefined : inferredTopic || domainDefault));
  validateOptions(method.topic,intent,options);
  dayContext([],options.dayBranch);
  const { topic } = method;
  const weather = topic === 'weather';
  const restricted = topic === 'sensitive';
  const spec=topics[topic];
  const ids = new Set();
  const related=weather || restricted ? [] : relations(chart);
  if (!weather && !restricted && (options.weather!==undefined || options.rainState!==undefined)) throw new Error('请在天时问题中使用天气参数。');
  const raw=normalized(question);
  const response=presentation(raw);
  const time=eventTime(appearance(focused)?raw:focused,chart.clock,options);
  const context=contextFor(chart,method,focused,intent,related,{...options,hasPeriod:!['unspecified','soon','point'].includes(time.kind)});
  const byShape=structural(context?.goal);
  const view=imagery(chart,context?.goal,topic);
  if (context?.goal==='identify' && appearance(focused)) {
    context.focus='按原问分别核对人物与衣着，保留事先约定的观察对象。';
    view.focus='从类属和卦应查所问属性，用动变检验不同解释，别把上下卦直接分配给上下装。';
  }
  const event=restricted?null:eventContext(time,focused,topic,context,options);
  if (context) context.condition=event.condition;
  if (weather) {
    for (const id of ['JZ-012','JZ-013','JZ-014','JZ-015','JZ-016']) ids.add(id);
  } else if (byShape) {
    for (const id of ['JZ-011','XL-002','JZ-002']) ids.add(id);
    if (topic==='lost') ids.add('LY-007');
    for (const part of view.parts) ids.add(imageId(part.number));
  } else if (!restricted) {
    // Transactions have one dedicated guide in study.notes. No fallback to the
    // incompatible acquisition rule if that guide is absent.
    if (spec.id) ids.add(spec.id);
    for (const id of ['JZ-002','JZ-003','JZ-004','JZ-005','JZ-010','XL-002']) ids.add(id);
    for (const id of ['JZ-006','JZ-007','JZ-011','LY-017','LY-018','LY-019','LY-020','LY-021']) ids.add(id);
    for (const part of positions(chart)) ids.add(imageId(part.number));
    if (/先天|后天|爻辞|取法/.test(question)) ids.add('LY-001');
    if ((options.observation && options.observation!=='none') || /外应|当时听|当时看/.test(question)) {
      for (const id of ['LY-008','LY-022','LY-023']) ids.add(id);
    }
  }
  ids.add('JZ-008');
  if (chart.method!=='existing') for (const id of ['JZ-001','JZ-019']) ids.add(id);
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
  const images=weather ? weatherImages(chart).map(image=>missing.includes('JZ-013')?{...image,source:null}:image) : [];
  const detail=context && !byShape ? dynamics(chart,context,options,sceneData,new Set(references.map(e=>e.id))) : null;
  if (detail && !detail.guide) missing.push('scenes');
  const season=weather ? calendar(chart.clock,options) : null;
  // focusOf strips final punctuation for routing. Preserve an interrogative
  // ending here so a tentative question cannot become a weather observation.
  const sky=weather?weatherReading(focused+(/\?\s*$/.test(raw)?'?':''),images,options):null;
  const analysis=byShape?structureAnalysis(view,event.place):analyze(chart,topic,related,sky,focused);
  const document=topic==='planning' && !options.domain ? documentTarget(focused) : null;
  const indirect=document || event?.payout || event?.ride || (method.weatherContext && topic==='general' && /影响|耽误|照常/.test(focused));
  const domain=byShape || (indirect && !options.domain) ? null : describeDomain(chart,focused,topic,context,options);
  if (detail && /装上|安装|装好/.test(focused) && !/假装|安装包/.test(focused)) detail.comparison.target='按要求完成安装';
  if (detail && document) detail.comparison.target=document;
  if (detail && event.parcel) detail.comparison.target=event.parcel==='delivery'?'包裹送到指定地点':'包裹实际交给承运方';
  if (detail && event.payout) detail.comparison.target=event.payoutTarget;
  if (detail && event.ride) detail.comparison.target=rideTarget(event.ride,context.window,detail.comparison.target);
  if (detail && topic==='recognition' && /奖学金/.test(focused)) detail.comparison.target='获评奖学金';
  if (detail && event.polarity==='absence') detail.comparison.decision='判断联系是否出现，再按原问的否定方向回答。';
  if (domain && detail) detail.comparison.target=domain.target;
  if (detail && !domain && topic==='recognition' && wenxin.examTarget(focused)) detail.comparison.target=wenxin.examTarget(focused);
  if (detail && context?.goal==='reply') {
    if (/通知/.test(focused)) detail.comparison.target='收到所问的通知';
    else if (/联系我|联络我|找我/.test(focused)) detail.comparison.target='对方实际联系我';
  }
  if (options.domain && detail && !domain) missing.push('domains');
  let ruling=null, classic=null;
  if (detail) {
    Object.assign(detail,assess(chart,detail,context,{...options,domain:domain?.id}));
    ruling=resolve(detail,context,topic,domain);
  }
  if (detail || byShape) {
    try {
      const base=verse(chart.base.number,chart.movingLine);
      const changed=verse(chart.changed.number,chart.movingLine);
      if (base.line.name!==chart.movingName) throw new Error('动爻与底本不一致。');
      classic={base,changed:{number:changed.number,name:changed.name,statement:changed.statement,
        image:changed.image,url:changed.url},
        use:'核对本卦动爻与小象的适用条件；变卦仅参卦辞与大象，不再另取一条动爻。'};
    } catch { missing.push('zhouyi'); }
  }
  if (context?.goal==='unclear') analysis.clarifier=ambiguousAward(focused)
    ?'你问的是能否获评，还是钱能不能实际到账？':'你最想确认的是哪一件事会不会发生？';
  else if (context?.scene==='seat') {
    analysis.clarifier=context.window==='unspecified' &&
      chart.relation.replace('用','')!==detail.parts.at(-1).relation ?
      '你只算上车就有座，还是途中坐到也算？':null;
  } else if (context?.goal==='choice' && !/更快|更早|便宜|省时|上场|收入|省钱|更稳|更合适/.test(question)) {
    analysis.clarifier='比较这两个选择，你最看重什么结果？';
  } else if (context && !byShape && (context.goal!=='result' || context.window!=='unspecified' ||
        (context.scene!=='general' && topic==='general'))) analysis.clarifier=null;
  if (sky) {
    if (sky.present || sky.checkNow || sky.hasLater || sky.blind || (options.window && options.window!=='unspecified') || time.kind!=='unspecified' ||
        ['ongoing','prolonged','conditional'].includes(sky.state) && ['stop','duration','amount'].includes(sky.target)) analysis.clarifier=null;
    if (sky.clarifier) analysis.clarifier=sky.clarifier;
  }
  if (event?.place && topic==='lost') analysis.clarifier=null;
  if (event?.path==='compare' || (context?.scene==='seat' && context?.goal==='choice') ||
      (/问合作|合作能/.test(focused) && topic==='general')) analysis.clarifier=null;
  if (event?.parcel || document) analysis.clarifier=null;
  if (event?.payout && !byShape) {
    analysis.clarifier=ruling?.orientation==='undetermined' && context.window==='deadline' && !/财务|打款中|打款流程|已(?:经)?(?:汇|发放|转账|打款)|等待打款|(?:已(?:经)?|刚)收到(?:打款|付款|转账)通知/.test(focused)
      ?'这笔款现在已经交给财务打款了吗？':null;
  }
  if (topic==='recognition' && /奖学金/.test(focused) && /评上|获评|入选/.test(focused)) analysis.clarifier=null;
  if (topic==='transaction' && (['opening','during'].includes(context?.window) ||
      /(?:第[二三2-9]轮|补货|下一轮).{0,8}(?:能|会|能否|有没有)/.test(focused))) analysis.clarifier=null;
  if (method.weatherContext && topic==='general' && /影响|耽误/.test(focused)) analysis.clarifier=null;
  if (!byShape && event?.condition==='closed') analysis.clarifier='这次原有的机会后来重新开放了吗？';
  if (byShape) method.label=context.goal==='identify'?'辨物与射覆':'失物定位';
  const study=select(chart,{topic,context,domain,detail,event,ruling,weather:sky,imagery:view,studyId:spec.studyId},focused,options);
  const guide=study?.interpretation;
  const scene=situation(raw,event,guide,options);
  if (scene) guide.situation=scene;
  const scopeQuestion=clarify(scene,raw,options);
  if (scopeQuestion) analysis.clarifier=scopeQuestion;
  const rounds=options.rounds??0;
  if (![0,1,2].includes(rounds)) throw new Error('补问轮数应为 0、1 或 2。');
  const mind=wenxin.build(focused,{topic,context,event,detail,ruling,domain,study});
  analysis.clarifier=wenxin.clarify(mind,analysis.clarifier,rounds);
  const noPrompts=options.direct||response.mode==='conclusion-only'||wenxin.direct(raw);
  if (noPrompts || rounds===2 || (domain && event?.condition!=='closed' && !['overview','compare'].includes(domain.stage))) analysis.clarifier=null;
  analysis.questionsLeft=noPrompts || restricted ? 0 :
    context?.goal==='identify' ? Number(!!analysis.clarifier) : 2-rounds;
  if (study?.missing.length) missing.push(...study.missing);
  if (response.mode!=='conclusion-only') missing.push(...readers.missing);
  const includeNotes=!restricted && response.mode!=='conclusion-only';
  if (includeNotes) missing.push(...zhiji.missing);
  const reading={ version,...method,wenxin:mind,study,imagery:view,context,domain,classic,ruling,event,weather:sky,
    scope:restricted?'structure':byShape?'imagery':method.topic==='general'?'general-analogy':'topic-analogy',
    sourceStatus:missing.length?'partial':'available', missing,
    guidance:byShape?view.focus:spec.subject+(method.weatherContext?' 天气是事件背景。':''),
    relations:related, images, references, analysis,detail,weatherSeason:season };
  const learning=response.mode==='conclusion-only'?null:readers.five(chart,reading,focused);
  return {response,explanation:explain(chart,reading,options),learning,
    zhiji:includeNotes?zhiji.build(chart,reading,options):null,...reading};
}
module.exports = { sources, active, lookup, cite, route, relations, evidence };
