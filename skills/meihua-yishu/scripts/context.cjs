'use strict';
const { domains, eventOf, choice } = require('./domains.cjs');
const { routeOfRide,isPayout,ambiguousAward } = require('./event.cjs');
const { structural, objectGoal }=require('./imagery.cjs');
const { timingText } = require('./event-time.cjs');
// Answers depend on the event being asked about. These are comparison axes,
// not new divination schools, predictions or exhaustive lists of occupations.
const scenes=['general','seat','slot','transaction','reply','application','work','lost','system','travel'];
const windows={
  opening:'只判开局。后段才出现的机会不能提前算进来。',
  during:'所问时段内出现一次就算，分清一开始与后来。',
  continuous:'要求从头到尾维持，中途恢复不能抹去先前的中断。',
  deadline:'到指定截止点为止，不能把末段自动放进时限。',
  final:'以后段实际结果为准，中途进展不能当作已成。',
  unspecified:'按原问判断，期限没有说明就不自设。'
};
const goals={
  identify:'猜具体物品、形态或用途。时间可以限定对象，不自动成为成事期限。',
  locate:'问物品在哪里，先给有顺序的搜寻范围，找回与否另论。',
  seat:'看能否实际坐下，区分上车即有座、途中坐到和全程有座。',
  result:'围绕用户指定的结果，分别看眼下阻力、过程变化和最终条件。不要用中间进展替代结果。',
  deadline:'把用户给定的截止点与最终成事分开。后段缓和不能自动算在截止前。',
  reply:'只判断有没有明确回音。收到回复、得到同意和实际履行是三个不同结果。',
  slot:'区分能否进入队列、有没有递补机会和最终取得名额。只要用户指定的那一步。',
  choice:'在一个盘里按同一目标比较选项。没有事先约定的对应关系，不能事后把吉卦分给喜欢的选项。',
  recovery:'区分短暂恢复和持续可用。用互变解释中间波折与后续能否维持，不杜撰故障原因。',
  trend:'只说变化方向、转折条件和相反信号，不能捏造精确数值或日期。',
  cause:'从已知现象提出可区分的解释。卦象只能提示可能的阻力，不能证明事实因果或他人动机。',
  unclear:'先问清观察对象和想要判断的变化。保留原卦，不预设结果。'
};
function isSeat(q='') {
  // Venue words in station names do not turn a walk-on ride into a ticket purchase.
  q=q.replace(/(?:体育馆|图书馆|剧院|教室|自习室|餐厅)(?:地铁|公交)?站/g,'站');
  if (/(?:已(?:经)?|刚刚?)(?:买|抢|订)(?:好|了|到)?(?:车)?票|买(?:好|了)?(?:车)?票(?:之)?后|(?:车)?票(?:已(?:经)?)?买好了/.test(q) &&
      /(?:上车|车上|[班趟]车|还能|能|会|有没).{0,6}(?:有座|座位|坐到|坐下)/.test(q) && !/选座|订座|座位票|再买/.test(q)) return true;
  if (/买.{0,6}(?:票|座)|抢票|选座|订座|购票|预订|预约|订票|票务|列车票|车票|座位票|硬座票|二等座|剧院|演出|体育馆|餐厅|图书馆|教室|自习室/.test(q)) return false;
  if (/(?:这|下一|第一|另[一1])[班趟].{0,14}(?:座|坐下|坐到)/.test(q)) return true;
  return /(?:地铁|轻轨|公交|巴士|车上|上车|原车|通勤|动车|火车|公车|列车|大巴).{0,18}(?:座|坐下|坐到|位子|位置|有位|位坐)|(?:有没有座|抢到座|能有座|全程有座)/.test(q);
}
function windowFor(q,goal,requested,hasPeriod) {
  if (requested) return requested;
  q=timingText(q);
  if (/全程|从头到尾|一路有座|保持稳定|一直.{0,6}(?:坐|有座|稳定|正常|可用)|持续.{0,6}(?:用|稳定|运行)/.test(q)) return 'continuous';
  if (/到站前.{0,8}坐|到下车前.{0,8}坐|中途|途中|半路|路上能|坐一段|后来也算|补货也算|至少.{0,4}一次|哪怕.{0,5}一站/.test(q)) return 'during';
  // 志愿 is the requested route, not a round. A round that has already
  // finished is background, not the deadline for a later decision.
  if (/上车.{0,4}(?:就|即|马上|立刻|直接)|刚上车|一上车|第一时间|首轮|第一轮|开售即|一开始/.test(q)) return 'opening';
  if (goal==='seat'||goal==='choice') return 'unspecified';
  if (hasPeriod) return 'deadline';
  if (goal==='deadline'|| /今晚|本周|今天|明早|明晚|明天|后天|月底|之?前[能可吗]|截止|小时内|点前|周[一二三四五六日天]前/.test(q)) return 'deadline';
  if (/最终|最后(?!一次|见到|看到|看见|在)|到头来|到下车|能否办成|正式录[取用]/.test(q)) return 'final';
  return 'unspecified';
}
function sceneFor(q,goal,topic,requested) {
  if (requested) return requested;
  if (goal==='seat') return 'seat';
  if (goal==='reply') return 'reply';
  if (goal==='slot') return 'slot';
  if (goal==='recovery') return 'system';
  if (['transaction','travel','lost'].includes(topic)) return topic;
  if (/申请|审核|审批|批复|批得?下|递交|通过初审/.test(q) || topic==='recognition') return 'application';
  if (/设备|服务端|网站|门禁|系统|程序|渲染|掉线|机器|服务器|推流|联机|网络|账号|软件/.test(q)) return 'system';
  if (/项目|工作(?!室)|交付|上线|验收|团队|发货|签收/.test(q)) return 'work';
  return 'general';
}
function goalFor(question,topic,requested,scene,domain) {
  if (topic==='sensitive' || topic==='weather') return null;
  const q=String(question||'').trim();
  if (Object.hasOwn(goals,requested)) return requested;
  const object=objectGoal(q,topic);
  if (object) return object;
  if (isPayout(q)) return /什么时候|几时|多久|几点|哪天|何时|按时|按期/.test(q)?'deadline':'result';
  if (topic==='general' && !scene && !domain && ambiguousAward(q)) return 'unclear';
  if (scene==='seat' || (topic==='general' && isSeat(q))) return routeOfRide(q)==='compare'?'choice':'seat';
  if (['slot','reply'].includes(scene)) return scene;
  if (domain?.endsWith('-choice') || choice.test(q) || /择校|选校|选专业|工作选择|岗位选择|选工作|两份offer|两个offer/i.test(q)) return 'choice';
  // A bare pronoun or an empty request is insufficient. Leave an actual
  // object intact even if it ends with exactly the same question.
  if (q && topic==='general' && !scene && !domain) {
    const subject=q.replace(/^(?:请问|想问一下|帮我看看)?(?:我(?:们)?的?)?/,'')
      .replace(/(?:咋样|如何|怎么样|(?:能不能|能否|能|会不会)(?:行|成|办成|成功)|成不成|行不行)?[吗呢呀？?。]*$/,'');
    if (/^(?:这(?:件|个)?事(?:情)?|这个|那件事|他)?$/.test(subject)) return 'unclear';
  }
  if (/为什么|原因|卡在哪里|哪儿出了问题/.test(q)) return 'cause';
  if (/(?:如果|假如|要是).{0,8}通知.{0,10}入围/.test(q)) return 'slot';
  if (/回复|回信|回我|回音|回消息|回电话|收到.{0,8}通知|会通知|(?:会|能|要)发通知|(?:发货|物流|快递|付款|入账|打款|到账|获奖|转账|发放|获评|发钱)(?:消息|通知)|(?:他|她|对方|朋友).{0,8}(?:会|能|主动)(?:不再|不|再|主动)?(?:联系|联络|找)我|答复|面试通知|通知.{0,5}(?:什么时候|几点|何时|多久|哪天|会发)|有消息|回覆/.test(q)) return 'reply';
  if (/候补|递补|排上|中签|补位|白名单|候选池/.test(q) ||
      (topic!=='recognition' && /转正|名额|入围/.test(q) && domain!=='job')) return 'slot';
  if (/恢复(?!联系|关系|联络|感情)|解封|重连|修好|修复(?!关系|感情)|复原|救回|复播|稳定运行/.test(q)) return 'recovery';
  if (topic==='lost' && /什么时候|何时|哪天|几时|多久|几点/.test(q)) return 'deadline';
  if (/什么时候|何时|几时|按时|准点|来得及|赶得上|截止|之前|周[一二三四五六日天]前|点前|号前|今晚内|今天内|多久|几点|哪天|如期|准时/.test(q)) return 'deadline';
  if (/趋势|走势|走向|接下来怎样|发展如何/.test(q)) return 'trend';
  return 'result';
}
function contextFor(chart,method,question,requested,relations,options={}) {
  const q = options.domain || method.topic==='recognition' ? eventOf(question || '') : question;
  const goal=goalFor(q,method.topic,options.path==='compare'?'choice':requested,options.scene,options.domain);
  if (goal===null) return null;
  if (structural(goal)) return {
    goal,scene:goal==='locate'?'lost':'general',window:'unspecified',deadlineRelevant:false,
    windowFocus:'以原问指定的物品、位置或场景为准。',focus:goals[goal],
    changes:'对照动爻前后的形态与功能，不预设为时间顺序。'
  };
  const scene=sceneFor(question,goal,method.topic,options.scene || (goal==='choice'&&isSeat(question)?'seat':undefined));
  const path=scene==='seat'?routeOfRide(q,options.path):null;
  let window=windowFor(q,goal,options.window,options.hasPeriod);
  if (!options.window && window==='unspecified' && ['journey','onboard'].includes(path)) window='during';
  if (!options.window && method.topic==='transaction') {
    const asked=timingText(q);
    if (/(?:补货|第[二三2-9]轮|后面|之后|再开售|后续).{0,8}(?:也算|都算|也行|都行|都可以)/.test(asked)) window='during';
    else if (/不算补货|补货不算|不含补货|不等补货/.test(asked)) window='opening';
    else if (!['during','continuous'].includes(window) &&
      /第一批|首批|首发|(?:开售|开抢|开卖|发售).{0,4}(?:马上|立刻|就|即|那一刻|瞬间)|(?:一|刚)(?:开售|开抢|开卖)/.test(asked)) window='opening';
  }
  const end=relations.find(r=>r.role==='changed' && r.position!==chart.tiPosition);
  const mid=relations.filter(r=>r.role==='mutual').map(r=>r.relationToOriginalBody);
  const supportive=['比和','生体','体克'];
  const opening=chart.relation.replace('用','');
  const lifted = supportive.includes(end.relationToOriginalBody);
  const slowTrade=method.topic==='transaction' && opening==='体克';
  const openingDelay=slowTrade && ['opening','continuous'].includes(window);
  const contrasting = lifted!==supportive.includes(opening);
  const changes = openingDelay ? '成交偏迟，赶上开局有阻力。后段才成交不能补算首轮。' :
    slowTrade && window==='deadline' ? '有机会成交，能否赶在截止前还要看所需时间。' :
    contrasting ? (lifted?'开局受制或耗力，后段出现缓和。':'开局有利条件到后段转弱。') :
    mid.some(m=>supportive.includes(m)!==lifted) ? '中途有相反线索，不能把过程当结局。' :
    '阶段方向接近，注意未动的一侧不能重复算作助力。';
  return {goal,scene,window,windowFocus:windows[window],focus:goals[goal],changes,
    ...(slowTrade?{slowTrade,openingDelay}:{}),
    deadlineRelevant:!!options.hasPeriod||['deadline','opening','continuous'].includes(window)||goal==='deadline' || /之前|前[吗能可]|本周|今天|今晚|明天|截止|小时内|首轮/.test(timingText(q)),
    principle:'先用真实条件确定所问的结果。只在答案会改变时补问一次。可用常识理解场景，不得伪造原书案例、机制或现实事实。'};
}
function validateOptions(topic,intent,options={}) {
  if (options.domain!==undefined && !domains.includes(options.domain)) throw new Error('未知专题，请用 --help 查看 --domain。');
  if (intent!==undefined && !Object.hasOwn(goals,intent)) throw new Error('未知目标，请用 --help 查看 --intent。');
  if (options.scene!==undefined && !scenes.includes(options.scene)) throw new Error('未知场景，请用 --help 查看 --scene。');
  if (options.window!==undefined && !Object.hasOwn(windows,options.window)) throw new Error('未知时段，请用 --help 查看 --window。');
  if (options.observation!==undefined && !['seen','heard','thought','mixed','none'].includes(options.observation)) {
    throw new Error('外应只标注已经确认的信息类型。');
  }
  if (topic!=='sensitive' && structural(intent) &&
      (topic!==(intent==='locate'?'lost':'general') || options.domain ||
       (options.scene && options.scene!==(intent==='locate'?'lost':'general')) ||
       (options.window && options.window!=='unspecified'))) {
    throw new Error('辨物使用 general 与 identify，寻物位置使用 lost 与 locate，不指定成事时段或其他专题。');
  }
  if (topic!=='sensitive' && ((options.scene==='seat' || intent==='seat') &&
      (topic!=='general' || (options.scene && options.scene!=='seat')))) throw new Error('现场找座请用 general 与 seat。');
}
module.exports={contextFor,isSeat,goals,scenes,windows,validateOptions};
