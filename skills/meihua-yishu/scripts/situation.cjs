'use strict';
// Scope real-world context to the observation. Never feed it back to the chart,
// or use it to vote for a reading. Free text is not copied to the result.
const settings=['indoor','heated','outdoor','transition','unknown'];
const activities=['active','ordinary','unknown'];
function validate(o) {
  for (const [key,values] of [['setting',settings],['activity',activities],
    ['eventSeason',[...'春夏秋冬']],['hemisphere',['north','south']]]) {
    if (o[key]!==undefined && !values.includes(o[key])) throw Error('请核对事件环境选项，使用 --help 查看取值。');
  }
  if (o.temperature!==undefined && (!/^-?\d{1,2}(?:\.\d+)?$/.test(String(o.temperature)) ||
      !['number','string'].includes(typeof o.temperature))) throw Error('目标环境气温请用摄氏数值，如 --temperature -3。');
}

// Use a local calendar month only when the target is unambiguous. Near-term
// references are approximate. An end alone does not locate an observation.
function seasonOf(q,time,o) {
  const named=[...new Set(Array.from(q.matchAll(/([春夏秋冬])(?:天|季|日|夜)/g),m=>m[1]))];
  if (o.eventSeason) return {value:o.eventSeason,source:'supplied'};
  if (named.length===1) return {value:named[0],source:'question'};
  const half=o.hemisphere||(/北半球/.test(q)?'north':/南半球/.test(q)?'south':null);
  if (!half || named.length>1) return null;
  const stamp=time.at||time.date||time.reference||time.start;
  if (!stamp) return null;
  if (time.start && time.end) {
    const end=time.end;
    const last=end.slice(11,16)==='00:00'
      ?new Date(Date.parse(end.slice(0,10)+'T00:00:00Z')-86400000).toISOString():end;
    if (time.start.slice(0,7)!==last.slice(0,7)) return null;
  }
  const month=Number(stamp.slice(5,7));
  return {value:(half==='north'?'冬春夏秋':'夏秋冬春')[Math.floor(month%12/3)],
    source:'calendar',month,hemisphere:half};
}

const first=/第[一1](?:个|位|名|眼|次|人)|头一[个位]|最先|首个/;
const onWay=/(?:出(?:门|发|寝室|宿舍|家门)|动身|去|前往|赶往|走去).{0,8}(?:健身|训练|锻炼|打球|运动|跑步|球馆|球场|打[\u4e00-\u9fff]{0,3}球|玩[\u4e00-\u9fff]{0,3}球)|健身.{0,5}(?:路上|途中)/;
const outside=/室外|户外|露天|外面|楼外|楼门外|街上|街道|街头|马路上|大街|人行道|出(?:了)?(?:宿舍|寝室|公寓)?楼(?:门|后|外|口)?|操场上/;
const inside=/室内|屋内|屋里|室温|空调房|房间里|馆内|馆里|店内|店里|训练区|器械区|跑步机|健身房(?:里|内)|进(?:入|了)?(?:健身房|场馆|球馆|体育馆|屋|馆|室内)|到(?:了)?健身房(?:后|再|才)/;
const transit=/楼道|走廊|楼梯|电梯|门厅|大堂|过道/;
const heat=/暖气(?:开着|很足|充足)|供暖(?:中|正常)|(?:有|开着|开了|开足|开)(?:地暖|暖气|暖风)|有供暖|恒温暖房/;
const noHeat=/没有?暖气|无暖气|没开暖气|不开暖气|暖气(?:没|未|停|坏|关)|没供暖|不供暖|无供暖/;
const boundary=/遇(?:见|到)|碰(?:到|见)|见(?:到|着)|看见|看到|迎面|第一[位个人名]|最先/;
const clause=/[,，。；;!！?？\n]+/;
const transition=/再|随后|然后|接着|之后|到了|到达|等到|转到|只(?:算|看|指|问)/g;
const origin=/(?:我|我们)(?:现在|此刻|目前)?(?:人)?在|出发地|原先在|这边|这里/;
const move=/(?:明天|明早|明晚|后天|下周|下个?月|抵达|到达|转场|前往|去往|目的地|从.{1,12}到)/;
function forEvent(q,time) {
  // A current condition and a future target can be in different places even
  // when the speaker supplies no names. Drop only clearly detached background.
  const segments=q.split(clause);
  const town=/^(?:(?:只|想)?问(?:的是)?)?[\p{Script=Han}]{1,5}(?:城|市|区|镇|县)(?:街|室|路|下|明|今|有|遇|气温)/u;
  const from=segments.findIndex((s,i)=>i>0 && (move.test(s)||town.test(s)));
  if (from>0) {
    const background=segments.slice(0,from);
    const separate=background.some(s=>origin.test(s)||/(?:现在|今天|此刻|目前|出发前|昨天|刚才)/.test(s));
    const differentDay=future.test(segments[from]) && background.some(s=>temperature(s).length && !/预报|预计/.test(s));
    if (separate || differentDay) return segments.slice(from).join(',');
  }
  if (time.kind==='explicit' && segments.length>1) {
    return segments.filter(s=>!/(?:现在|今天|此刻|目前|出发前|昨天|刚才)/.test(s)||boundary.test(s)).join(',');
  }
  return q;
}

function settingOf(s) {
  if (/不(?:是在|在|算|是)(?:室外|户外|露天|室内|楼道|健身房)/.test(s)) return null;
  if (outside.test(s)) return 'outdoor';
  if (transit.test(s)) return 'transition';
  if (inside.test(s)||noHeat.test(s)||/空调(?:开|设|调|温度|\d)/.test(s)||/在健身房|在体育馆内/.test(s)) return 'indoor';
  if (heat.test(s)) return 'indoor';
  return null;
}
function targetActivity(q) {
  // A destination or the questioner's own action does not identify a stranger.
  const action='(?:跑步|跑着|慢跑|运动|训练|锻炼|健身(?!房)|[打踢].{0,3}球|举铁|骑车|跳绳|跳操|游泳|爬坡|滑雪|攀岩)';
  const s=q.replace(new RegExp('(?:我|我们)(?:自己)?(?:去|正|正在|在|要|准备去|打算去)?'+action,'g'),'');
  if (/没在运动|不在运动|并未运动|没有运动|正在休息|坐着休息|普通行人|散步的[人路]/.test(s)) return 'ordinary';
  if (/跑者|慢跑者|训练者|锻炼者/.test(s)) return 'active';
  if (new RegExp(action+'(?:中|着)?的(?:第[一1][个位名])?(?:行人|路人|陌生人|那个人|人|男|女|学员|会员|那位)|(?:对方|那个人|此人|他|她|这人|路人|第[一1][个位]人)(?:正|在|正在)'+action).test(s)) return 'active';
  return 'unknown';
}

function targetSpace(q,place,setting) {
  const starting=first.test(q) && (/出门|出寝室|出宿舍|出家门|离开|出发/.test(q) || onWay.test(q));
  // Keep destination, route and observation separate. A destination is not
  // necessarily the place the first person is seen.
  const parts=q.split(clause).filter(s=>s && !/不算|不包括|排除/.test(s));
  const labels=parts.flatMap(s=>s.split(transition)).filter(Boolean);
  const limit=parts.findLast(s=>/只(?:算|指|看|问|从)|才(?:算|开始)|开始算|就算/.test(s) &&
    (settingOf(s)||/出门|出寝室|出宿舍|出家门|路上|途中/.test(s)));
  const along=/路上|途中|沿途|没到.{0,7}之前/.test(limit||parts.join(','));
  const observed=labels.findLast(s=>boundary.test(s)&&settingOf(s));
  const known=labels.filter(x=>settingOf(x) && !/出发前|刚才|昨天/.test(x) &&
    !(origin.test(x) && (starting || move.test(q)) && !boundary.test(x)));
  const entry=known.findLast(x=>/进(?:入|了)?|出(?:了)?(?:宿舍|寝室|公寓|健身房|大)?楼|楼外|到.{1,6}后|见面|等朋友|等人|训练区/.test(x));
  let scene=settingOf(place||'') || (place==='健身房'?'indoor':null);
  if (!scene && limit) scene=settingOf(limit);
  if (!scene && !limit) scene=settingOf(observed||entry||'');
  if (!scene && (!limit || along)) {
    const last=known.at(-1);
    const background=starting && !along && last && !transit.test(last) &&
      !/街上|路上|楼外|出楼|操场/.test(last) && (temperature(last).length||heat.test(last));
    if (last && !background) scene=settingOf(last);
  }
  if (setting!==undefined) scene=setting==='heated'?'indoor':setting;
  return {scene:scene||'unknown',starting,first:first.test(q),along};
}

// Bind observations to their clause. "Outdoor 3°C" cannot be the temperature
// in the training room. An unlabelled conflicting value is left unresolved.
const splitAt=/(?=(?:但|而|不过|随后|再到|到了|等到|进了|进入)(?:屋|室|场馆|馆内|室内|室外|健身房|训练区))/;
const future=/明[早天日晚]|后天|下(?:个?月|周|星期)|明年|天后|小时后/;
const uncertain=/说不准|不确定|不知道|不清楚|可能|不一定|多少度|(?:是否|有无|有没有|有没|会不会).{0,4}(?:暖气|供暖|温度|冷|热|\d度)/;
const tempPattern=/(?<![\d.])(?:零下\s*|[-−])?(\d{1,2}(?:\.\d+)?)\s*(?:°\s*[Cc]|摄氏度|度(?!角|数|电|酒|近视)|度[ＣC])/g;
function temperature(s) {
  s=s.replace(/([一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九零])(?=度|摄氏度)/g,word=>{
    const digit=x=>'零一二三四五六七八九'.indexOf(x.replace('两','二'));
    if (!word.includes('十')) return String(digit(word));
    const [t,u]=word.split('十');
    return String(10*(t?digit(t):1)+(u?digit(u):0));
  });
  if (/华氏|角度|酒精|近视|水温|体温|杯中|热水|烤箱|烤炉|旋转/.test(s)) return [];
  if (!/气温|室温|温度|体感|摄氏|°[Cc]|零下|室外|室内|户外|露天|外面|屋内|街上|天气|冷|热|暖/.test(s)
      && !/^(?:约|只有|大概)?-?\d{1,2}(?:\.\d+)?度/.test(s)) return [];
  if (/\d\s*(?:-|~|至|到|或)\s*-?\d|(?:不到|高于|低于|超过|不足)\s*-?\d/.test(s)) return [];
  return Array.from(s.matchAll(tempPattern),m=>Number(m[1])*(/^(?:零下|-|−)/.test(m[0])?-1:1));
}
function environment(q,space,time,opts,weather) {
  const {scene}=space;
  const chunks=q.split(clause).flatMap(x=>x.split(splitAt));
  const measured=[],ambient=[],thermal=new Set();
  const hasMove=/(?:出门|出发|进屋|出楼|到达|前往|转场|去往|到.{1,8}以后|进(?:了)?健身房)/.test(q);
  let heated=false,unheated=false,forecast=false;
  for (const part of chunks) {
    if (uncertain.test(part) || /(?:不是|并非|不算|排除|不包括|昨天|之前是|刚才|不再)/.test(part)) continue;
    if ((future.test(q)||time.kind==='explicit') && /现在|此刻|目前|今天/.test(part) && !future.test(part)) continue;
    if (hasMove && origin.test(part) && !boundary.test(part) && !/等朋友|等人|候车/.test(part)) continue;
    const where=settingOf(part);
    if (where && (scene==='unknown' || where!==scene)) continue;
    if (weather && (inside.test(part)||heat.test(part)||/室温/.test(part))) continue;
    if (noHeat.test(part)) unheated=true;
    else if (heat.test(part)) heated=true;
    if (!/不冷|不热|不算冷|不算热|不暖|不凉|不寒/.test(part)) {
      if (/寒冷|严寒|很冷|极冷|挺冷|特别冷|天冷|冷得|冻人/.test(part)) thermal.add('cold');
      if (/炎热|酷热|很热|闷热|高温|天热|热得/.test(part)) thermal.add('hot');
      if (/暖和|温暖|很暖|温和|暖冬/.test(part)) thermal.add('mild');
    }
    const values=temperature(part);
    if (values.length) {
      if (/预报|预计|预测|预期/.test(part)) forecast=true;
      if (where) measured.push(...values);
      else if (scene!=='transition' && !(scene==='indoor' && /气温|天气/.test(part))) ambient.push(...values);
    }
  }
  const readings=[...new Set(measured.length?measured:ambient)];
  const supplied=opts.temperature!==undefined;
  const c=supplied?Number(opts.temperature):readings.length===1?readings[0]:null;
  const roomHeat=opts.setting==='heated'||(scene==='indoor' && heated && !unheated);
  const feel=c!==null?null:thermal.size===1?[...thermal][0]:null;
  return {setting:roomHeat?'heated':scene,temperatureC:c,feel,
    temperatureSource:supplied?'supplied':readings.length>1?'conflict':c===null?null:forecast?'forecast':'question'};
}

function attireStyle(env,activity,season,layer) {
  const {setting,temperatureC:c}=env;
  const active=activity==='active';
  // Coarse everyday comparisons, not a dress code or a conversion from a trigram.
  const cold=c===null?env.feel==='cold':c<=10;
  const warm=c===null?env.feel==='hot':c>=24;
  const pick=(prefer,reason)=>({prefer,layer,reason});
  if (layer==='inner') return pick('unknown','所问是内搭。外面的冷暖主要影响外层，别拿外套替代内搭核验。');
  if (env.temperatureSource==='conflict') return pick('unknown','同一范围出现不同温度，先核对哪一个属于相遇的那一刻。');
  if (cold) return active
    ? pick('active-layers','低温中正在运动，先考虑便于活动的保暖层。运动强度可能改变厚薄。')
    : pick('outerwear','低温下先取长袖保暖外层。单穿短袖靠后，不能排除特殊情形。');
  if (warm) return active
    ? pick('sportswear','环境偏暖且对方在运动，先考虑轻便、透气的运动上衣。')
    : pick('light','环境偏暖，先考虑轻薄上衣。即使在冬季，也要看当地实况。');
  if (setting==='heated' || (setting==='indoor' && c!==null && c>=18)) return active
    ? pick('sportswear','在暖和的室内运动，轻薄运动上衣更贴切，短袖也说得通。')
    : pick('indoor','室内较暖，先考虑普通室内穿着。刚进门的人也可能还穿着外套。');
  if (env.feel==='mild') return active
    ? pick('sportswear','当地暖和，活动中的人先看轻便的运动衣物。')
    : pick('layers','当地暖和，先考虑较轻的衣物，不能单凭季节定厚度。');
  if (setting==='transition') return pick('layers','这里是进出交接处，进门和出门的人穿戴可能不同。先看当时露出的那一层。');
  if (active && setting==='indoor') return pick('sportswear','训练中的人先看便于活动的衣物，室温未知时不定袖长。');
  if (active) return pick('active-layers','对方正在运动，先取便于活动的衣物，再按环境判断保暖层。');
  if (c!==null) return pick('layers','温度居中，长短袖都可能。还要看活动和风雨，别硬定厚度。');
  if (setting==='outdoor' && season?.value==='冬') return pick('winter-outer','冬季户外优先考虑有外层的穿着。季节只作弱提示，当地可能温暖。');
  if (setting==='outdoor' && season?.value==='夏') return pick('summer-light','夏季户外优先考虑轻薄上衣。季节只作弱提示，不能据此指定袖长。');
  return pick('unknown',setting==='indoor'?'知道在室内，仍不能假定开了暖气或正在运动。':'相遇处冷暖未定，先按可见外层取象，不凭季节或目的地定袖长。');
}


const names={outdoor:'室外',indoor:'室内',heated:'有暖气的室内',transition:'楼道等过渡区域',unknown:'相遇处未指定'};
function appearanceContext(q,v,event,opts) {
  const ask=v.aspects.find(x=>x.kind==='attire');
  const space=targetSpace(q,event.place?.label,opts.setting);
  const activity=opts.activity??targetActivity(q);
  const env=environment(q,space,event.time,opts,false);
  const localSeason=seasonOf(q,event.time,opts);
  const desc=/穿(?:着|的)?(?:什么样|什么款|哪类|哪种|啥样|怎样|怎么样)|款式|厚|薄|长袖|短袖|穿搭/.test(q);
  const style=!!ask && (desc||!ask.color) && !/只(?:看|问|猜|要).{0,6}(?:颜色|衣色|主色)/.test(q);
  const layer=/里面穿|内搭|里面的衣|贴身|内层/.test(q)?'inner':'visible';
  const observerExercise=onWay.test(q) || /我(?:正在|在|准备|打算|要)(?:去)?(?:运动|健身|训练|跑步)/.test(q);
  const dim=/昏暗|灯很暗|黑灯|光线(?:差|暗|不足)|看不清|逆光|没开灯|没有路灯|彩灯|有色灯光/.test(q);
  const scope=space.scene!=='unknown'?space.scene:space.along?'route':space.starting?'departure':'unspecified';
  const notes=[];
  if (space.first) {
    if (scope==='departure') notes.push('从迈出门起算，楼道、电梯也可能先遇人，不能径直取目的地。');
    else if (scope==='route') notes.push('按指定路段的首次相遇核对。到场后才碰到的人另算。');
    else if (scope!=='unspecified') notes.push('只取'+names[env.setting]+'范围内首位符合条件的人。');
    else notes.push('同一个人、同一眼核对，不能把相反的象分给下一个人。');
  }
  if (observerExercise && activity==='unknown' && style) notes.push('运动是问者的安排，对方是否在运动仍未知。');
  const item={scope,first:space.first,observerExercise,activity,notes};
  if (!ask) return item;
  if (dim) notes.push('照明会影响第一眼辨色，区分看起来的主色与衣物本色。');
  if (style) {
    const attire=attireStyle(env,activity,localSeason,layer);
    Object.assign(item,{environment:env,localSeason,attire});
    const facts=[env.setting!=='unknown'?names[env.setting]:null,
      env.temperatureC!==null?(env.temperatureSource==='forecast'?'预报':'')+env.temperatureC+'℃':null,
      localSeason?.source==='calendar'?localSeason.month+'月，按半球粗估为'+localSeason.value+'季':localSeason?.value?localSeason.value+'季':null];
    const prefix=facts.filter(Boolean).join('、');
    notes.push((prefix?prefix+'。':'')+attire.reason);
  }
  if (ask.color) notes.push('衣色查衣物栏，内搭和外层分开验。');
  return item;
}

function situation(raw,event,v,opts={}) {
  validate(opts);
  if (!event || !v) return null;
  const full=raw.normalize('NFKC').replace(/\s+/g,'');
  const q=forEvent(full,event.time);
  const appearance=v.aspects?.some(x=>x.kind==='attire'||x.kind==='person');
  const conditional=event.condition==='hypothesis'||/如果|假如|假设|万一|要是|倘若|假定/.test(full);
  let item;
  if (appearance) {
    item=appearanceContext(q,v,event,opts);
  } else if (v.mode==='weather' && /雪|结冰/.test(q)) {
    const env=environment(q,{scene:'outdoor'},event.time,opts,true);
    const c=env.temperatureC;
    item={environment:env,localSeason:seasonOf(q,event.time,opts),notes:[c===null?
      '先辨是否有降水。事发地寒暖不明，季节不能单独定雨雪。':
      '目标地'+(env.temperatureSource==='forecast'?'预报':'')+c+'℃。先辨是否有降水。若有，'+
      (c<0?'低温下可先考虑雪或冻雨。':c>5?'较暖时先考虑雨。':'接近冰点，雨雪形态仍难分。')+'地面温度只供参考。']};
  } else {
    const notes=[];
    if (event.path==='compare'||event.path==='next') notes.push('换车后是另一段行程，不能用下一班的座位补算上一班。');
    if (event.payout && /已.{0,4}(?:获评|评上|入选|公示)/.test(q)) notes.push('获评是前提，只核钱何时入账。若有明确的打款日，以通知为准。');
    if (event.parcel==='delivery' && /已.{0,3}(?:发货|寄出|揽收)/.test(q)) notes.push('从已确认的物流环节往后看。揽收、运输和签收分别核对。');
    if (v.mode==='locate' && /换了|换过|搬过|转移|挪过|换乘|后来|离开/.test(q)) notes.push('最后确实见过物品的位置优先，再沿之后的真实移动路径找，不把现在的位置当成遗失处。');
    if (!notes.length) return null;
    item={notes};
  }
  if (conditional) item.notes.unshift('以下按所给条件推演，尚未证实的情形仍按假设处理。');
  return {conditional,...item};
}

function clarify(s,q,opts) {
  if (!s?.attire || opts.rounds || opts.direct || !s.first || !s.observerExercise ||
      s.scope!=='departure' || s.activity!=='unknown' || s.attire.prefer!=='unknown' ||
      /射覆|盲猜|直断|不用问|别问|不补问|只要结论|从.{0,7}(?:门|楼道).{0,6}(?:算|开始|起)|出.{0,4}门(?:就算|起算)|(?:电梯|楼道|路上|途中)也算/.test(q)) return null;
  return '从迈出门就开始算，还是只算到场后遇到的第一位？';
}
module.exports={situation,clarify};
