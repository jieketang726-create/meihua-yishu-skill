'use strict';
// Current vehicle, a later departure on the SAME line, and a transfer
// are independent axes. Keep only labels. Never store routes or the question.
const paths={
  first:'只核首班。改乘后坐到不能算首班坐到。',
  onboard:'只看原车。提前离开后，没走完的部分无法验证。',
  next:'只看下一班，保留等车和换车的条件。',
  journey:'按原问核对实际搭乘的各段，另核何时坐到。',
  compare:'比较留在原车和改等下一班的条件。不能直接指定本卦为这班、变卦为下一班。'
};
const noWait=/(?:不(?:太)?(?:打算|愿意?|想|准备|考虑|方便|可能|肯|能|会|可|要|允许|再)?|没(?:有)?(?:空|时间|法|办法)|来不及|不能再|赶时间没法)(?:再|特意|额外|多|去|改|继续){0,3}(?:等|坐|换|乘|搭|留到)(?:待|到|乘)?(?:下|另|多等)?[一1]?[班趟]|(?:不算|不包括|不含|不考虑)(?:下|另)[一1][班趟]|(?:下|另)[一1][班趟](?:车)?(?:不算|不考虑|除外|不等)|(?:不想|不愿意?|不能|没时间|不打算)(?:再)?多等(?:了|车|$|[,，。;；])/;
const canWait=/(?:愿意?|可以|能|有时间|有空|有余裕|允许|不介意|不排斥|不赶时间)(?:再|特意|多|去|改|继续){0,3}(?:等|坐|换)(?:待|到|乘)?(?:下|另)?[一1][班趟]|(?:多等|再等|换|等)(?:下|另)?[一1][班趟](?:车)?也(?:算|行|好|可以|愿意)|不管哪班|哪班都行/;
const later=/(?:下|另)[一1][班趟]|[换等]一[班趟]/;
const first=/第[一1][班趟]|首班/;
const compare=/(?:第[一1][班趟]|首班|这班|原车|这趟).{0,10}(?:和|或|比|与).{0,6}下一[班趟]|哪(?:一)?[班趟](?!都)|二选一|还是.{0,9}(?:等|留|换|坐|这班|下一班)|留在.{0,6}还是/;
const transfer=/换乘|中转|转(?:乘|车|线|一次|[一二三四五六七八九十\d]+号线)|[两二23三]段|两条线|第[二2]段|后半程/;
const seatWords=/有座|没座|抢到座|座位|空座|位子|坐下|坐到|有位|位坐|有地方坐|坐上座/;
function isSeat(input='') {
  const q=input.replace(/(?:体育馆|图书馆|剧院|教室|自习室|餐厅)(?:地铁|公交)?站/g,'站');
  if (/(?:没|有没|没有|有)座(?:位)?(?:也)?(?:无所谓|都行|没关系|不重要)|有无座(?:位)?不重要/.test(q)) return false;
  if (/(?:已(?:经)?|刚刚?)(?:买|抢|订)(?:好|了|到)?(?:车)?票|买(?:好|了)?(?:车)?票(?:之)?后|(?:车)?票(?:已(?:经)?)?买好了/.test(q) &&
      /(?:上车|车上|[班趟]车|还能|能|会|有没).{0,6}(?:有座|座位|坐到|坐下)/.test(q) && !/选座|订座|座位票|再买/.test(q)) return true;
  if (/买.{0,6}(?:票|座)|抢票|选座|订座|购票|预订|预约|订票|票务|列车票|车票|座位票|硬座票|二等座|剧院|演出|体育馆|餐厅|图书馆|教室|自习室/.test(q)) return false;
  if (/(?:这|下一|第一|另[一1])[班趟].{0,14}(?:座|坐下|坐到)/.test(q)) return true;
  const ride=/(?:地铁|轻轨|公交|巴士|车上|上车|原车|通勤|动车|火车|公车|列车|大巴|车厢|换乘|[一二三四五六七八九十\d]+号线)/;
  return (ride.test(q) && (seatWords.test(q)|| /车上.{0,8}位置|上车.{0,8}位置|抢个座|能坐上吗|坐一段|(?:地铁|公交|车上|车厢)(?:的)?座|有座儿|有人让座/.test(q))) ||
    /有没有座|抢到座|能有座|全程有座/.test(q);
}
// "我不想等下一班" excludes that option. "愿意等" permits it, and
// does not imply it was decided. Explicit comparison and --path take priority.
function waitText(q) {
  return q.replace(/(?:不是|并非)不(?=愿意?等|想等|愿意?多等)/g,'');
}
function routeOfRide(q,requested) {
  q=waitText(q);
  if (requested) return requested;
  if (compare.test(q) && !/(?:不想|不愿意?|不考虑|不再)等下一[班趟].{0,6}还是(?:留|坐这)/.test(q)) return 'compare';
  if (noWait.test(q)) return first.test(q)?'first':'onboard';
  if (/(?:如果|假如|要是|若).{0,10}(?:第一|这)[班趟].{0,12}(?:下一|另一)[班趟]/.test(q)) return 'next';
  if (/(?:只算|只看|只问|就问)(?:第[一1]班|首班|第一趟)|换.{0,4}不算/.test(q)) return 'first';
  if (/(?:只算|只看|只问|就问|决定|打算|改等)(?:坐|等|搭|乘)?(?:下一|另一)[班趟]/.test(q)) return 'next';
  if (canWait.test(q) || /换.{0,4}(?:也算|都算|也行)|(?:整个|整趟|这趟)(?:回程|行程|路程)/.test(q)) return 'journey';
  if (first.test(q)) return 'first';
  if (later.test(q)) return 'next';
  if (/原车|同一[班趟]|不换车|这[班趟]车|这班地铁/.test(q)) return 'onboard';
  return null;
}
function coverage(q,window) {
  const asked=q.split(/只(?:问|算|看|关心|想知道)|问的是/).at(-1);
  if (/第[一1]段.+第[二2]段/.test(asked) && !/(?:两|每)段.{0,5}(?:都|均|全)|其中一段|至少一段/.test(asked)) return 'each';
  if (/第[二2]段|后半程|换乘后(?:那段|这一段|这段|能否|能不能|能|有没有|有座)/.test(asked) &&
      !/两段都|每段|两段分别|第[一1]段.{0,8}(?:和|与)/.test(asked)) return 'second';
  if (/前半程|第[一1]段|换乘前/.test(asked) && !/第[二2]段|两段|每段|另一段|后半程/.test(asked)) return 'first';
  if (!transfer.test(q)) return 'single';
  if (/(?:至少|有|任意?|其中)(?:能有)?[一1]段|[一1]段.{0,12}(?:也算|就算|即可|就行|也行|就好)|不要求.{0,4}两段都/.test(asked)) return 'any';
  if (/(?:两|[二三23]|每一?|各|所有|每个路)段.{0,6}(?:都|均|全)|段段|每(?:次|一段)(?:上车|都)|每段|两条线都/.test(asked)||window==='continuous') return 'all';
  if (/分别|各自|第[一1]段.+第[二2]段/.test(asked)) return 'each';
  return 'unspecified';
}
function rideTarget(ride,window,original) {
  if (ride.windows) return ['第一段','第二段'].map((name,i)=>name+' · '+ride.windows[i]).join('，');
  const prefix={all:'每一段',any:'至少一段',first:'第一段',second:'第二段',each:'逐段核对'}[ride.coverage];
  const scope=prefix||({first:'首班',next:'下一班',onboard:'原车',compare:'比较原车和下一班',journey:ride.wait==='allowed'?'可多等一班':''}[ride.path]);
  if (!scope) return original;
  const moment={opening:'上车即有座',during:'途中能坐到',continuous:'从上车到下车都有座',final:'下车前能坐到'}[window]||'实际坐到';
  return scope+' · '+moment;
}
const levels={front:'排在前面',back:'排在后面',middle:'排在中间',crowded:'客流拥挤',few:'有少量空座',empty:'没有空座',
  firstCar:'在首节车厢候车',less:'首节平时人少',skip:'没有追赶将关门的车',later:'等下一班',time:'赶时间'};
const legName={first:'第一段',second:'第二段',unspecified:'',single:''};
const basisLabels={reported:'本人描述',plan:'打算',habit:'平时经验',conditional:'假设'};
function observe(q,multi) {
  // Whitelisted cues only. Never treat a question, a rejected premise or
  // a friend's position as the user's. A clause can carry several facts.
  const out=[];
  let leg=multi?'unspecified':'single',firstCar=false;
  let line;
  const add=(key,basis)=> {
    if (!out.some(x=>x.leg===leg && x.key===key && x.basis===basis)) out.push({leg,key,basis,
      text:[legName[leg],basisLabels[basis],levels[key]].filter(Boolean).join(' · ')});
  };
  for (const raw of q.split(/[,，。;；?？!！]|但是|不过|然后|而我(?=排)/)) {
    const c=raw.trim();
    const previous=leg;
    const service=c.match(/([一二三四五六七八九十\d]+)号线/);
    if (multi) {
      if (/第[二2]段|后半程|换乘(?:后|到)|转乘后|转到|转[一二三四五六七八九十\d]+号线/.test(c) || (line && service && service[1]!==line)) leg='second';
      else if (/第[一1]段|前半程|换乘前|先坐/.test(c) || service && !line && leg!=='second') leg='first';
    }
    if (leg!==previous) firstCar=false;
    if (service && !line) line=service[1];
    if (!c || /是否|能否排|会不会|是不是|不确定|不知道|猜我|也许|可能|假如能否/.test(c)) continue;
    const hypothetical=/如果|要是|假如|假设|万一|倘若|若|假定/.test(c);
    const basis=hypothetical?'conditional':/通常|平时|往常|一般|每次|总是|习惯|以往/.test(c)?'habit':
      /准备|打算|计划|想去|会去|决定|去.{0,10}等下/.test(c)?'plan':'reported';
    const me=!/(?:朋友|同事|他|她|别人|有人|同学).{0,4}(?:排|站|等|赶时间)/.test(c);
    if (me && !/还是|有区别|(?:没|未|别|不|没有|不是|能|会|想知道)(?:能|会|有)?(?:排|站|在)|(?:队[首尾]|前面|后面)[吗呢]/.test(c)) {
      if (/(?:排|站|位)(?:队)?(?:在|到|得|的)?(?:比较|靠|最|很|挺)?(?:队首|队头|前[面排列边头]?|第[一1]个)|我在队首|我在队伍?最?前/.test(c)) add('front',basis);
      else if (/(?:排|站|位)(?:队)?(?:在|到|得|的)?(?:比较|靠|最|很|挺)?(?:队尾|队末|后[面排边头]?|最后)|我在队尾|我在队伍?最?后/.test(c)) add('back',basis);
      else if (/排(?:队)?(?:在)?(?:队伍)?中间/.test(c)) add('middle',basis);
    }
    if (me && /(?:没(?:有)?|不)(?:跑步|跑|冲)?(?:追车|赶那班|跑过去|冲过去)/.test(c)) add('skip',basis);
    if (me && /赶时间|时间很紧/.test(c) && !/不赶时间/.test(c)) add('time',basis);
    if (me && !noWait.test(c) && !canWait.test(c) && /(?:决定|打算|改|已经|选择|正在)(?:去)?等(?:下|另)一[班趟]/.test(c)) add('later',basis);
    if (/(?:第一|第1|首)(?:节|个)?车厢|车头/.test(c)) {
      firstCar=true;
      if (me && /去|往|走|等|排队|我在|候车/.test(c) && !/不去|不在|没去|没有去|不往|不想去/.test(c)) add('firstCar',basis);
    }
    if (firstCar && /人(?:会)?(?:比较|更|通常|相对)?少|客流较小/.test(c) && !/不少|没少|并不少/.test(c)) add('less',basis==='reported'?'habit':basis);
    if (!/(?:座|人多|挤)(?:位)?[吗呢]|有没有|还有没有|会有|(?:能|想问|到底)有几个/.test(c)) {
      if (/(?:还|只)?(?:有|剩)(?:下)?(?:少数几?|几|不多的|少量|[一二三两123])个?(?:空)?座|少数空座/.test(c) && !/没(?:有)?几个|不知|还会|能有/.test(c)) add('few',basis);
      else if (/(?:已经|目前|现在|车里|车上|一上车)(?:完全|都|一个)?没(?:有)?(?:空)?座|座位已满/.test(c)) add('empty',basis);
      if (/人(?:很|太|挺|特别)?多|拥挤|人挤人|挤满|客流大/.test(c) && !/不多|不拥挤|不太多|不算多/.test(c)) add('crowded',basis);
    }
  }
  return out;
}
function journey(q,path,window) {
  const legs=coverage(q,window);
  const action=waitText(q);
  const wait=path==='compare'?'compare':noWait.test(action)?'excluded':path==='next'?'next':canWait.test(action)?'allowed':'unspecified';
  const observations=observe(q,legs!=='single');
  const notes=[];
  if (legs!=='single') notes.push({
    all:'逐段核对。只坐到其中一段，达不到每段都有座的要求。',
    any:'任一段达到条件即可，仍要指出是哪一段。不能据此说两段都有座。',
    each:'分别说明每一段，保留未知项，不把一段的情况移给另一段。',
    first:'只核换乘前的第一段，后段不能补算。',
    second:'只核换乘后的第二段，前段坐到不能替代。',
    unspecified:'换乘前后分别说明。留意用户核对的是任一段还是每一段。'
  }[legs]);
  if (wait==='excluded') notes.push('用户排除了多等一班。只用当班可行的机会，不把必要换乘当成主动等车。');
  if (wait==='allowed') notes.push('愿意多等一班，只增加可选机会。分别看当班和重新排队的条件，不能说已经换车。');
  if (wait==='next') notes.push('按下一班重新核对队列和空座，不能沿用上一班的排位。');
  if (wait==='compare') notes.push('同样以实际坐到为准，另看等车时间与重新排队的代价。');
  if (legs!=='single') notes.push('换乘后重新看排位和空座。两互不对应两条线，改等下一班也不等于换乘。');
  const result={path,coverage:legs,wait,observations,notes};
  if (legs==='each' && /第[一1]段.*第[二2]段/.test(q)) {
    const parts=q.split(/第[一二12]段/).slice(1,3);
    const moments=parts.map(x=>/全程|一直有座/.test(x)?'全程有座':
      /中途|途中|坐一段|站一会/.test(x)?'途中能坐到':/上车|刚上/.test(x)?'上车即有座':null);
    if (moments.every(Boolean)&&moments[0]!==moments[1]) result.windows=moments;
  }
  return result;
}
module.exports={paths,isSeat,routeOfRide,journey,rideTarget};
