'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {cli}=require('../skills/meihua-yishu/scripts/meihua.cjs');
const {evidence}=require('../skills/meihua-yishu/scripts/knowledge.cjs');
const E=require('../skills/meihua-yishu/scripts/engine.cjs');
const {existing}=require('../skills/meihua-yishu/scripts/existing.cjs');
const study=require('../skills/meihua-yishu/scripts/study.cjs');
const c=existing({base:'水地比',moving:'六二'});
const read=(q,opts={})=>evidence(c,q,undefined,undefined,opts);
const json=(...args)=>JSON.parse(cli([...args,'--json']));
const raw=['existing','水地比','六二','--source','screenshot'];
const q='猜这里目前有没有雨，雨大不大，会持续多久？';

test('首答与追问默认展示依据，直断、答案个数和命令行压缩不决定用户看到的深浅',()=>{
  for(const ask of ['直断','只押一个结果','最后押一个结果','一句话','给个结论','简单说一下','怎么断的',
    '不用分析太多','不用解释太复杂','不需要只给结论','不要只说结论','别只给答案','不要只要结论','只要结论和理由','只说结果，但要给出依据','只问雨势','只看现在']){
    assert.equal(read(q+ask,{direct:true}).response.mode,'explained',ask);
  }
  for(const ask of ['只要结论','只需要结论','仅给答案','不要分析','只给我最终答案','只说结果','不用解释',
      '结论即可','只回复答案','只要一个结果就行','只要结论，不需要过程','别给我推断过程']){
    const r=read('等一下出门健身，遇到第一位穿什么？'+ask);
    assert.equal(r.response.mode,'conclusion-only',ask);
    assert.equal(r.analysis.clarifier,null);
    assert.ok(r.explanation);
  }
  for (const args of [[],['--brief'],['--compact']]) {
    const r=json(...raw,'--question',q,'--direct',...args).reading;
    assert.equal(r.response.mode,'explained');
    assert.equal(r.analysis.clarifier,null);
    assert.deepEqual(r.explanation,read(q).explanation);
  }
});

test('天气问句保留未知，不把猜测、预报、疑问或有没有中的没有当作实况',()=>{
  for(const s of [q,'目前有没有下雨','现在这里有没有雨','现在没有下雨吗','此刻是否在下雨',
    '我这里现在是不是下着雨？','此时正下雨吗','现在下没下雨','现在下着雨？','现在没雨？','现在雨停了？','猜我这里现在的天气','目前会不会下雨',
    '我这里正在下雨吗','我现在有雨吗','我不知道现在有没有下雨','天气预报说现在下雨','现在雨停了吗']){
    const r=read(s);
    assert.equal(r.topic,'weather',s);
    assert.equal(r.weather.state,'unknown',s);
    assert.equal(r.analysis.clarifier,null,s);
  }
  assert.equal(read('下没下雨').weather.state,'unknown');
  for (const [text,state] of [
    ['现在有雨，明天还会下吗？','ongoing'],['现在下着雨，什么时候能停？','ongoing'],
    ['我这里现在没有下雨，今晚还会有吗','dry'],['正在下雨，什么时候停','ongoing'],
    ['雨已经下了三天，明天会停吗','prolonged'],['假设已经在下雨，接下来会停吗','conditional']]){
    assert.equal(read(text).weather.state,state,text);
  }
});

test('同一问题的有无、大小、持续独立核对，当前范围与未来不可互换',()=>{
  const r=read(q);
  assert.deepEqual(r.weather.tasks,['rain','amount','duration']);
  assert.deepEqual(r.explanation.issues.map(x=>x.key),r.weather.tasks);
  assert.ok(r.weather.present);
  const later=read('未来两小时会下雨吗，雨势怎么样？',{askedAt:'2026-07-01T22:30+08:00',place:'乙区'});
  assert.equal(later.weather.present,false);
  assert.equal(later.event.time.end,'2026-07-02T00:30+08:00');
  assert.ok(later.explanation.scope.when.includes('00:30'));
  assert.ok(later.explanation.scope.local.includes('乙区'));
  assert.deepEqual(later.explanation.issues.map(x=>x.key),['rain','amount']);
  assert.equal(read('明天雨大吗').weather.tasks.includes('duration'),false);
  assert.deepEqual(read('我只问能否转晴').explanation.issues.map(x=>x.key),['clear']);
});

test('384 盘的六象与变动、未动侧逐一对应；相制与久雨的依据可定位，不计票',()=>{
  for(let u=1;u<=8;u++) for(let l=1;l<=8;l++) for(let line=1;line<=6;line++){
    const chart=E.structure(u,l,line);
    const initial=structuredClone(chart);
    const r=evidence(chart,q);
    const {sections,change,references,contrast}=r.explanation;
    assert.deepEqual(sections.map(x=>x.role),['base','mutual','changed']);
    assert.equal(r.detail,null);
    assert.equal(r.ruling,null);
    assert.equal(change.side,line<=3?'lower':'upper');
    assert.equal(change.from,chart.yong.name);
    assert.equal(change.to,E.trigrams[chart.changed[change.side]-1].name);
    assert.equal(change.same,chart.ti.name);
    assert.equal(change.same,E.trigrams[chart.changed[change.fixed]-1].name);
    assert.ok(contrast.length);
    for(const a of sections){
      assert.equal(a.name,chart[a.role].name);
      const pair=['upper','lower'].map(key=>E.trigrams[chart[a.role][key]-1].name).join('');
      assert.equal(a.pair,pair);
      assert.ok(a.basis.every(k=>references.some(n=>n.id===k)));
      assert.ok(a.basis.includes('LF-031'));
      assert.equal(a.basis.includes('LF-032'),pair.includes('艮'));
      assert.equal(a.basis.includes('LF-058'),r.study.checks.some(y=>y.role===a.role));
    }
    for (const x of references) {
      const n=study.entry(x.id);
      assert.ok(study.canGuide(n));
      assert.equal(x.rule,n.summary);
      assert.equal(x.limit,n.limit);
      assert.equal(x.source,study.cite(n));
    }
    assert.deepEqual(chart,initial);
  }
});

test('缺日期的旧盘只显示已知钟点，原盘、本地范围与所问时段各自保留',()=>{
  const a=json(...raw,'--question',q);
  const b=json(...raw,'--question',q,'--clock-only','09:20','--direct');
  const {steps,clockOnly,...withoutClock}=b.chart;
  assert.equal(clockOnly,'09:20');
  assert.deepEqual({...withoutClock,steps:a.chart.steps},a.chart);
  assert.deepEqual(a.visual,b.visual);
  assert.match(steps.at(-1),/09:20.*巳时/);
  for (const flags of [[],['--brief'],['--json'],['--brief','--json'],['--compact','--json']]) {
    const shown=cli([...raw,'--clock-only','09:20','--question',q,...flags]);
    assert.match(shown,/09:20/);
    assert.doesNotMatch(shown,/原时刻未提供/);
  }
  for (const flag of ['--diagram','--svg']) {
    assert.throws(()=>cli([...raw,'--clock-only','43:32',flag]));
    assert.throws(()=>cli(['numbers','6','3','5','--clock-only','09:20',flag]));
  }
  assert.equal(b.chart.clock,null);
  assert.equal(b.reading.event.time.anchor,null);
  assert.ok(b.reading.explanation.scope.cast.includes('09:20'));
  assert.ok(b.reading.explanation.scope.cast.includes('巳时'));
  for(const bad of ['24:00','09:70','09:10:10','today','']) assert.throws(()=>cli([...raw,'--clock-only',bad]));
  for(const input of [['numbers','6','3','5'],['character','梅'],[...raw,'--at','2026-08-04T13:08']]){
    assert.throws(()=>cli([...input,'--clock-only','11:30']));
  }
  const text=cli([...raw,'--clock-only','09:20','--question',q,'--direct']);
  assert.ok(text.includes('09:20'));
  for(const x of b.reading.explanation.sections) assert.ok(text.includes(x.text));
  for(const x of b.reading.explanation.references) assert.ok(text.includes(x.source));
  assert.ok(!text.includes('原时刻未提供'));
});

test('人事和辨物也提供逐卦依据，不扩展到高风险判断，简版不省关键现场条件',()=>{
  for(const s of ['能否进下一轮面试','这班地铁上车时能坐到吗','出楼后在室外3℃看到的第一人是男是女、穿什么样的上衣？',
    '问丢的钥匙在哪里','猜我手里的东西是什么形状，什么材质']){
    const a=json(...raw,'--question',s,'--compact').reading;
    const b=json(...raw,'--question',s,'--brief').reading;
    assert.deepEqual(a.explanation,b.explanation);
    assert.equal(a.explanation.sections.length,3,s);
    assert.equal(a.response.mode,'explained');
    assert.ok(a.explanation.issues.length);
    assert.ok(a.explanation.references.length);
    assert.ok(!JSON.stringify(a.explanation).includes(s));
    if(a.study.interpretation.situation) assert.deepEqual(a.explanation.scope.facts,a.study.interpretation.situation.notes);
  }
  assert.equal(read('我能不能停药').explanation,null);
  assert.equal(read('能否停药').study,null);
});

test('旧盘缺原问日期时照样区分时长、时点与时段，跨日也不补日期',()=>{
  const sample='假设已经在下雨，接下来';
  const first=read(sample+'一小时内能停吗？');
  const later=read(sample+'四小时内能停吗？');
  assert.equal(first.weather.state,'conditional');
  assert.notDeepEqual(first.event.time,later.event.time);
  assert.match(first.explanation.scope.when,/一小时内/);
  assert.match(later.explanation.scope.when,/四小时内/);
  for (const phrase of ['明天上午','一个小时后','下周五','明天18点前','未来半小时','下个月']){
    const question=phrase+'会下雨吗';
    const r=read(question);
    assert.equal(r.event.time.start,null);
    assert.equal(r.event.time.end,null);
    assert.equal(r.event.time.anchor,null);
    assert.equal(r.event.time.relative,phrase);
    assert.ok(r.explanation.scope.when.includes(phrase));
    assert.ok(cli([...raw,'--question',question,'--brief']).includes(phrase));
  }
  const hourOnly=json(...raw,'--clock-only','23:20','--question',sample+'四小时内雨会停吗？');
  assert.equal(hourOnly.reading.event.time.end,null);
  assert.match(hourOnly.reading.explanation.scope.when,/四小时内/);
  assert.match(hourOnly.reading.explanation.scope.cast,/子时/);
});

test('分辨已下过、现在有无、稍后会停，用户给出实况后不再问谜底',()=>{
  const r=read('现在有没有下雨？如果有，一小时内会停吗？');
  assert.equal(r.weather.state,'unknown');
  assert.equal(r.weather.checkNow,true);
  assert.equal(r.analysis.clarifier,null);
  assert.deepEqual(r.weather.tasks,['rain','stop']);
  assert.match(r.explanation.scope.when,/当下.*一小时内/);
  assert.match(r.explanation.issues[0].text,/随后下雨都不能代替/);
  const reported=read('现在外面在下雨，四小时内会停吗？');
  assert.equal(reported.weather.state,'ongoing');
  assert.equal(reported.analysis.clarifier,null);
  const earlier=read('今天已经下过一场雨了，现在还在下吗？');
  assert.equal(earlier.weather.state,'unknown');
  assert.equal(earlier.weather.pastMention,true);
  assert.ok(earlier.weather.checkNow);
  assert.match(earlier.explanation.scope.when,/此前下过/);
  const alternate=read('是已经下过雨了还是接下来会下？');
  assert.equal(alternate.weather.state,'unknown');
  assert.match(alternate.explanation.scope.when,/提问之后.*此前下过/);
});

test('人物和衣物逐栏列来源，选择与歧义题仍先交代原盘可确定的三段',()=>{
  const r=read('猜第一位行人是男是女，穿什么样的衣服？');
  for (const issue of r.explanation.issues) {
    const rows=r.study.images.filter(x=>x.aspect===issue.key);
    assert.ok(rows.length);
    assert.deepEqual(issue.sources,rows.map(({trigram,column,source})=>({trigram,column,source})));
    assert.ok(issue.sources.every(x=>x.source.includes('扫描页')));
  }
  for (const [s,mode] of [['坐地铁留在这班还是等下一班更容易有座？','choice'],['这个月能拿到奖学金吗','unclear'],
      ['这场比赛已经正式取消，还能夺冠吗','closed']]) {
    const x=read(s);
    assert.equal(x.explanation.mode,mode);
    assert.deepEqual(x.explanation.sections.map(y=>y.name),[c.base.name,c.mutual.name,c.changed.name]);
    assert.ok(x.explanation.contrast.length);
    assert.ok(x.explanation.references.length);
  }
});
