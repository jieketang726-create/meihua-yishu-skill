'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const dir=path.resolve(__dirname,'../skills/meihua-yishu/scripts');
const E=require(path.join(dir,'engine.cjs'));
const {cli}=require(path.join(dir,'meihua.cjs'));
const {existing,resolveHex}=require(path.join(dir,'existing.cjs'));
const {verse}=require(path.join(dir,'classic.cjs'));
const json=(...args)=>JSON.parse(cli(['existing',...args,'--json','--compact']));

test('全部 384 盘按卦名、卦符、六爻、反推、体用和五卦来回核对',()=>{
  for(let u=1;u<=8;u++) for(let l=1;l<=8;l++) for(let m=1;m<=6;m++) {
    const a=E.structure(u,l,m);
    const raw={base:a.base.name,upper:u,lower:E.trigrams[l-1].name,lines:a.base.lines.join(''),
      changed:a.changed.name,mutual:a.mutual.name,opposite:a.opposite.name,reversed:a.reversed.name,
      source:'screenshot',body:a.tiPosition,use:m<=3?'下':'上'};
    const b=existing(raw), c=existing(b.input);
    assert.equal(b.movingLine,m);
    assert.equal(b.verification.inferredMoving,true);
    assert.deepEqual(b.verification.derived,[]);
    assert.equal(c.verification.inferredMoving,false);
    for(const k of ['base','changed','mutual','opposite','reversed','ti','yong','tiPosition','relation','movingName']) {
      assert.deepEqual(b[k],a[k]); assert.deepEqual(c[k],a[k]);
    }
    assert.equal(resolveHex(verse(a.base.number,m).name).number,a.base.number);
    assert.equal(existing({base:String.fromCodePoint(0x4dbf+a.base.number),moving:m}).changed.name,a.changed.name);
    assert.deepEqual(existing({base:a.base.number,moving:m}).base,a.base);
  }
});

test('原盘与报数完全隔离；缺时钟不补，原时刻只改变背景',()=>{
  const a=json('雷火豐','初九','--changed','雷山小過','--source','screenshot');
  const b=json('巽為風','--changed','風水渙','--day-branch','子','--month-branch','子','--question','一志愿能否拟录取');
  assert.deepEqual([a.chart.movingLine,b.chart.movingLine],[1,3]);
  assert.equal(a.chart.clock,null); assert.equal(a.reading.detail.season.month.status,'unavailable');
  assert.equal(b.reading.domain.stage,'first-provisional');
  assert.equal(b.reading.detail.strength.states[0].phase,'相');
  assert.equal(b.reading.detail.strength.states.at(-1).phase,'旺');
  assert.equal(b.reading.classic.base.line.name,'九三');
  assert.match(b.reading.classic.base.line.text,/頻巽/);
  assert.equal(b.reading.classic.changed.line,undefined);
  assert.deepEqual(b.reading.ruling.contrary,['upper','lower']);
  assert.ok(!b.reading.references.includes('JZ-019'));
  for (const at of ['2026-12-16T20:11','2026-07-11T00:00']) {
    const x=json('--upper','巽','--lower','风','--moving','3','--at',at);
    assert.equal(x.chart.version,'meijian-existing-v1');
    assert.deepEqual(x.chart.changed,b.chart.changed);
    assert.equal(x.chart.sums,undefined);
    assert.equal(x.chart.clock.beijing,at);
  }
  assert.equal(E.byNumbers([4,5,6],'2026-12-15T21:52').movingLine,3);
  assert.equal(E.byNumbers([5,6,7],'2026-12-16T20:11').movingLine,5);
  assert.equal(json('--lines','阴阳阳阴阳阳','--changed','涣').chart.movingName,'九三');
});

test('静卦、多动、错误阴阳、互错综冲突及混用取法均停止，不猜盘',()=>{
  for (const bad of [[],['巽'],['巽','六三'],['巽','九五','--changed','涣'],['巽','--changed','巽'],
    ['巽','--changed','震'],['巽','九三','--body','下'],['巽','九三','--use','上'],
    ['巽','九三','--mutual','乾'],['丰','初九','--opposite','丰'],['丰','1','--reversed','丰'],
    ['巽','3','--lines','111111'],['巽','3','--upper','巽'],['巽','1','--moving','3'],
    ['巽','3','--source','web'],['巽','3','--day-branch','甲子'],['巽','3','--at','2026-02-29T00:00'],
    ['巽','3','--body','上','--body','上'],['--lines','012110','--moving','2']]) {
    assert.throws(()=>json(...bad,'--direct'),bad.join(' '));
  }
  assert.throws(()=>cli(['numbers','6','3','5','--changed','涣']));
  assert.throws(()=>cli(['character','梅','--moving','2']));
  assert.throws(()=>existing({base:'巽',moving:3,numbers:567}));
  assert.equal(existing({base:'乾',moving:3,mutual:'乾'}).mutualSource,'base');
  assert.equal(existing({base:'乾',moving:3}).mutual.name,'风火家人');
});

test('标准输入接收识图结果，限制长度与字段，不回显原问或图片注记',()=>{
  const args=['existing','--stdin','--json','--question','不应回显此句'];
  const obs={observed:{base:'雷火丰',changed:'雷山小过',source:'screenshot'},movingName:'初九',note:'隐藏注记'};
  const text=cli(args,JSON.stringify(obs));
  assert.ok(!text.includes('隐藏注记') && !text.includes('不应回显此句'));
  assert.equal(JSON.parse(text).chart.movingLine,1);
  for(const input of ['{}','null','[1]','no',JSON.stringify({...obs,movingName:'九二'}),JSON.stringify({...obs,note:'字'.repeat(3000)})]) {
    assert.throws(()=>cli(args,input));
  }
  const proc=spawnSync(process.execPath,[path.join(dir,'meihua.cjs'),...args],{input:JSON.stringify(obs),encoding:'utf8'});
  assert.equal(proc.status,0,proc.stderr);
  assert.equal(JSON.parse(proc.stdout).chart.changed.name,'雷山小过');
});

test('取舍跟随原问的时段；无选项依据时不映射，天时和重大决定不套人事裁决',()=>{
  const read=(...flags)=>json('水地比','六二',...flags).reading;
  for (const [window,expected] of [['opening','resistance'],['during','support'],['continuous','resistance'],
      ['deadline','resistance'],['final','support'],['unspecified','undetermined']]) {
    const r=read('--window',window);
    assert.equal(r.ruling.orientation,expected,window);
    assert.ok(r.ruling.path.every(x=>['use','upper','lower','end'].includes(x.key)));
  }
  for (const i of ['choice','cause','trend','unclear']) assert.equal(read('--intent',i,'--window','final').ruling.orientation,'undetermined');
  for (const t of ['weather','sensitive']) {
    const r=read('--topic',t); assert.equal(r.ruling,null); assert.equal(r.classic,null);
  }
  const out=cli(['numbers','6','3','5','--at','2026-12-21T09:00','--window','final','--details']);
  assert.match(out,/应期候选/); assert.match(out,/彖：/);
});
