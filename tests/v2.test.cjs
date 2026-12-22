'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const dir=path.join(__dirname,'../skills/meihua-yishu');
const load=name=>require(path.join(dir,'scripts',name+'.cjs'));
const data=name=>require(path.join(dir,'references/data',name+'.json'));
const E=load('engine'), K=load('knowledge');
const {cli,diagram}=load('meihua');
const {calendar,solarMonth}=load('season');
const {scenes}=load('context');
const at='2026-12-21T09:00';
const example=E.byNumbers([6,3,5],at);
const get=(question='',opts={},topic,intent)=>K.evidence(example,question,topic,intent,opts);
const json=(...args)=>JSON.parse(cli(['numbers','6','3','5','--at',at,'--json',...args]));

test('公开版本、计算版本和资料版本分别标记，精简输出可复算',()=>{
  const form=json('--topic','general','--scene','work','--window','deadline');
  const brief=json('--compact','--topic','general','--scene','work','--window','deadline');
  assert.equal(cli(['--version']),'3.1.0');
  assert.equal(form.skillVersion,'3.1.0');
  assert.equal(form.chart.version,'meijian-sancai-hour-v1');
  assert.equal(form.reading.version,'meijian-references-v2');
  assert.deepEqual(brief.chart,form.chart);
  assert.deepEqual(brief.reading.references,form.reading.references.map(e=>e.id));
  assert.deepEqual(brief.reading.detail,form.reading.detail);
  assert.equal(brief.reading.detail.guide.label,'工作与交付');
  assert.match(form.table,/本卦爻位/);
  assert.match(diagram(E.structure(1,1,6)),/上九 \| ━━━━━ ◀/);
  assert.match(diagram(E.structure(8,8,6)),/上六 \| ━━　━━ ◀/);
});

test('现场坐到、买票、候补和实际成行看不同的事',()=>{
  for (const [q,topic,goal,scene,window] of [
    ['公交刚上车就有位置吗','general','seat','seat','opening'],
    ['这趟地铁中途能坐到吗','general','seat','seat','during'],
    ['我坐轻轨能全程有座吗','general','seat','seat','continuous'],
    ['今晚搭公交能抢到座位吗','general','seat','seat','unspecified'],
    ['搭地鐵中途能坐下嗎','general','seat','seat','during'],
    ['可以买到高铁二等座吗','transaction','result','transaction','unspecified'],
    ['演唱会座位票首轮能抢到吗','transaction','result','transaction','opening'],
    ['今天能抢到候补名额吗','general','slot','slot','deadline'],
    ['已买到票，今晚能出发吗','travel','result','travel','deadline'],
    ['我的车票丢了，能找回吗','lost','result','lost','unspecified']
  ]) {
    const r=get(q);
    assert.deepEqual([r.topic,r.context.goal,r.context.scene,r.context.window],[topic,goal,scene,window],q);
    if (scene==='seat') {
      assert.equal(r.detail.comparison.alternatives.length,3);
      assert.ok(!r.references.some(x=>['XL-004','LY-005'].includes(x.id)));
      assert.equal(Boolean(r.analysis.clarifier),window==='unspecified');
    }
  }
});

test('未知现代话题、语义重心和易误解问法',()=>{
  for (const [q,goal,scene,window] of [
    ['他还是不回我吗','reply','reply','unspecified'],
    ['今天能收到录取通知书吗','reply','reply','deadline'],
    ['面试过了，只想知道今天能不能收到通知','reply','reply','deadline'],
    ['渲染队列能按时跑完吗','deadline','system','deadline'],
    ['系统恢复了，能保持稳定运行吗','recovery','system','continuous'],
    ['联名项目能不能通过验收','result','work','unspecified'],
    ['申请已交，周五前批得下来吗','deadline','application','deadline'],
    ['还没命名的小装置会发光吗','result','general','unspecified']
  ]) {
    const r=get(q);
    assert.deepEqual([r.context.goal,r.context.scene,r.context.window],[goal,scene,window],q);
    assert.ok(r.detail.guide);
    assert.ok(!JSON.stringify(r).includes(q));
  }
  assert.equal(get('我会被录取吗').analysis.clarifier,null);
  assert.equal(get('选左边还是右边').context.goal,'choice');
  assert.match(get('选左边还是右边').analysis.clarifier,/最看重/);
  assert.equal(get('只算开售首轮能不能买到').analysis.clarifier,null);
});

test('同盘按原问核对时间，补问次数及显式跳过可控',()=>{
  const first=json('--scene','seat','--window','opening');
  const later=json('--scene','seat','--window','during');
  assert.deepEqual(first.chart,later.chart);
  assert.deepEqual(first.reading.detail.comparison.focus,['use']);
  assert.ok(later.reading.detail.comparison.focus.includes('end'));
  assert.notEqual(first.reading.detail.comparison.target,later.reading.detail.comparison.target);
  assert.equal(first.reading.analysis.clarifier,null);
  const defaultAsk=json('--scene','seat','--rounds','1');
  assert.equal(defaultAsk.reading.analysis.questionsLeft,1);
  assert.ok(defaultAsk.reading.analysis.clarifier);
  for (const args of [['--direct'],['--rounds','2']]) {
    const r=json('--scene','seat',...args).reading;
    assert.equal(r.analysis.questionsLeft,0);
    assert.equal(r.analysis.clarifier,null);
  }
  assert.equal(json('--intent','reply').reading.context.scene,'reply');
  for (const topic of ['transaction','travel','lost']) assert.equal(json('--scene',topic).reading.topic,topic);
  assert.equal(json('--scene','application').reading.topic,'planning');
  assert.equal(json('--scene','application','--topic','recognition').reading.topic,'recognition');
  assert.equal(json('--scene','seat').reading.context.goal,'seat');
});

test('384 盘动爻、原体、同党、泄耗与条件性制化逐一复核',()=>{
  let chainCount=0, drainCount=0, shared=0;
  const cycle='木火土金水';
  for(let u=1;u<=8;u++) for(let l=1;l<=8;l++) for(let m=1;m<=6;m++){
    const c=E.structure(u,l,m);
    const {parts,movement:v,forces:f,guide,season}=K.evidence(c).detail;
    const byKey=k=>parts.find(p=>p.key===k);
    assert.equal(season.month.status,'unavailable');
    assert.equal(parts.length,5);
    assert.equal(v.from,c.yong.name);
    assert.equal(v.to,E.trigrams[c.changed[v.side]-1].name);
    assert.equal(v.line,c.movingName);
    assert.equal(v.change,c.base.lines[m-1]?'阳转阴':'阴转阳');
    assert.equal(parts.at(-1).name,v.to);
    assert.equal(parts.at(-1).key,'end');
    const later=parts.slice(2);
    const kin=t=>later.filter(p=>p.element===t.element).map(p=>p.key);
    assert.deepEqual(f.drain,parts.slice(1).filter(p=>p.relation==='体生').map(p=>p.key));
    drainCount+=f.drain.length;
    if (c.relation==='比和') {
      assert.deepEqual(f.sharedParty,kin(c.ti));
      assert.deepEqual([...f.bodyParty,...f.useParty],[]);
      shared+=f.sharedParty.length;
    } else {
      assert.deepEqual(f.bodyParty,kin(c.ti));
      assert.deepEqual(f.useParty,kin(c.yong));
    }
    for (const link of f.chains) {
      chainCount++;
      const a=byKey(link.source),b=byKey(link.affected);
      assert.equal((cycle.indexOf(b.element)-cycle.indexOf(a.element)+5)%5,2);
      assert.ok(['生体','克体'].includes(b.relation));
      assert.notEqual(link.affected,'end');
    }
    assert.equal(guide.opposite.name,c.opposite.name);
    assert.equal(guide.reversed.name,c.reversed.name);
    assert.deepEqual(guide.options.flatMap(o=>o.roles).sort(),parts.map(p=>p.key).sort());
    assert.ok(guide.options.every(o=>K.lookup(o.source)[0].title.includes(o.trigram)));
  }
  assert.ok(chainCount && shared && drainCount);
});

test('候选取象按场景改变，错综只提供对照，八卦引文可追溯',()=>{
  const db=data('scenes');
  assert.deepEqual(Object.keys(db.scenes).sort(),[...scenes].sort());
  assert.equal(scenes.length,10);
  for(const scene of scenes) {
    assert.deepEqual(Object.keys(db.scenes[scene].images).sort(),[...'乾坤震巽坎离艮兑'].sort());
    const r=get('',{scene});
    const guide=r.detail.guide;
    assert.ok(guide.limit && guide.opposite.check && guide.reversed.check);
    assert.equal(r.sourceStatus,'available');
    assert.ok(!JSON.stringify(r.detail.comparison).includes('概率'));
    for(const item of guide.options) assert.ok(r.references.some(e=>e.id===item.source));
  }
  const seat=get('',{scene:'seat'}).detail;
  const app=get('',{scene:'application'}).detail;
  assert.deepEqual(seat.parts,app.parts);
  assert.notDeepEqual(seat.guide.options,app.guide.options);
  assert.equal(K.evidence(E.structure(1,1,1)).detail.guide.reversed.repeats,'base');
  assert.equal(K.evidence(E.structure(1,8,1)).detail.guide.reversed.repeats,'opposite');
  assert.equal(get('').detail.external,null);
  const r=get('',{observation:'heard'});
  assert.equal(r.detail.external.kind,'heard');
  assert.ok(['LY-008','LY-021','LY-022','LY-023'].every(id=>r.references.some(e=>e.id===id)));
});

test('十二节月、守界、年界和手工核定，时间与原盘分别处理',()=>{
  const branches='丑寅卯辰巳午未申酉戌亥子', elements='土木木土火火土金金土水水';
  for (let i=0;i<12;i++) {
    const clock=E.clockAt(`2026-${String(i+1).padStart(2,'0')}-18T12:00`);
    const month=calendar(clock);
    assert.deepEqual([month.status,month.branch,month.dominant],['estimated',branches[i],elements[i]]);
  }
  for (const [date,term] of [['2026-02-04T04:00','立春'],['2026-01-05T16:00','小寒'],['2026-05-05T20:00','立夏']]) {
    const result=solarMonth(date);
    assert.equal(result.status,'boundary',date);
    assert.equal(result.term,term);
    assert.equal(result.branch,null);
    assert.equal(result.possible.length,2);
  }
  assert.equal(solarMonth('2026-02-03T12:00').branch,'丑');
  assert.equal(solarMonth('2026-02-05T12:00').branch,'寅');
  assert.equal(solarMonth('1899-10-10T12:00').status,'unavailable');
  assert.equal(solarMonth('2101-05-09T10:00').status,'unavailable');
  const winter=json('--month-branch','子'), summer=json('--month-branch','午');
  assert.deepEqual(winter.chart,summer.chart);
  assert.equal(winter.reading.detail.season.month.dominant,'水');
  assert.equal(summer.reading.detail.season.month.dominant,'火');
  assert.match(summer.reading.detail.season.variant,/乾兑、艮兑/);
  assert.equal(json('--season','夏').reading.detail.season.month.branch,null);
  assert.equal(json('--month-branch','unknown').reading.detail.season.month.dominant,null);
  const r=K.evidence(E.structure(1,2,3),'','general',undefined,{season:'夏'});
  assert.equal(r.detail.season.states[0].state,'夏衰异文，保留');
  assert.equal(r.detail.season.states[1].state,'受月令所克');
});

test('天时与重大决定均不借用人事类比',()=>{
  const w=get('明天会不会下雨',{monthBranch:'午',observation:'seen'});
  assert.equal(w.detail,null);
  assert.equal(w.weatherSeason.dominant,'火');
  assert.equal(w.images.length,6);
  assert.ok(w.images.every(i=>['base','mutual','changed'].includes(i.role)));
  assert.equal(w.relations.length,0);
  for (const q of ['手术后能恢复吗','投资的事只问后天能否交付','能不能停药','暴雨中出行安全吗']) {
    const restricted=get(q,{scene:'application',observation:'seen'},'planning');
    assert.equal(restricted.topic,'sensitive');
    assert.equal(restricted.detail,null);
    assert.equal(restricted.context,null);
    assert.deepEqual(restricted.analysis.signals,[]);
    assert.equal(restricted.analysis.clarifier,null);
    assert.equal(restricted.analysis.questionsLeft,0);
  }
});

test('错误选项不静默降级，复盘参数不影响查书',()=>{
  for (const args of [['--scene','unsupported'],['--window','length'],['--intent','bad'],['--rounds','3'],
    ['--season','夏','--month-branch','未'],['--month-branch','甲午'],['--season','炎热'],
    ['--observation','random'],['--topic','bad'],['--topic','transaction','--scene','seat']]) {
    assert.throws(()=>json(...args),args.join(' '));
  }
  assert.throws(()=>cli(['lookup','旺衰','--window','final']));
  assert.match(cli(['numbers','6','3','5','--scene','seat','--details']),/候选取象/);
  assert.match(cli(['lookup','LY-020']),/应期/);
  assert.equal(K.lookup('TJ-003')[0].eligible,false);
});
