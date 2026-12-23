'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../skills/meihua-yishu/scripts/engine.cjs');
const {seasonalContext,solarMonth}=require('../skills/meihua-yishu/scripts/season.cjs');
const {dynamics}=require('../skills/meihua-yishu/scripts/dynamics.cjs');
const {windows}=require('../skills/meihua-yishu/scripts/context.cjs');
const {assess}=require('../skills/meihua-yishu/scripts/strength.cjs');

const cycle='木火土金水';
const five=[4,3,8,2,6].map((n,i)=>({...E.trigrams[n-1],key:cycle[i]}));
const focus=(window='during',scene='work')=>({scene,window,goal:'result',windowFocus:windows[window]});
function inspect(chart,opts={},context=focus()) {
  const detail=dynamics(chart,context,opts);
  return {detail,...assess(chart,detail,context,opts)};
}

test('十二月支的五态与逐日扶克独立；日支不产生分数或日柱',()=>{
  const states={木:'旺相死囚休',火:'休旺相死囚',土:'囚休旺相死',金:'死囚休旺相',水:'相死囚休旺'};
  const byOffset=['同气比扶','日生卦','日克卦','卦克日','卦生日'];
  const branches='子丑寅卯辰巳午未申酉戌亥',elements='水土木木土火火土金金土水';
  for (let i=0;i<12;i++) for(let j=0;j<12;j++) {
    const r=seasonalContext(null,five,{monthBranch:branches[i],dayBranch:branches[j]});
    assert.equal(r.month.dominant,elements[i]);
    assert.deepEqual(r.states.map(s=>s.phase),[...states[elements[i]]]);
    assert.equal(r.day.element,elements[j]);
    assert.deepEqual(r.day.states.map(s=>s.relation),five.map((_,n)=>byOffset[(n-cycle.indexOf(elements[j])+5)%5]));
    assert.equal(r.hour,null);
  }
  for (const dayBranch of ['甲','甲子','子丑','unknown','',2,['寅']]) {
    assert.throws(()=>seasonalContext(null,five,{dayBranch}),/日支/);
  }
  assert.throws(()=>seasonalContext(null,five,{monthBranch:'丑',season:'冬'}),/只指定一个/);
});

test('交节及缺时盘留空；明确月、日支各自生效；夏火制金生土',()=>{
  const base=E.structure(1,2,3);
  for(const clock of [null,undefined]) {
    const chart={...base,method:'existing',clock};
    const {detail,strength,timing}=inspect(chart);
    assert.equal(detail.season.hour,null);
    assert.equal(detail.season.day,null);
    assert.equal(strength.status,'unavailable');
    assert.ok(strength.states.every(s=>s.phase==='未定' && s.day===null));
    assert.equal(timing.school,'起法未核');
    assert.equal(timing.numbers,null);
    assert.deepEqual(timing.candidates,[]);
    const daily=assess(chart,detail,focus(),{dayBranch:'午'});
    assert.equal(daily.strength.month,null);
    assert.equal(daily.strength.states[0].day,'日克卦');
    assert.deepEqual(daily.mediation,inspect(chart).mediation);
    const summer=assess(chart,detail,focus(),{season:'夏'});
    assert.deepEqual(summer.strength.states.slice(0,2).map(s=>s.level),['偏弱','偏弱']);
    assert.deepEqual(summer.timing.candidates,[]);
  }
  const summerOrder=seasonalContext(null,[1,2,7].map(n=>E.trigrams[n-1]),{monthBranch:'午'});
  assert.deepEqual(summerOrder.states.map(s=>s.phase),['死','死','相']);
  assert.deepEqual(summerOrder.states.map(s=>s.state),['受月令所克','受月令所克','未列旺衰']);
  assert.ok(!('variant' in summerOrder));
  for (const date of [null,undefined,0,'2026-02-29T12:00','1900-03-18T12:00','2100-03-18T12:00']) {
    assert.equal(solarMonth(date).status,'unavailable');
  }
  for (const year of [1901,2099]) assert.equal(solarMonth(year+'-03-18T12:00').status,'estimated');
  const boundary=E.byNumbers([6,3,5],'2026-02-04T04:00');
  const r=inspect(boundary,{dayBranch:'巳'});
  assert.equal(r.strength.status,'boundary');
  assert.equal(r.strength.month,null);
  assert.equal(r.strength.day,'巳');
  assert.deepEqual(r.timing.candidates,[]);
  assert.equal(inspect(boundary,{monthBranch:'寅'}).strength.month,'木');
});

test('384 盘逐链验相克、通关、迟见、同党与泄耗；只用原体和真实位置',()=>{
  const stage={use:0,upper:1,lower:1,end:2};
  const seen=new Set();
  for(let u=1;u<=8;u++) for(let l=1;l<=8;l++) for(let m=1;m<=6;m++) {
    const chart=E.structure(u,l,m);
    const {detail,mediation,summary}=inspect(chart,{season:'春'});
    const {parts,forces}=detail;
    const at=k=>parts.find(p=>p.key===k);
    const gap=(a,b)=>(cycle.indexOf(at(b).element)-cycle.indexOf(at(a).element)+5)%5;
    assert.equal(summary.length,2);
    for(const key of ['bodyParty','useParty','sharedParty','drain']) assert.deepEqual(mediation[key],forces[key]);
    assert.deepEqual(mediation.chains.map(x=>[x.source,x.affected]),forces.chains.map(x=>[x.source,x.affected]));
    for(const link of [...mediation.chains,...mediation.bridges]) {
      const {source,affected,path,delayed,condition}=link;
      assert.ok(stage[source]>=stage[affected]);
      assert.equal(delayed,stage[source]>stage[affected]);
      assert.ok(condition);
      if (delayed) assert.match(link.scope,/不能倒推/);
      seen.add(delayed?'later':'together');
      if (path) {
        const [a,b,c]=path;
        assert.equal(b,source);
        assert.deepEqual(new Set([a,c]),new Set(['body',affected]));
        assert.deepEqual([gap(a,c),gap(a,b),gap(b,c)],[2,1,1]);
        seen.add('bridge:'+at(affected).relation);
      } else {
        assert.equal(gap(source,affected),2);
        seen.add('control:'+at(affected).relation);
      }
    }
    const start=inspect(chart,{},focus('opening')).mediation;
    assert.ok([...start.chains,...start.bridges].every(x=>!x.inFocus));
    const deadline=inspect(chart,{},focus('deadline')).mediation;
    assert.ok([...deadline.chains,...deadline.bridges].every(x=>x.source!=='end'||!x.inFocus));
  }
  assert.deepEqual(seen,new Set(['later','together','bridge:克体','bridge:体克','control:生体','control:克体']));
});

test('同一制约链随制方强弱改变；不以日时加权、倒推或改盘',()=>{
  // 原体坎水，艮土克水，变用巽木制土，后见而非开局解除。
  const chart=E.structure(6,7,2);
  const season=s=>inspect(chart,{season:s}).mediation.chains.find(c=>c.source==='end'&&c.affected==='use');
  assert.equal(season('春').delayed,true);
  assert.match(season('春').condition,/制方较强/);
  assert.match(season('季土').condition,/制方偏弱/);
  const withClock={...chart,clock:E.clockAt('2026-04-21T09:00')};
  const snapshot=JSON.stringify(withClock);
  const normal=inspect(withClock,{season:'春'});
  const daily=inspect(withClock,{season:'春',dayBranch:'酉'});
  assert.deepEqual(normal.mediation,daily.mediation);
  assert.deepEqual(normal.timing,daily.timing);
  assert.equal(normal.strength.day,null);
  assert.equal(daily.strength.day,'酉');
  assert.equal(JSON.stringify(withClock),snapshot);
  assert.doesNotMatch(JSON.stringify(daily),/"(?:score|weight|probability|date|dayPillar)":/);
});

test('应期只列同法可用线索；按事件取单位，不用后天卦数排日期',()=>{
  const at='2026-12-21T09:00';
  for(const chart of [E.byNumbers([6,3,5],at),E.byCharacter('梅',at)]) {
    const {timing}=inspect(chart);
    assert.equal(timing.school,'先天数起');
    assert.match(timing.numbers.use,/不换算/);
    assert.match(timing.rule,/后天.*动静/);
    assert.ok(timing.candidates.length);
    assert.equal(new Set(timing.candidates.map(c=>c.element)).size,timing.candidates.length);
    assert.doesNotMatch(JSON.stringify(timing),/\d{4}-\d{2}-\d{2}/);
    const seat=inspect(chart,{},focus('during','seat')).timing;
    assert.match(seat.unit,/上下客/);
    assert.deepEqual(seat.candidates,[]);
    assert.deepEqual(inspect(chart,{},focus('opening')).timing.candidates,[]);
    assert.deepEqual(inspect(chart,{monthBranch:'unknown'}).timing.candidates,[]);
    assert.deepEqual(assess(chart,null,null),{});
  }
  const water=inspect(E.byNumbers([6,3,5],at)).timing.candidates;
  assert.deepEqual(water.find(c=>c.element==='水').monthBranches,['亥','子']);
  assert.deepEqual(water.find(c=>c.element==='土').roles,['use','upper','lower']);
});
