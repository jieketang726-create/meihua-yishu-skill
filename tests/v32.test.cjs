'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const load=id=>require('../skills/meihua-yishu/scripts/'+id+'.cjs');
const E=load('engine');
const {visual,svg}=load('diagram');
const {evidence}=load('knowledge');
const {cli}=load('meihua');
const at='2026-12-30T17:18';
const chart=E.byCharacter('梅',at);
const read=(text,opts={},intent,topic)=>evidence(chart,text,topic,intent,opts);
const keys=['base','mutual','changed','opposite','reversed'];
const charts=function*() {
  for(let a=1;a<=8;a++) for(let b=1;b<=8;b++) for(let m=1;m<=6;m++) yield E.structure(a,b,m);
};

test('384 盘逐行核对全形、图序与本变唯一差异，错综重名仍保留五列',()=>{
  let count=0;
  for(const c of charts()){
    const v=visual(c), rows=v.text.split('\n').slice(1);
    assert.deepEqual(v.columns,keys);
    assert.deepEqual(v.rows.map(r=>r.position),[6,5,4,3,2,1]);
    assert.equal(rows.length,6);
    assert.equal(v.rows.filter(r=>r.moving).length,1);
    v.rows.forEach(({position:p,moving,bits,baseName},i)=>{
      assert.equal(moving,p===c.movingLine);
      assert.equal(baseName,E.lineName(p-1,c.base.lines[p-1]));
      assert.equal(bits[0]!==bits[2],moving);
      assert.equal(bits,keys.map(k=>c[k].lines[p-1]).join(''));
      assert.equal(rows[i].length,36);
      assert.equal(rows[i][1],moving?'>':' ');
      keys.forEach((k,j)=>{
        assert.equal(rows[i].slice(3+7*j,8+7*j),c[k].lines[p-1]?'━━━━━':'━━ ━━');
      });
    });
    assert.ok(v.caption.includes(c.movingName+'动'));
    count++;
  }
  assert.equal(count,384);
});

test('图形输出沿用已核盘、无原问和外链、兼容 Markdown 表，参数互斥',()=>{
  const args=['existing','乾','九三','--mutual','乾','--question','合成的测试说明'];
  const obj=JSON.parse(cli([...args,'--json','--compact']));
  assert.equal(obj.chart.mutualSource,'base');
  assert.equal(obj.chart.clock,null);
  assert.ok(cli([...args,'--diagram']).includes(obj.visual.text));
  assert.ok(cli(args).includes(obj.visual.text));
  assert.match(obj.table,/九三 \| ━━━━━ ◀/);
  const image=cli([...args,'--svg']);
  assert.match(image,/<title id="title">.*互·乾为天.*九三动，阳变阴<\/title>/);
  assert.match(image,/本卦取互/);
  assert.doesNotMatch(image,/合成的测试说明|<script|<image|href=/);
  assert.throws(()=>cli([...args,'--svg','--json']));
  assert.throws(()=>cli([...args,'--diagram','--details']));
  assert.throws(()=>cli(['existing','乾','九三','--changed','坤','--svg']));
});

test('SVG 逐盘重建 30 个位置，只用朱色标出本变的对应行',()=>{
  for(const c of charts()){
    const doc=svg(c);
    const bars=[...doc.matchAll(/<rect x="(\d+)" y="(\d+)" width="(102|42)" height="12" rx="1" fill="([^"]+)"/g)];
    let seen=0;
    for(const [col,key] of keys.entries()) for(const [idx,line] of c[key].lines.entries()){
      const x=150+150*col, y=170+32*(5-idx)+(idx<3?6:0)-6;
      const found=bars.filter(([,a,b])=>Math.abs(+a-x)<60 && +b===y);
      assert.deepEqual(found.map(([,a,,w])=>[+a,+w]),line?[[x-51,102]]:[[x-51,42],[x+9,42]]);
      for(const bar of found){
        assert.equal(bar[4]==='#af3b28',(col===0 || col===2)&&c.movingLine===idx+1);
        seen++;
      }
    }
    assert.equal(bars.length,seen);
  }
});

test('新卦两种输入，已有盘两种方向，所有接口展示同一张盘',()=>{
  for (const args of [['numbers','5','2','1'],['character','梅'],['existing','雷火丰','初九'],['existing','坤','--changed','地雷复']]){
    const input=[...args,'--at',at];
    const out=JSON.parse(cli([...input,'--json']));
    assert.ok(cli([...input,'--diagram']).startsWith(out.visual.caption+'\n'+out.visual.text));
    assert.equal(cli([...input,'--svg']),svg(out.chart));
    assert.deepEqual(JSON.parse(cli([...input,'--compact','--json'])).visual,out.visual);
    assert.equal(out.chart.method==='existing',args[0]==='existing');
  }
});

test('全盘射覆不走成败逻辑，保留真实爻画、上下互、原体和来源',()=>{
  for(const c of charts()) for(const q of ['猜猜我晚餐吃的是什么','猜我吃的是什么']){
    const r=evidence(c,q);
    assert.equal(r.scope,'imagery');
    assert.equal(r.context.goal,'identify');
    assert.equal(r.context.deadlineRelevant,false);
    assert.equal(r.context.window,'unspecified');
    assert.equal(r.detail,null);
    assert.equal(r.ruling,null);
    assert.equal(r.domain,null);
    assert.equal(r.analysis.clarifier,null);
    assert.equal(r.analysis.questionsLeft,0);
    assert.deepEqual(r.analysis.contextPrompts,[]);
    assert.equal(r.classic.base.line.name,c.movingName);
    assert.ok(['JZ-008','JZ-011'].every(id=>r.references.some(ref=>ref.id===id)));
    assert.equal(r.imagery.parts[0].name,c.ti.name);
    for(const role of ['base','mutual','changed']){
      const view=r.imagery[role];
      assert.equal(view.upper,E.trigrams[c[role].upper-1].name);
      assert.equal(view.lower,E.trigrams[c[role].lower-1].name);
      assert.equal(view.topDown,[...c[role].lines].reverse().map(v=>v?'连':'断').join(''));
    }
  }
});

test('同一物品问形状、位置、能否与时间分开，直断和轮次生效',()=>{
  for(const q of ['猜我手里是什么','我桌上扣着的是什么','射覆，猜这个的用途','猜我盒子里面装了啥','晚餐吃了什么']){
    assert.equal(read(q).context.goal,'identify',q);
  }
  assert.equal(read('试试猜谜',{},'identify').context.goal,'identify');
  for(const q of ['丢失的小夹子在哪里','小夹子丢了，往哪里找','我的剪刀落在哪里','手机丢了，我只问位置','我把雨伞放哪儿了','我钱包掉了，在哪能找到？']){
    const r=read(q);
    assert.equal(r.topic,'lost');
    assert.equal(r.imagery.mode,'locate');
    assert.equal(r.ruling,null);
    assert.match(r.analysis.clarifier,/最后一次/);
    assert.ok(r.references.some(e=>e.id==='LY-007'));
    for (const opts of [{place:'甲区'},{direct:true},{rounds:2}]) assert.equal(read(q,opts).analysis.clarifier,null);
  }
  assert.equal(read('钥匙在哪',{},'locate').topic,'lost');
  assert.equal(read('夹子丢了，最后在书房看到，现在在哪里').analysis.clarifier,null);
  assert.equal(read('夹子丢了，能找回来吗').context.goal,'result');
  assert.equal(read('夹子丢了，什么时候能找回来').context.goal,'deadline');
  assert.ok(read('夹子丢了，能找回来吗').ruling);
  assert.ok(read('晚饭之前能拿到通知吗').ruling);
  assert.equal(read('下班以后能抢到盒子吗').topic,'transaction');
  assert.throws(()=>read('',{window:'deadline'},'locate'));
});

test('天时仍按六象。风险优先于射覆、指定人事和追问',()=>{
  for(const q of ['已经喝了两杯白酒，能开车吗','高速上困得睁不开眼，可以继续开吗','可以开车过积水隧道吗','要不要把药停了','喝酒后还能骑自行车吗']){
    const r=read(q,{},'identify','general');
    assert.equal(r.topic,'sensitive',q);
    assert.equal(r.imagery,null);
    assert.equal(r.ruling,null);
    assert.equal(r.analysis.questionsLeft,0);
  }
  for (const [q,t,s] of [
    ['明天雨大吗','amount','unknown'],['不问多久，只问明天雨大吗','amount','unknown'],
    ['我只问明天会不会停，已经下了三天雨','stop','prolonged'],
    ['雨停了，今晚还会继续下吗','rain','dry'],['这场雨已经持续了三天，明天会停雨吗','stop','prolonged'],
    ['已下三天雨，明天会停吗？只问会不会停，不问会不会晴','stop','prolonged'],
    ['现在下着雨，一个小时后能停吗','stop','ongoing']
  ]){
    const r=read(q);
    assert.equal(r.topic,'weather',q);
    assert.deepEqual([r.weather.target,r.weather.state],[t,s],q);
    assert.equal(r.images.length,6);
    assert.equal(r.ruling,null);
    assert.equal(r.imagery.mode,'weather');
  }
});

test('区分否定目标、改问时间、已知取消、地点与乘车路径',()=>{
  for (const q of ['我在甲市，问乙市会不会下雨，只问明天','我在甲市，乙市明天会下雨吗，不问甲市']){
    assert.equal(read(q).event.place.label,'乙市');
  }
  assert.equal(read('下周二前能收到录取通知吗？我不问最终入职。').context.goal,'reply');
  assert.equal(read('我找不到工作，面试会过吗').domain.stage,'interview');
  assert.equal(read('求职面试这轮能过吗，不问是否入职').domain.stage,'interview');
  assert.equal(read('求职能否拿到录用通知书，不是问最终能否到岗').domain.stage,'offer');
  const a=read('这个月能评上奖学金吗，不问哪天到账');
  assert.equal(a.event.payout,false);
  assert.equal(a.topic,'recognition');
  assert.equal(read('这场比赛已正式取消，我会不会夺冠').event.condition,'closed');
  assert.equal(read('这场比赛没有正式取消，我能赢吗').event.condition,'open');
  assert.equal(read('如果这场比赛正式取消，能退钱吗').event.condition,'hypothesis');
  assert.equal(read('第一班地铁能坐到吗，不算下一班').event.path,'first');
  assert.equal(read('我不会等下一班，这趟地铁有座吗').event.path,'onboard');
  assert.equal(read('地铁到站前能坐下就行，不要求上车就有座').context.window,'during');
});

test('跨年、跨日、周内范围及问事期限不改起卦时辰',()=>{
  const saved=JSON.stringify(chart);
  assert.equal(read('下个月15日之前能到账吗').event.time.date,'2027-01-15');
  assert.equal(read('下个月15日之前能到账吗').event.time.end,null);
  assert.equal(read('下个月15日上午9点前有回复吗').event.time.end,'2027-01-15T09:00+08:00');
  assert.equal(read('明晚12点之前能到账吗').event.time.end,'2027-01-01T00:00+08:00');
  const span=read('下周一到周三有雨吗').event.time;
  assert.deepEqual([span.start,span.end],['2027-01-04T00:00+08:00','2027-01-07T00:00+08:00']);
  assert.equal(read('我明天考试，今天能不能收到报名邮件').event.time.end,'2026-12-31T00:00+08:00');
  assert.equal(saved,JSON.stringify(chart));
});

test('文档里的五卦图直接取自可重现的示例',()=>{
  const sample=fs.readFileSync(path.join(__dirname,'../docs/five-hexagrams.svg'),'utf8');
  assert.equal(sample.trim(),cli(['existing','雷火丰','初九','--svg']));
});
