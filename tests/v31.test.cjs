'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {cli}=require('../skills/meihua-yishu/scripts/meihua.cjs');
const {existing}=require('../skills/meihua-yishu/scripts/existing.cjs');
const {evidence}=require('../skills/meihua-yishu/scripts/knowledge.cjs');
const {eventTime}=require('../skills/meihua-yishu/scripts/event-time.cjs');
const at='2026-12-15T10:20';
const chart=existing({base:'水地比',moving:2,at});
const read=(q,opts={})=>evidence(chart,q,undefined,undefined,opts);
const cmd=(args,...extra)=>JSON.parse(cli([...args,'--json','--compact',...extra]));

test('384 盘的同义截止、假设、选择和天气分流不改盘',()=>{
  for(let n=1;n<=64;++n) for (let m=1;m<=6;++m) {
    const c=existing({base:String(n),moving:m,at});
    const initial=structuredClone(c);
    const ask=q=>evidence(c,q);
    const a=ask('这个月能到账吗'),b=ask('月底前能到账吗');
    assert.equal(a.context.window,'deadline');
    assert.deepEqual(a.event.time,b.event.time);
    assert.deepEqual(a.ruling,b.ruling);
    assert.equal(ask('这场比赛已经正式取消，还能夺冠吗').ruling.orientation,'undetermined');
    const choice=ask('坐地铁，留在原车还是等下一班更容易有座？');
    assert.equal(choice.context.goal,'choice');
    assert.equal(choice.ruling.orientation,'undetermined');
    assert.equal(choice.event.path,'compare');
    assert.equal(choice.analysis.clarifier,null);
    for (const [q,target] of [['明天有雨吗','rain'],['明天会放晴吗','clear'],['已经下了三天雨，明天会停雨吗','stop']]) {
      const r=ask(q);
      assert.equal(r.weather.target,target);
      assert.deepEqual(r.weather.stages.flatMap(s=>[s.upper,s.lower]),r.images.map(i=>i.trigram));
      assert.equal(r.images.length,6);
      assert.deepEqual([r.ruling,r.detail,r.context,r.classic,r.relations],[null,null,null,null,[]]);
      assert.equal(r.weather.stop.length>0,target==='stop'&&r.images.some(x=>x.trigram==='艮'));
    }
    assert.deepEqual(c,initial);
  }
});

test('原问、异地事件、原盘与首次起卦时钟互不覆盖',()=>{
  for(const entry of [['numbers','4','7','6'],['character','梅'],['existing','水地比','六二']]){
    const a=cmd(entry,'--at',at);
    const b=cmd(entry,'--at',at,'--place','乙区','--question','明天有雨吗',
      '--event-offset','-05:00','--asked-at','2028-03-01T08:20+08:00');
    assert.deepEqual(a.chart,b.chart);
    assert.equal(a.table,b.table);
    assert.equal(b.reading.event.place.label,'乙区');
    assert.equal(b.reading.event.time.source,'question');
    assert.equal(b.reading.event.time.start,'2028-03-01T00:00-05:00');
    assert.equal(b.reading.event.time.end,'2028-03-02T00:00-05:00');
  }
  const noTime=cmd(['existing','水地比','六二'],'--question','明天雨会停吗');
  assert.equal(noTime.chart.clock,null);
  assert.equal(noTime.reading.event.time.start,null);
  assert.equal(noTime.reading.event.time.source,'unknown');
  const split=cmd(['existing','水地比','六二'],'--event-start','2026-03-08T00:00-05:00','--event-end','2026-03-09T00:00-04:00');
  const t=split.reading.event.time;
  assert.equal(Date.parse(t.end)-Date.parse(t.start),23*3600000);
  assert.equal(split.reading.context.window,'deadline');
});

test('只给能从原文推出的时间，期限和全程可以并存',()=>{
  const time=q=>read(q).event.time;
  assert.equal(time('这周能到账吗').end,'2026-12-21T00:00+08:00');
  assert.equal(time('下个月底前能到账吗').end,'2027-02-01T00:00+08:00');
  assert.equal(time('三天内能到账吗').end,time('未来72小时内能到账吗').end);
  assert.equal(time('未来五小时会下雨吗').end,'2026-12-15T15:20+08:00');
  assert.equal(time('明天早上有雨吗').end,null);
  assert.equal(time('明天早上有雨吗').date,'2026-12-16');
  assert.equal(time('明天18点前能拿到吗').end,'2026-12-16T18:00+08:00');
  assert.equal(time('下周五前能到吗').date,'2026-12-25');
  assert.equal(time('12月31日前能到吗').date,'2026-12-31');
  assert.equal(time('2月31日能到吗').start,null);
  assert.equal(read('今天已经收到通知，最终能入职吗').context.window,'final');
  assert.equal(read('这周可以全程不掉线吗').context.window,'continuous');
  assert.equal(read('月底前至少能成功一次吗').context.window,'during');
  assert.equal(time('月底前至少能成功一次吗').end,'2027-01-01T00:00+08:00');
  const leap=eventTime('明天',{beijing:'2028-02-28T23:57'});
  assert.equal(leap.start,'2028-02-29T00:00+08:00');
  for(const opts of [{askedAt:'2026-02-29T12:00+08:00'},{eventOffset:'+14:30'},{eventOffset:'-24:00'},
    {eventStart:'2026-02-09T12:00+08:00'},{eventEnd:'2026-01-02T12:00'},
    {eventStart:'2026-05-01T12:00+00:00',eventEnd:'2026-05-01T12:00+08:00'}]){
    assert.throws(()=>read('今天能到吗',opts));
  }
});

test('地点只用于核验，站名、转车和买票分开',()=>{
  for (const name of ['图书馆站','体育馆站','市中心站','剧院站']){
    const r=read('从'+name+'坐地铁能抢到座吗');
    assert.equal(r.context.scene,'seat');
    assert.equal(r.event.place.role,'route');
    assert.equal(r.topic,'general');
  }
  assert.equal(read('去体育馆站之前抢购演出票，能买到吗').topic,'transaction');
  for (const [phrase,path] of [['只算第一班','first'],['换一班也算','journey'],['留在原车','onboard'],['改等下一班','next']]){
    const r=read('坐地铁能坐到座吗，'+phrase);
    assert.equal(r.event.path,path);
  }
  assert.equal(read('坐地铁能坐到座吗，换一班也算').analysis.clarifier,null);
  assert.equal(read('地铁能坐到吗',{path:'compare'}).context.goal,'choice');
  assert.equal(read('钥匙丢了，最后在办公室见到，能找回来吗').analysis.clarifier,null);
  assert.equal(read('我在甲城，乙城明天有雨吗').event.place.label,'乙城');
  const a=read('水城区明天有雨吗'),b=read('东城区明天有雨吗');
  assert.notEqual(a.event.place.label,b.event.place.label);
  assert.deepEqual(a.weather,b.weather);
  assert.throws(()=>read('天气怎样',{place:'甲路9号'}));
  assert.throws(()=>read('天气怎样',{path:'first'}));
});

test('天气的前提、反证、时序和补问分开，不虚构观测值',()=>{
  for (const [q,goal] of [['明天能见到太阳吗','clear'],['雨还要下多久','duration'],['明天雨量大吗','amount']])
    assert.equal(read(q).weather.target,goal);
  const unknown=read('明天雨会停吗');
  assert.equal(unknown.weather.state,'unknown');
  assert.ok(unknown.analysis.clarifier);
  for (const opts of [{rounds:2},{direct:true},{rainState:'ongoing'}]) {
    assert.equal(read('明天雨会停吗',opts).analysis.clarifier,null);
  }
  assert.equal(read('雨已经下了两天，明天会停吗').weather.state,'prolonged');
  assert.equal(read('如果下雨，会持续多久').weather.state,'conditional');
  assert.equal(read('一直没下雨，明天会停雨吗').weather.state,'dry');
  assert.equal(read('明天雨会停吗',{rainState:'ongoing'}).weather.stop.length,0);
  assert.equal(read('明天可能有雨',{weather:'amount'}).weather.target,'amount');
  assert.throws(()=>read('明天有雨吗',{weather:'bad'}));
  assert.throws(()=>read('明天有雨吗',{rainState:'bad'}));
  const mix=evidence(existing({base:'水火既济',moving:1}),'明天会下雨吗').weather;
  assert.ok(mix.rain.includes('base')&&mix.clear.includes('base'));
});

test('复合句中的背景不能代替所问的地点、事件或动作',()=>{
  const forecast=read('我在甲市，问乙市，那里雨连下了三天，明天会停吗');
  assert.equal(forecast.event.place.label,'乙市');
  assert.equal(forecast.weather.state,'prolonged');
  assert.equal(forecast.weather.target,'stop');
  assert.equal(read('雨一直没停，明天会转晴吗').weather.target,'clear');
  const multi=read('明天会下雨吗，会下多久');
  assert.deepEqual(multi.weather.also,['rain']);
  assert.equal(multi.weather.target,'duration');
  assert.equal(multi.analysis.clarifier,null);
  const time=read('下午三点之前会下雨吗').event;
  assert.equal(time.place,null);
  assert.equal(time.time.end,'2026-12-15T15:00+08:00');
  assert.equal(read('明年六月底前能到账吗').event.time.end,'2027-07-01T00:00+08:00');
  assert.equal(read('半小时内会落雨吗').event.time.end,'2026-12-15T10:50+08:00');
  assert.equal(read('已入选等财务这个月奖学金能到账吗').detail.comparison.target,'实际到账');
  assert.equal(read('本月提交的申请，最终能批吗').context.window,'final');
  assert.equal(read('工作室的玻璃灯送到快递站了，明天下午开幕前能装上吗').context.window,'deadline');
  assert.equal(read('如果第一班没座，我等下一班能坐到吗').event.path,'next');
});

test('已知、假设、否定和目标各自保留',()=>{
  assert.equal(read('这场比赛已经正式取消，还能夺冠吗').event.condition,'closed');
  assert.equal(read('如果这场比赛正式取消，能退钱吗').event.condition,'hypothesis');
  assert.equal(read('比赛并未正式取消，还能夺冠吗').event.condition,'open');
  assert.equal(read('前任会不会不再联系我').event.polarity,'absence');
  assert.equal(read('我想断联，前任还会联系我吗').event.polarity,'occurrence');
  const pay=read('我入围了，钱什么时候到账');
  assert.equal(pay.context.goal,'deadline');
  assert.equal(pay.detail.comparison.target,'实际到账');
  assert.equal(read('今天能收到发放通知吗').context.goal,'reply');
  assert.equal(read('如果没收到通知，我还有机会入围吗').context.goal,'slot');
  assert.equal(read('下雨会耽误考试吗').analysis.clarifier,null);
  assert.equal(read('明天考试前我能赶到学校吗').topic,'travel');
  assert.equal(read('明天阵雨会耽误航班起飞吗').topic,'travel');
  assert.equal(read('明天急诊楼门口会下雨吗').topic,'weather');
  for (const q of ['暴雨红色预警，可以涉水过桥吗','凌晨太困想睡，能继续开高速吗','我在急诊楼，能停药吗']) {
    const r=evidence(chart,q,'weather');
    assert.equal(r.topic,'sensitive');
    assert.deepEqual([r.ruling,r.weather,r.event,r.detail,r.analysis.questionsLeft],[null,null,null,null,0]);
  }
});
