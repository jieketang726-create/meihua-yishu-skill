'use strict';
// A way to read the six positions, not a vote or a meteorological model.
const questions={
  rain:'看有没有实际落雨。风、云、阴天都不能单独作雨证。',
  stop:'看从有雨到停止的变化，停一会和整段转干分开。',
  clear:'看能否见到晴明。无雨仍可能阴天。',
  amount:'先看有无雨，再论雨势，不换算成毫米或概率。',
  duration:'先确认降雨出现，再论持续长短。无雨时长不适用。',
  other:'只取与所问天气现象有关的线索。'
};
const states=['unknown','dry','ongoing','prolonged','conditional'];
function targetOf(full) {
  // An earlier clause can describe rain while the last one asks about sunshine.
  if (/雨.{0,6}停了.{0,18}(?:还|再|又|继续).{0,6}(?:下|落|降)/.test(full)) return 'rain';
  const clauses=full.split(/[,，。；;？?]/).filter(s=>/雨|晴|停|太阳|阳光|多久|多大|持续/.test(s));
  const q=clauses.filter(s=>/只(?:问|看|关心)|能否|会不会|能停|会停|什么时候|何时|多久|吗|呢/.test(s)).at(-1)
    || clauses.at(-1) || full;
  if (/雨.{0,10}结束|停雨|雨.{0,12}(?:停|止)|收雨|雨歇|(?:会|能|何时|几点|多久|什么时候)停/.test(q) && !/(?:没|未)停.{0,10}晴/.test(q)) return 'stop';
  if (/放晴|转晴|见(?:到)?(?:太阳|阳光)|出太阳|晴(?:天|朗|吗)|云开/.test(q)) return 'clear';
  if ((intensity.test(q)||/多大|下大雨|大吗/.test(q)) && !/多久|持续/.test(q)) return 'amount';
  if (/多久|多长|久吗|持续|一整天|下一天|一直下(?:雨)?|(?:下|连下|连续下)(?:雨)?(?:几|多|[两一二三四五六七八九十]|\d+)(?:个)?(?:小时|天|分钟)/.test(q)) return 'duration';
  if (/雨|降水/.test(q)) return 'rain';
  return 'other';
}
// Separate a question about observed rain from a report of rain or dryness.
// Retain distinct questions. Only the last one supplies the traditional target.
const asksRain=/有没(?:有)?(?:在|正在|已经)?(?:下|降|落|飘)?雨|下没下(?:过)?雨|下不下雨|下雨了?没|是不是(?:在|正在|已经)?下(?:着)?雨|(?:是否|会不会|有无|能否|会|可能|还要)(?:已经|再|在|正在|开始|继续)?(?:有|下|落|降|飘)雨|(?:下着雨|下雨|有雨|落雨|没雨|降雨|在下)(?:了)?(?:吗|么|没[有]?|呢|[?？])|有雨还是|无雨还是|晴(?:还是|是)雨/;
const intensity=/雨量|雨势|雨[有能会]?多大|雨大|雨小不小|下得?大不大|大不大|大[小]?还是小|小还是大|大雨还是|小雨还是|暴雨|[大小]雨吗|下多大|淅淅沥沥|毛毛雨/;
const duration=/多久|多长时间|下多长|持续多|久吗|一整天|一直下(?:雨)?吗|能下(?:几[天小时分]|多久)|会连续下|会下(?:一会|很久)/;
const cessation=/雨[还要几多久能再会]*停(?:吗|下|止|了没|[?？]|$)|(?:会|能|何时|几点|多久|什么时候)停|停雨吗|止雨吗/;
const now=/此刻|眼下|当前|目前|这会儿|此时|现在|当下|眼前|正在下(?:着)?雨/;
function aims(q,target,override) {
  if (override) return [target];
  const requested=[];
  if (asksRain.test(q)) requested.push('rain');
  if (intensity.test(q)) requested.push('amount');
  if (duration.test(q)) requested.push('duration');
  if (cessation.test(q) && !/一直没停|还没停/.test(q)) requested.push('stop');
  if (/放晴|转晴|见(?:到)?(?:太阳|阳光)|会晴吗/.test(q)) requested.push('clear');
  return [...new Set([...requested,target])];
}
function rainState(q) {
  const parts=q.split(/[,，。；;！!]|(?<=[?？])/).filter(Boolean);
  const conditional=parts.some(s=>/(?:如果|若是|万一|假设|要是|假如|假定|倘若).{0,12}雨/.test(s));
  if (conditional) return 'conditional';
  // The same word in an interrogative ("有没有") and a statement ("没有")
  // must not supply the same premise. Keep a prior report before a follow-up.
  q=parts.filter(s=>!asksRain.test(s) &&
    !/猜|是否|是不是|有没|有没有|下没下|下不下|不确定|不清楚|不知道|预报|预计|听说|好像|可能|应该|据说|算一下|断一下|[?？]|[吗么呢]$/.test(s) &&
    !/(?:明[天晚早日]|后天|未来|下周|会不会|会|能否).{0,10}(?:下|落|降|久|有|没|无|停).{0,5}雨|(?:雨|降水)(?:会不会|会|是否|预计|可能)(?:一直|持续|连下)/.test(s)
  ).join('，');
  if (/(?:雨停了|雨.{0,4}(?:已经|刚|早就)停|(?:现在|目前|一直|还|今天|已经).{0,3}(?:没|无|未)(?:有)?(?:下|落|降)?雨)/.test(q)) return 'dry';
  if (/久雨|连日(?:大|下)?雨|(?:连续|连着|已经|持续|一直)下雨(?:有|了)?(?:十几|[两二三四五六七八九十几多]|[2-9]|\d{2,})天|(?:雨.{0,6}(?:连下|连续下|持续|下)|(?:已|连|一直|持续|连续)下|下(?=了.{1,4}天的?雨))了?(?:十几|[两二三四五六七八九十几多]|[2-9]|\d{2,})天/.test(q) && /雨/.test(q)) return 'prolonged';
  if (/(?:现在|目前|这里|眼下|此刻|这会儿)(?:外面|这里|当地|我这边|这边)?(?:还|正)?(?:有|在?下)雨(?:了|呢)?$|(?:刚才|刚刚|现在)下了(?:些|点|一阵)?雨.{0,6}(?:还在下|(?:现在)?会停)|(?:正在|还在|现在在|一直在|这会儿在|目前在|现在正|已经在)下雨|一直下雨|下着雨|(?:刚(?:刚)?|已(?:经)?)开始下雨|下了(?:一整|半|一)天的?雨|雨.{0,4}下了(?:一整|半|一)天|雨(?:还没停|一直没停|下着|正在下|已经下了)|下了.{1,4}小时(?:的)?雨/.test(q)) return 'ongoing';
  return 'unknown';
}
function weatherReading(q,images,options) {
  const target=options.weather??targetOf(q);
  const state=options.rainState??rainState(q);
  if (!Object.hasOwn(questions,target)||!states.includes(state)) throw new Error('天时目标或雨况不明，请用 --help 查看选项。');
  const stages=['base','mutual','changed'].map(role=>({
    role,upper:images.find(i=>i.role===role&&i.position==='upper').trigram,
    lower:images.find(i=>i.role===role&&i.position==='lower').trigram
  }));
  const phases=signs=>stages.filter(p=>signs.includes(p.upper)||signs.includes(p.lower)).map(p=>p.role);
  const rain=phases('坎'),clear=phases('乾离'),cloud=phases('坤兑'),gen=phases('艮');
  const stop=state==='prolonged'?gen:[];
  const signals=[questions[target]];
  const name={base:'本',mutual:'互',changed:'变'};
  const where=roles=>roles.map(r=>name[r]).join('、');
  const tasks=aims(q,target,options.weather!==undefined);
  const asksIfRain=asksRain.test(q);
  // "现在有没有雨？如果有，接下来两小时会停吗" asks two things
  // at different times. A later window cannot stand in for the first check.
  const pastMention=/下过(?:了)?(?:一场|一阵|一点)?雨|雨.{0,4}下过|(?:已经|刚才|之前|先前)下了(?:一场|一阵|一点)?雨/.test(q);
  const hasLater=/接下来|稍后|随后|等一?下|未来|还会|会再|往后|(?:小时|分钟)(?:内|后)/.test(q);
  const checkNow=q.split(/[,，。；;？?]/).some(s=>now.test(s) && (asksRain.test(s)||/还在下吗|还下着吗/.test(s)) &&
    !/未来|接下来|稍后|明天|后天|(?:小时|分钟)(?:内|后)/.test(s));
  const stopNow=target==='stop' && /(?:雨.{0,6}停(?:了|没|了吗|了没|没有)|停雨了|雨.{0,6}止了)/.test(q);
  const present=now.test(q) && !/明[天晚早日]|后天|下周|未来|接下来|等一?下|稍后|一会|(?:小时|分钟|天)(?:内|[之以]?后)|几点|何时|什么时候/.test(q)
    && (!['stop','duration'].includes(target)||asksIfRain||stopNow);
  const blind=/盲猜|盲断|猜(?:一猜|一下|猜|我|现|此)|射覆|押一个|只押|不查天气/.test(q);
  const future=/(?:明[天早晚日]|后天|下周|将来|如果|假如|一旦)/.test(q);
  if (target==='stop'||target==='duration') {
    if (state==='dry') signals.push('目前无雨，先核实是否在问未来某场雨。');
    if (state==='unknown') signals.push(target==='duration'&&(future||asksIfRain)?'先判断是否落雨，再谈这一场雨的长短。':'尚不知是否已经下雨。');
    if (state==='conditional') signals.push('以确实开始落雨为前提。');
  }
  if (rain.length) signals.push(where(rain)+'见坎，有雨意。');
  if (clear.length) signals.push(where(clear)+'见乾或离，有晴明线索。');
  if (rain.length&&clear.length) signals.push('晴雨线索并存。核对所问时段与变化，重复出现的卦不累加。');
  if (cloud.length) signals.push(where(cloud)+'见坤或兑，可取阴。');
  if (gen.length) signals.push(where(gen)+'见艮。'+(stop.length?'已知久雨，可参止意。':'可取山云，未确认久雨不据此断雨停。'));
  if (phases('巽').length) signals.push('见巽可取风，风本身不足以推出下雨。');
  if (phases('震').length) signals.push('见震可参雷，核对季节和当地情况。');
  const clarifier=state==='unknown' && !asksIfRain && !blind && !present && (target==='stop'||(target==='duration'&&!future))?'当地现在已经开始下雨了吗？':null;
  const also=tasks.filter(x=>x!==target);
  return {target,also,tasks,state,present,checkNow,pastMention,hasLater,blind,stages,rain,clear,cloud,stop,signals,clarifier};
}
module.exports={weatherReading,questions,states};
