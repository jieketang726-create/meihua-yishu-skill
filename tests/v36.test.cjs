'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {cli}=require('../skills/meihua-yishu/scripts/meihua.cjs');
const {evidence}=require('../skills/meihua-yishu/scripts/knowledge.cjs');
const {existing}=require('../skills/meihua-yishu/scripts/existing.cjs');
const {structure}=require('../skills/meihua-yishu/scripts/engine.cjs');
const {eventTime}=require('../skills/meihua-yishu/scripts/event-time.cjs');
const at='2026-12-23T17:00';
const chart=existing({base:'离为火',moving:'九四',at});
const read=(q,opts={},c=chart)=>evidence(c,q,undefined,undefined,opts);
const ctx=r=>r.study.interpretation.situation;
const scene=(...args)=>ctx(read(...args));
const json=(...args)=>JSON.parse(cli([...args,'--json']));
const original='等一下出门健身遇到的第一个人是男人还是女人穿什么样子的衣服';
const ask='第一位路人是男是女，穿什么样的衣服？';
const outside='冬天，出楼后的露天街道只有3℃，'+ask;
const training='冬天，室外只有3℃，在有暖气的健身房训练区，遇到的第一个正在运动的人是男人还是女人穿什么样子的衣服';

test('384 盘对照不同场所，变化只落到穿着，人物、衣色与卦爻不动',()=>{
  for (let a=1;a<=8;a++) for(let b=1;b<=8;b++) for(let line=1;line<=6;line++){
    const c=structure(a,b,line),initial=structuredClone(c);
    const r=read(outside,{},c),s=read(training,{},c);
    assert.deepEqual(r.study.images,s.study.images);
    assert.deepEqual(r.imagery,s.imagery);
    const {situation:x,...left}=r.study.interpretation;
    const {situation:y,...right}=s.study.interpretation;
    assert.deepEqual(left,right);
    assert.equal(x.attire.prefer,'outerwear');
    assert.equal(y.attire.prefer,'sportswear');
    assert.deepEqual([x.environment.temperatureC,y.environment.temperatureC],[3,null]);
    assert.deepEqual([x.activity,y.activity],['unknown','active']);
    assert.equal(r.ruling,null);
    assert.equal(s.ruling,null);
    assert.deepEqual(c,initial);
  }
});

test('出门与到场区别，最多补问一次范围。直断、盲猜和已给范围不打听答案',()=>{
  const r=read(original);
  assert.equal(ctx(r).scope,'departure');
  assert.equal(ctx(r).observerExercise,true);
  assert.equal(ctx(r).activity,'unknown');
  assert.equal(ctx(r).attire.prefer,'unknown');
  assert.equal(r.analysis.questionsLeft,1);
  assert.ok(r.analysis.clarifier);
  assert.doesNotMatch(r.analysis.clarifier,/他|她|男|女|衣|色|穿|厚|薄|短袖/);
  for(const [q,o] of [[original,{direct:true}],[original,{rounds:1}],[original,{rounds:2}],
      ['盲猜，'+original],['射覆，'+original],[original+'，从寝室门开始算'],[outside],[training],
      ['去健身房的路上碰到的第一个人穿什么衣服？'],
      ['出门健身，第一位路人性别、上衣什么颜色？'],
      ['我在去健身房的路上，猜猜手里这件衣服是什么颜色']]){
    const x=read(q,o);
    assert.equal(x.analysis.clarifier,null,q);
    assert.equal(x.analysis.questionsLeft,0,q);
  }
  assert.equal(scene('去健身房的路上碰到的第一个人穿什么衣服？').scope,'route');
  assert.equal(scene(original+'，路上不算，只算进入健身房后见到的第一位').scope,'indoor');
  assert.equal(scene('我准备去跑步，在楼道遇到的第一位穿什么？').scope,'transition');
});

test('温度以相遇时所处环境为准，不拿起点、其他日期和室外条件替代',()=>{
  for(const [q,c,setting] of [
    ['室外3℃，我在有暖气的室内等朋友，第一次看到他穿什么？',null,'heated'],
    ['我在室内，空调22℃，外面零下三度。室外路人穿什么？',-3,'outdoor'],
    ['健身房里23℃，室外-10℃，出健身房到街上看到的第一个人穿什么？',-10,'outdoor'],
    ['我现在在甲城，气温30℃，明天出发去乙城，抵达后在街上遇到的第一个人穿什么？',null,'outdoor'],
    ['三天后我去外地，今天室外3°C，街上见到的人穿什么？',null,'outdoor'],
    ['室内开了暖气，室外零下5度，猜在楼道碰到的第一个人穿啥？',null,'transition'],
    ['冬季，健身房没有暖气，室温4℃，见到的第一个人穿什么？',4,'indoor'],
    ['室外气温是零下2.5摄氏度，'+ask,-2.5,'outdoor'],
    ['室外3℃，只问健身房里正在运动的第一个人穿什么衣服？',null,'indoor']
  ]){
    const s=scene(q);
    assert.deepEqual([s.environment.temperatureC,s.environment.setting],[c,setting],q);
  }
});

test('季节只能给弱提示，已知热度、活动和内外层各管一项',()=>{
  assert.equal(scene('冬天在户外，'+ask).attire.prefer,'winter-outer');
  assert.equal(scene('冬天，户外31度，'+ask).attire.prefer,'light');
  assert.equal(scene('夏天，户外6℃，'+ask).attire.prefer,'outerwear');
  assert.equal(scene('室外3度，第一位正在慢跑的人穿什么？').attire.prefer,'active-layers');
  assert.equal(scene('我去跑步，室外3度，在街上遇到的人穿什么？').activity,'unknown');
  assert.equal(scene('健身房里开着暖气，看到的第一位前台穿什么？').activity,'unknown');
  assert.equal(scene('室外零下6℃，路人里面穿什么？').attire.prefer,'unknown');
  const color=scene('室外零下6℃，我只问那个人外套主色是什么颜色？');
  assert.equal(color.environment,undefined);
  assert.equal(color.attire,undefined);
  const person=scene('室外零下6℃，第一位路人是男是女？');
  assert.equal(person.attire,undefined);
  assert.equal(person.environment,undefined);
  assert.equal(scene('室外气温3度，'+ask,{temperature:31}).attire.prefer,'light');
});

test('近时刻与时长分开，跨时区或跨日不自动重排，不拿当前时刻补旧盘',()=>{
  const raw=['existing','离为火','九四'];
  const noTime=json(...raw,'--question',original);
  assert.equal(noTime.chart.clock,null);
  assert.equal(noTime.reading.event.time.reference,null);
  for(const input of [raw,['numbers','9','5','1'],['character','梅']]){
    const cast=json(...input,'--at',at);
    const askAt=['--asked-at','2026-12-24T12:45+08:00','--event-offset','-05:00'];
    const soon=json(...input,'--at',at,...askAt,'--question',original);
    const later=json(...input,'--at',at,...askAt,'--question','半小时后，'+ask);
    assert.deepEqual(cast.chart,soon.chart);
    assert.deepEqual(cast.chart,later.chart);
    assert.deepEqual(cast.visual,soon.visual);
    const t=soon.reading.event.time;
    assert.deepEqual([t.kind,t.reference,t.start,t.end],['soon','2026-12-23T23:45-05:00',null,null]);
    assert.equal(later.reading.event.time.at,'2026-12-24T00:15-05:00');
    assert.equal(later.reading.event.time.end,null);
    assert.equal(later.reading.context.deadlineRelevant,false);
  }
  assert.equal(eventTime('半小时内能到吗',chart.clock).end,'2026-12-23T17:30+08:00');
  assert.equal(eventTime('等下一班地铁有座吗',chart.clock).kind,'unspecified');
  assert.equal(eventTime('今天室外5度，下个月街上人会穿什么？',chart.clock).kind,'month');
});

test('原起卦月、事件季节和本地时区分离，未知半球、跨季、只有截止时间不猜季节',()=>{
  const q='等会儿在街上看到的第一个路人穿什么？';
  const winter=scene(q,{hemisphere:'north'});
  const summer=scene(q,{hemisphere:'south'});
  assert.equal(winter.attire.prefer,'winter-outer');
  assert.equal(summer.attire.prefer,'summer-light');
  assert.equal(scene(q,{season:'冬'}).localSeason,null);
  assert.equal(scene(q,{eventSeason:'春',hemisphere:'north'}).localSeason.value,'春');
  assert.equal(scene(q,{hemisphere:'north',eventEnd:'2027-07-15T18:00+08:00'}).localSeason,null);
  const july={eventStart:'2027-07-14T01:00+08:00',eventEnd:'2027-07-15T00:00+08:00',hemisphere:'north'};
  assert.equal(scene(q,july).localSeason.value,'夏');
  assert.equal(scene(q,{...july,eventEnd:'2027-10-01T12:00+08:00'}).localSeason,null);
  assert.equal(scene(q,{hemisphere:'north'},existing({base:'离为火',moving:'九四'})).localSeason,null);
  assert.equal(scene(q,{askedAt:'2026-12-01T03:20+08:00',eventOffset:'-05:00',hemisphere:'north'}).localSeason.value,'秋');
  assert.equal(scene('12月在南半球街头碰到的第一个人穿什么？').localSeason.value,'夏');
});

test('假设、预报和不确定项不冒充现场观测。非气温值和相互矛盾的信息不给单一读数',()=>{
  assert.equal(scene('假如户外3度，'+ask).conditional,true);
  assert.equal(scene('预报室外3℃，'+ask).environment.temperatureSource,'forecast');
  for(const x of ['不是3度','不知道多少度','室外可能3度','旋转了90度','体温37度','水温3℃','气温3到15度']){
    assert.equal(scene(x+'，在街上，'+ask).environment.temperatureC,null,x);
  }
  const mixed=scene('室外3度，室外22度，'+ask);
  assert.equal(mixed.environment.temperatureSource,'conflict');
  assert.equal(mixed.attire.prefer,'unknown');
  assert.equal(scene('第一位路人穿什么？',{place:'健身房'}).environment.setting,'indoor');
  assert.equal(scene('第一位路人穿什么？',{place:'露天街道',eventSeason:'冬'}).attire.prefer,'winter-outer');
});

test('冷暖仅细化降水形态，不动本互变六象，不把室温或出发地温度带到另一城市',()=>{
  const cold=read('室外零下5℃，半小时后有雪吗'),warm=read('室外18度，半小时后有雪吗');
  assert.equal(cold.topic,'weather');
  assert.deepEqual(cold.weather,warm.weather);
  assert.equal(cold.images.length,6);
  assert.equal(cold.detail,null);
  assert.equal(ctx(cold).environment.temperatureC,-5);
  assert.equal(ctx(warm).environment.temperatureC,18);
  assert.notDeepEqual(ctx(cold).notes,ctx(warm).notes);
  assert.equal(ctx(read('我在甲城室外28℃，明天乙城下雪吗？')).environment.temperatureC,null);
  assert.equal(ctx(read('今天甲城28度，问的是明天乙城室外零下6度会不会下雪？')).environment.temperatureC,-6);
  assert.equal(ctx(read('室温26℃，今天会下雪吗？')).environment.temperatureC,null);
  const r=read('天冷，我能停药吗？',{temperature:-5,setting:'outdoor'});
  assert.deepEqual([r.study,r.event,r.ruling,r.analysis.questionsLeft],[null,null,null,0]);
});

test('简读详读共用现实条件。显式选项保留负温度，错误值不静默接受',()=>{
  const base=['existing','离为火','九四','--question',original];
  const details=[...base,'--temperature','-6.5','--activity','ordinary','--setting','outdoor','--event-season','冬'];
  const a=json(...details,'--brief'),b=json(...details,'--compact');
  assert.equal(a.skillVersion,'3.6.1');
  assert.deepEqual(ctx(a.reading),ctx(b.reading));
  assert.equal(ctx(a.reading).environment.temperatureC,-6.5);
  assert.equal(a.reading.analysis.clarifier,null);
  assert.equal(b.reading.study.caseMethod.id,'P03');
  assert.ok(!('feedback' in b.reading.study.caseMethod));
  for(const suffix of [[],['--brief'],['--details']]){
    const text=cli([...details,...suffix]);
    assert.ok(text.includes(ctx(a.reading).attire.reason));
    assert.ok(text.includes('红紫'));
  }
  for(const [k,v] of [['setting','street'],['hemisphere','west'],['temperature','-999'],['activity','runner'],
    ['temperature','5℃'],['temperature',''],['event-season','warm']]) assert.throws(()=>cli([...base,'--'+k+'='+v]));
  assert.throws(()=>cli([...base,'--setting','indoor','--setting','outdoor']));
});

test('不同现实进度按对应一段核对，不预设无关场景，保留旧的盲猜、交易和隐私边界',()=>{
  for (const q of ['地铁换下一班能有座吗','已评上了，奖学金本月能到账吗','快递已经发货了，明天能送到吗','钥匙丢了，后来搬过家，在哪里？']){
    const r=read(q);
    assert.ok(ctx(r)?.notes?.length,q);
    assert.equal(ctx(r).attire,undefined);
  }
  assert.equal(read('我应该穿短袖还是长袖去健身').study.interpretation.situation,undefined);
  assert.equal(read('下雨能不能抢到限量红外套').topic,'transaction');
  assert.equal(read('我手里的衣服是什么颜色').study.interpretation.aspect,'color');
  const q='我住在甲路一百零五号，冬天出门穿什么的第一位是男是女？';
  assert.ok(!JSON.stringify(read(q)).includes('甲路一百零五号'));
});

test('从值班室走到街上，进入场馆再观察运动者，各自按实际所指段落取用',()=>{
  const c=existing({base:'雷火丰',moving:'初九'});
  const before=read('我现在在开着暖气的值班室，等一下出楼去玩羽毛球，街上零下二度，途中第一个碰到的人是男是女，穿什么样的衣服？',{},c);
  const after=read('进了球馆才算，只猜第一位正在打羽毛球的人，馆内开了暖气，穿什么样的上衣？直断。',{direct:true},c);
  const a=ctx(before),b=ctx(after);
  assert.equal(a.observerExercise,true);
  assert.equal(a.activity,'unknown');
  assert.equal(a.scope,'outdoor');
  assert.equal(a.environment.temperatureC,-2);
  assert.equal(a.attire.prefer,'outerwear');
  assert.equal(b.activity,'active');
  assert.equal(b.environment.setting,'heated');
  assert.equal(b.attire.prefer,'sportswear');
  assert.equal(after.analysis.clarifier,null);
  assert.equal(c.clock,null);
  assert.deepEqual(before.study.images.filter(x=>x.aspect==='attire'),after.study.images);
});

test('冷暖定性线索不能虚构温度，补充事实或仅约定某时刻不更改原盘',()=>{
  for(const [word,feel,prefer] of [['酷热','hot','light'],['寒冷','cold','outerwear'],['温暖','mild','layers']]){
    const s=scene(word+'的冬天，在室外街头碰到的第一位穿什么？');
    assert.equal(s.environment.feel,feel);
    assert.equal(s.environment.temperatureC,null);
    assert.equal(s.attire.prefer,prefer);
  }
  assert.equal(scene('我在甲城，气温30度，乙城街头第一位穿什么？').environment.temperatureC,null);
  assert.equal(read('明早去健身房，只问第一眼的上衣颜色？').event.time.date,'2026-12-24');
  assert.equal(read('出发半小时后进健身房，第一位穿什么？').event.time.at,null);
  assert.equal(eventTime('发车后半小时能有座吗',chart.clock).start,null);
  const r=read('等一下出门健身，遇到的第一人是男是女，穿什么衣服？',{setting:'heated',activity:'active'});
  assert.equal(ctx(r).attire.prefer,'sportswear');
  assert.equal(r.analysis.clarifier,null);
});

test('温度不跨日沿用，穿衣建议与看人分开，辨雪的书例不套用到刮风',()=>{
  for(const q of ['我今天穿短袖会冷吗','我能不能穿短袖进健身房','穿短袖好不好']) {
    assert.notEqual(read(q).context.goal,'identify',q);
  }
  assert.equal(scene('室外3度，明天街上的第一位路人会穿什么？').environment.temperatureC,null);
  assert.equal(scene('我在室外很冷，只问那人穿什么？').attire.prefer,'outerwear');
  assert.notEqual(read('明天会刮风吗').study.caseMethod?.id,'P09');
  assert.equal(read('明天会下雪吗').study.caseMethod?.id,'P09');
});
