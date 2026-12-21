'use strict';
// Modern analogies are optional. Neither a missing catalogue nor a bad row
// should prevent a cast or change which traditional topic applies.
const { positions } = require('./dynamics.cjs');
let data;
try { data = require('../references/data/domains.json'); } catch { data = null; }

const topicMap = {
  education:'recognition', civil:'recognition', job:'recognition', competition:'recognition',
  relationship:'general', 'school-choice':'general', 'job-choice':'general'
};
const domains = Object.freeze(Object.keys(topicMap));
const domainTopic = id => domains.includes(id) ? topicMap[id] : undefined;

// Question normalization is independent of the original glyph used for casting.
const variants = {試:'试',國:'国',線:'线',調:'调',劑:'剂',擬:'拟',職:'职',進:'进',學:'学',業:'业',
  選:'选',擇:'择',崗:'岗',賽:'赛',競:'竞',獎:'奖',晉:'晋',級:'级',戀:'恋',復:'复',複:'复',
  關:'关',係:'系',嗎:'吗',願:'愿',錄:'录',實:'实',習:'习',聯:'联',繫:'系',綫:'线',慮:'虑'};
const clean = q => String(q || '').normalize('NFKC').toLowerCase().replace(/\s/g,'')
  .replace(/[\u3400-\u9fff]/g,c=>variants[c] || c);

// “一志愿录取，不算调剂” and “不算调剂，一志愿录取” have the same scope.
const omitExcluded = q => q.replace(/(?:排除|不含|不算|不包括|不考虑|不接受|不走|不要|不看|不问|不是)(?:第?一志愿|调剂)|(?:第?一志愿|调剂)(?:不算|不考虑|不包括在内|除外)/g,'');

// Keep the broader subject (e.g. 考研) but use the last concrete question
// for its stage. A bare “能吗” after a comma adds no new objective.
function eventOf(q) {
  q = omitExcluded(q);
  const last = q.split(/[,，;；。!?！？]|只(?:想问|问|看)|问的是/).filter(Boolean).at(-1);
  return last && /线|入围|复试|笔试|进面|面试|调剂|志愿|录[取用]|上岸|考上|聘|offer|到岗|入职|转正|复合|和好|联[系络]|见面|回[复信音我]|通知|消息|晋级|出线|赢|获奖|夺冠|最终|正式|能否|能不能|会不会|是否/i.test(last) ? last : q;
}
const choice = /二选一|哪个更|哪[家所个]好|哪所|哪家更|哪种更|选哪|哪边更|还是(?!不|没|会|想|能|得|要|有|可以|希望|只能|比较|原来)/;
const school = /学校|院校|大学|学院|择校|选校|校[ab甲乙]|[ab甲乙]校|两所|两校|专业/;
const work = /工作|职位|岗位|职业|公司|单位|offer|跳槽|去留/;
const civil = /考公|公考|公务员|国考|省考|考编|编制考试|事业编|事业单位|选调生|行测|申论|进面(?!试)|拟录用公示/;
const job = /求职|找(?:到)?工作|应聘|招聘|校招|社招|简历|投递|面邀|终面|offer|入职|到岗|转正考核|试用期|实习.{0,5}转正|跳槽|跳到.{0,6}公司|(?:公司|工作|岗位|单位|hr).{0,10}(?:面试|复试|录用|转正|回[复音])|面试.{0,10}(?:工作|公司|岗位|录用)|招聘方/;
const education = /考研|读研|研究生|研考|硕士|考博|保研|推免|升学|高考|中考|专升本|一志愿|初试|复试|国家线|单科线|总分线|分数线|院校线|校线|专业线|拟录取|调剂(?:志愿|名额|申请|有?资格|复试|录取|成功|有戏|能|吗|最终|正式|$)|(?:能|可否|可以|想|申请|参加|通过)调剂|(?:大学|学校|学院|院校).{0,10}(?:录取|考上)|考上.{0,10}(?:大学|学校|学院)/;
const relationship = /前任|前[男女]友|分手|恋爱|感情|暗恋|表白|告白|复联|断联|复合(?!材|肥|物|型|词|体|板|地板|函数|结构|加工|指标|增速|利率)|重归于好|重修旧好|破镜重圆|重新在一起|和好如初/;
const competition = /比赛|竞赛|大赛|锦标赛|联赛|决赛|小组赛|淘汰赛|夺冠|拿冠军|晋级|出线|获奖|拿奖|赢球/;

function identify(q) {
  const goal = eventOf(q);
  // A named institution, interview or contest can be mere background.
  if (/丢了|遗失|失物|找回|不见了|赶上车|出发|出行|抵达|到达|婚期|成婚|结婚|领证|订婚|婚事|抢票|买票|门票|发货|到货|退票|会下雨|会下雪/.test(goal)) return;
  if (choice.test(q) || /择校|选校|选专业|工作选择|岗位选择|选工作|两份offer|两个offer/.test(q)) {
    if (school.test(q) && !work.test(q)) return 'school-choice';
    if (work.test(q) && !school.test(q)) return 'job-choice';
  }
  if (relationship.test(goal)) return 'relationship';
  if (civil.test(q)) return 'civil';
  if (job.test(q)) return 'job';
  if (education.test(q)) return 'education';
  if (relationship.test(q)) return 'relationship';
  if (competition.test(q) && !/取消|延期|推迟|举办|举行|照常|开赛时间|停办|转播|观赛/.test(goal)) return 'competition';
}

function inferTopic(question) {
  const q = clean(question);
  const id = identify(q);
  if (id === 'relationship' && /见面|约见|会面/.test(eventOf(q)) && !/复合|和好|在一起/.test(eventOf(q))) return 'meeting';
  return domainTopic(id);
}

function educationStage(q,goal) {
  // 志愿 is a channel, not a window. If both channels occur, the requested
  // one is normally the latter (“一志愿落选，调剂能成功吗”).
  q = omitExcluded(q);
  const first = q.lastIndexOf('一志愿') > q.lastIndexOf('调剂');
  const transfer = !first && q.includes('调剂');
  if (/正式录取|最终.{0,8}(?:录取|上岸|考上)/.test(goal) && !/最终.{0,6}拟录取/.test(goal)) {
    return first ? 'first-final' : transfer ? 'transfer-final' : 'final';
  }
  if (/拟录取|待录取/.test(goal)) return first ? 'first-provisional' : transfer ? 'transfer-provisional' : 'provisional';
  if (/调剂(?:申请|有?资格|条件)|申请调剂|参加调剂|填报调剂/.test(goal)) return 'transfer-entry';
  if (/调剂.{0,6}(?:成功|录取|上岸)|(?:能|可以)调剂到/.test(goal)) return 'transfer';
  if (/录取|考上|上岸|一志愿.{0,5}(?:上|成|有戏|稳)/.test(goal)) return first ? 'first-final' : transfer ? 'transfer' : 'final';
  if (/复试(?!线).{0,8}(?:能|会|可以|可否).{0,3}(?:通过|合格)|通过复试(?!线)/.test(q)) return 'retest';
  if (/入围|进(?:入)?.{0,6}复试(?!线)|复试(?:名单|资格|机会|邀请|通知)|参加复试|进复(?!试)/.test(goal)) return transfer ? 'transfer-shortlist' : 'shortlist';
  if (/国家线/.test(goal)) return 'national-line';
  if (/校线|院线|院校线|专业线|复试线/.test(goal)) return 'school-line';
  if (/复试/.test(goal)) return 'retest';
  if (/初试|过线|分数线|单科|总分/.test(goal)) return 'exam';
  if (transfer) return 'transfer';
  return 'overview';
}

// The first matching row describes one observable event, never its outcome.
const stages = {
  civil: [
    ['final',/正式录用|正式聘用|最终.{0,6}录用|上岸|考上/], ['provisional',/拟录用|拟聘|公示/],
    ['review',/复审|政审|考察/], ['shortlist',/进面|进入面试|面试(?:资格|名单|机会)|入围|递补/],
    ['interview',/面试/], ['written',/笔试|合格线|过线/], ['final',/录用|聘用/]
  ],
  job: [
    ['probation',/转正|通过试用期/], ['onboard',/入职|到岗|报到/], ['offer',/offer|录用|聘用|找到工作/],
    ['shortlist',/进(?:入)?.{0,3}面试|进终面|面邀|面试(?:资格|机会|邀请)|邀约/], ['interview',/面试|初面|终面|复试|[一二三]面/], ['screen',/简历|笔试|筛选/]
  ],
  relationship: [
    ['sustain',/维持|长久|稳定|持续|走下去/], ['reconcile',/复合|和好|重归于好|重修旧好|破镜重圆|重新在一起/],
    ['meet',/见面|约见|见到|会面/], ['contact',/联系|复联|联络|找我/], ['start',/在一起|表白|告白|确定关系/]
  ],
  competition: [
    ['champion',/夺冠|冠军|第一名|金牌/], ['award',/获奖|拿奖|得奖|奖项|等奖|奖牌/],
    ['advance',/晋级|出线|入围|进(?:入)?.{0,4}(?:决赛|复赛|下一轮|强)/], ['qualify',/上场|出场|参赛资格|入选/], ['win',/赢|胜|取胜/]
  ]
};
function stageOf(id,q,context) {
  if (id.endsWith('-choice')) return 'compare';
  if (context?.goal === 'reply') return 'reply';
  const goal = eventOf(q);
  if (id === 'education') return educationStage(q,goal);
  return stages[id].find(([,pattern])=>pattern.test(goal))?.[0] || 'overview';
}

function describeDomain(chart,question,topic,context,opts={}) {
  if (['weather','sensitive'].includes(topic)) return null;
  const q = clean(question);
  const id = opts.domain ?? identify(q);
  if (!domains.includes(id)) return null;
  if (!opts.domain && (!['general','recognition','meeting','planning'].includes(topic) ||
      ['seat','travel','transaction','lost','system'].includes(context?.scene))) return null;
  const entry = data?.domains?.[id];
  const stage = stageOf(id,q,context);
  const pair = stage === 'reply' ? data?.reply : entry?.stages?.[stage];
  const text = s => typeof s === 'string' && s.trim();
  if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(text) ||
      ![data?.origin,entry?.label,entry?.limit].every(text) ||
      ![...'乾兑离震巽坎艮坤'].every(t=>text(entry.images?.[t]))) return null;
  const [target,check] = pair;
  const {label,limit} = entry;
  const parts = positions(chart);
  const images = [...new Set(parts.map(p=>p.name))].map(trigram=>({trigram,
    roles:parts.filter(p=>p.name===trigram).map(p=>p.key),analogy:entry.images[trigram]}));
  return {id,label,stage,target,checks:[check,limit],images,origin:data.origin,
    summary:[`${label}（项目类比） · ${target}`,`已知事实优先。${check}`]};
}

module.exports = {domains,domainTopic,inferTopic,describeDomain,eventOf,choice};
