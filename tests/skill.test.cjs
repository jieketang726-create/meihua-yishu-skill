'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dir = path.resolve(__dirname, '../skills/meihua-yishu');
const E = require(path.join(dir,'scripts/engine.cjs'));
const K = require(path.join(dir,'scripts/knowledge.cjs'));
const { cli, calculate, lineName } = require(path.join(dir,'scripts/meihua.cjs'));
const { table } = require('../tools/charts.cjs');
const data = name => require(path.join(dir, 'references/data', name + '.json'));
const cases = data('cases');
const fixtures = data('fixtures');
const { entries } = data('rules');
const { sources } = data('sources');
const { locators } = data('locators');
const ids = r => r.references.map(e => e.id);
const five = ['base','mutual','changed','opposite','reversed'];

test('全部 64 卦、384 盘逐爻验证，原体不随互变改变', () => {
  const seen = new Map();
  const names = new Set();
  const bits = ['111','110','101','100','011','010','001','000'];
  const cycle = '木火土金水';
  const relation = (ti, other) => ['比和','体生','体克','克体','生体'][
    (cycle.indexOf(other)-cycle.indexOf(ti)+5)%5];
  for (let u=1; u<=8; u++) for (let l=1; l<=8; l++) for (let n=1; n<=6; n++) {
    const c = E.structure(u,l,n);
    const raw = bits[l-1]+bits[u-1];
    assert.equal(c.base.lines.join(''),raw);
    assert.equal(c.ti.number, n<=3 ? u : l);
    assert.equal(c.yong.number, n<=3 ? l : u);
    assert.equal(c.relation.replace('用',''),relation(c.ti.element,c.yong.element));
    const changed = [...raw].map((b,i) => i===n-1 ? 1-Number(b) : Number(b));
    assert.deepEqual(c.changed.lines,changed);
    const useChanged = u===l && [1,8].includes(u);
    assert.equal(c.mutualSource,useChanged?'changed':'base');
    const from = useChanged ? changed : [...raw].map(Number);
    assert.deepEqual(c.mutual.lines,[from[1],from[2],from[3],from[2],from[3],from[4]]);
    assert.deepEqual(c.opposite.lines,c.base.lines.map(x=>1-x));
    assert.deepEqual(c.reversed.lines,[...c.base.lines].reverse());
    for (const key of ['opposite','reversed']) {
      assert.deepEqual(E.structure(c[key].upper,c[key].lower,n)[key],c.base);
    }
    const reverse = E.structure(c.changed.upper,c.changed.lower,n);
    assert.deepEqual(reverse.changed,c.base);
    for (const r of K.relations(c)) {
      assert.equal(r.relationToOriginalBody,relation(c.ti.element,r.element));
    }
    if (seen.has(c.base.number)) assert.equal(seen.get(c.base.number),raw);
    seen.set(c.base.number,raw);
    names.add(c.base.name);
  }
  assert.equal(names.size,64);
  assert.deepEqual([...seen.keys()].sort((a,b)=>a-b),Array.from({length:64},(_,i)=>i+1));
  assert.equal(table().trimEnd().split('\n').length,385);
  assert.equal(fs.readFileSync(path.join(dir,'references/data/charts.csv'),'utf8'),table());
});

test('三数与一字按时辰取爻，逐一核对五卦及体用', () => {
  assert.equal(fixtures.version,E.VERSION);
  for (const {id,input,at,sums,hourBranch,movingLine,names,relation} of fixtures.examples) {
    const c=Array.isArray(input) ? calculate('numbers',input.map(String),at) : calculate('character',[input],at);
    assert.equal(c.clock.hourBranch,hourBranch,id);
    assert.equal(c.clock.beijing,at,id);
    assert.deepEqual(c.sums,sums,id);
    assert.equal(c.movingLine,movingLine,id);
    assert.equal(c.relation,relation,id);
    assert.deepEqual(five.map(k=>c[k].name),names,id);
  }
  assert.deepEqual(calculate('numbers',['６、３、５'],'2026-12-21T09:00').sums,[6,8,20]);
  assert.equal(E.byNumbers([999999999999,999999999999,999999999999],'2026-12-21T21:00').movingLine,3);
  assert.equal(lineName(0,0),'初六');
  assert.equal(lineName(2,1),'九三');
  assert.equal(lineName(5,1),'上九');
});

test('一天 1440 分钟，时辰界点和两种入口同刻一致，时辰只影响动爻', () => {
  const branches='子丑丑寅寅卯卯辰辰巳巳午午未未申申酉酉戌戌亥亥子';
  const baseline=E.byNumbers([4,3,4],'2026-12-21T00:00');
  for(let i=0;i<1440;i++) {
    const hour=Math.floor(i/60);
    const at=`2026-12-21T${String(hour).padStart(2,'0')}:${String(i%60).padStart(2,'0')}`;
    const c=E.byNumbers([4,3,4],at);
    assert.equal(c.clock.branch,branches[hour]);
    assert.equal(c.clock.hourBranch,'子丑寅卯辰巳午未申酉戌亥'.indexOf(c.clock.branch)+1);
    assert.equal(c.movingLine,(11+c.clock.hourBranch)%6 || 6);
    assert.deepEqual(c.base,baseline.base);
    if (i%60===0 || i%60===59) {
      const word=E.byCharacter('梅',at);
      for (const k of five) assert.deepEqual(c[k],word[k]);
    }
  }
  assert.equal(E.clockAt(new Date('2026-12-21T15:00Z')).branch,'子');
  assert.equal(E.clockAt(new Date('2026-12-21T17:00Z')).branch,'丑');
  assert.ok(E.byCharacter('梅').clock.beijing);
});

test('分画表逐行检查，简繁、包围结构、交叠和一笔字', () => {
  const rows=fs.readFileSync(path.join(dir,'references/data/characters.tsv'),'utf8').trimEnd().split('\n').slice(1);
  assert.equal(rows.length,82676);
  const seen=new Set();
  for(const row of rows) {
    const [g,layout,a,b,total]=row.split('\t');
    assert.match(g,/^\p{Unified_Ideograph}$/u);
    assert.ok(['左右','上下','外内','上中下','左中右'].includes(layout));
    assert.ok(Number(a)>0 && Number(b)>0 && Number(a)+Number(b)===Number(total));
    assert.equal(seen.has(g),false);
    seen.add(g);
  }
  assert.equal(E.glyphInfo('對').total,14);
  assert.equal(E.glyphInfo('对').total,5);
  assert.equal(E.glyphInfo('国').layout,'外内');
  assert.equal(E.glyphInfo('安').layout,'上下');
  assert.equal(E.glyphInfo('爱').layout,'上中下');
  for (const word of ['','一','木','速成','A','🌸','0']) assert.throws(()=>E.byCharacter(word));
});

test('古例按原始输入离线复算，不混入新起卦方式', () => {
  for (const f of cases.cases) {
    const x=f.input;
    const first=x.year_branch+x.month+x.day;
    const sums=f.method==='lunar-components' ? [first,first+x.hour_branch] :
      [x.upper_count,x.lower_count,x.upper_count+x.lower_count+x.hour_branch];
    const c=E.structure(sums[0]%8||8,sums[1]%8||8,sums.at(-1)%6||6);
    assert.deepEqual({sums,upper:c.base.upper,lower:c.base.lower,moving_line:c.movingLine,
      base:c.base.name,changed:c.changed.name,mutual_upper:c.mutual.upper,mutual_lower:c.mutual.lower,
      ti:c.ti.name,yong:c.yong.name,relation:c.relation},f.expected);
  }
});

test('新起卦只允许三数或一字，错误输入不会自动起卦', () => {
  for (const input of ['numbers 1','numbers 1 2','numbers 1 0 3','numbers -2 3 1','numbers 1.5 6 2',
    'numbers 1 2 1e2','numbers 1000000000000 6 5','numbers 1 2 3 4','numbers 123','character 一',
    'character 梅花','character 梅 花','chart 乾 坤 1','time 2026-01-01T22:00','now','example JZ-C03',
    'character 梅 --at 2026-02-29T00:00','numbers 1 2 3 --at 2025-07-31T24:00','bad']) {
    assert.throws(()=>cli(input.split(' ')),input);
  }
  assert.throws(()=>E.byNumbers([1,2]));
  assert.throws(()=>E.byNumbers([1,2,3.5]));
  assert.throws(()=>E.structure(1,1,7));
});

test('书目、图像定位、摘要、案例引用互相对应', () => {
  assert.deepEqual([sources.length,entries.length,locators.length],[18,58,79]);
  for (const list of [sources,entries,locators,cases.cases]) assert.equal(new Set(list.map(x=>x.id)).size,list.length);
  const catalog = new Map(sources.map(s=>[s.id,s]));
  const valid = (key,c) => {
    assert.ok(Number.isInteger(c.pdf_page) && c.pdf_page>0 && c.pdf_page<=catalog.get(key).pdf_pages);
    assert.ok(typeof c.printed_page==='string' && c.printed_page.length>0);
  };
  for (const row of entries) {
    assert.ok(row.citations.length && row.conditions.length && row.summary.trim());
    assert.ok(catalog.get(row.source_id).rule_ids.includes(row.id));
    row.citations.forEach(c=>valid(row.source_id,c));
    assert.ok(K.cite(row).includes(row.section));
  }
  for (const page of locators) {
    valid(page.source_id,page);
    assert.ok(!('text' in page));
    for (const key of page.supports) {
      const e = entries.find(r=>r.id===key);
      assert.equal(e.source_id,page.source_id);
      assert.ok(e.citations.some(c=>c.pdf_page===page.pdf_page && c.printed_page===page.printed_page));
    }
  }
  for (const c of cases.cases) valid(cases.source_id,c.citation);
  assert.equal(entries.filter(K.active).length,44);
  assert.equal(entries.filter(r=>r.status==='image_checked').length,55);
  for (const id of ['JZ-009','JZ-P01','JZ-P02','XL-C01','TJ-001','TS-C01']) {
    assert.equal(K.lookup(id)[0].eligible,false);
  }
  const xl = entries.find(e=>e.id==='XL-004');
  assert.equal(K.active({...xl,use:'reading'}),false);
  for (const patch of [{id:'XL-005'},{method:'other'},{source_layer:'translation'},{status:'needs_review'}]) {
    assert.equal(K.active({...xl,...patch}),false);
  }
});

test('原问、交易、计划、天气背景和高风险的分流', () => {
  const scenarios = [
    ['未来五小时会下雨吗','weather'],['明天會轉晴嗎','weather'],['几点停雨','weather'],
    ['今晚能抢到这件衣服吗','transaction'],['今天能买到雨伞吗','transaction'],
    ['这个项目能如期交付吗','planning'],['我申请的材料本周能批吗','planning'],
    ['今晚下雨会不会影响摆摊','general'],['考试能通过吗','recognition'],
    ['下雨还可以买到票吗','transaction'],['明天会下雨，要不要带伞','general'],
    ['投资买入股票能获利吗','sensitive'],['这次手术能成功吗','sensitive']
  ];
  for (const [q,t] of scenarios) assert.equal(K.route(q).topic,t,q);
  assert.equal(K.route('下雨会不会影响摆摊').weatherContext,true);
  assert.equal(K.route('计划停药','planning').topic,'sensitive');
  assert.equal(K.route('我想抢到票','transaction').topic,'transaction');
});

test('天气只看六象。专题、计算和选用范围互不混用', () => {
  const c=E.byNumbers([1,1,8],'2026-12-21T07:30');
  const w=K.evidence(c,'未来五小时会下雨吗');
  assert.deepEqual(w.images.map(i=>i.trigram),['乾','乾','巽','离','乾','兑']);
  assert.deepEqual(ids(w),['JZ-012','JZ-013','JZ-014','JZ-015','JZ-016','JZ-008','JZ-001','JZ-019','JZ-018']);
  assert.equal(w.relations.length,0);
  const allUsed=new Set();
  for (const t of ['transaction','planning','general','sensitive','weather','recognition','lost','meeting','marriage','travel']) {
    const r=K.evidence(c,'体党 生体 先天 外应 事理',t);
    assert.equal(r.sourceStatus,'available');
    assert.equal(ids(r).includes('XL-004'),false);
    assert.equal(r.study?.notes.some(n=>n.id==='LF-043')??false,t==='transaction');
    assert.equal(ids(r).includes('XL-003'),t==='planning');
    assert.equal(ids(r).includes('JZ-013'),t==='weather');
    assert.equal(r.relations.length,['sensitive','weather'].includes(t)?0:4);
    assert.equal(ids(r).includes('JZ-009'),false);
    ids(r).forEach(id=>allUsed.add(id));
  }
  for(const g of ['梅','安']) ids(K.evidence(E.byCharacter(g))).forEach(id=>allUsed.add(id));
  for(let u=1;u<=8;u++) for(let l=1;l<=8;l++){
    const chart=E.structure(u,l,3);
    const reading=K.evidence(chart);
    ids(reading).forEach(id=>allUsed.add(id));
    const notes=reading.analysis.contextPrompts;
    assert.deepEqual(notes.map(n=>n.name),five.map(k=>chart[k].name));
  }
  assert.deepEqual([...allUsed].sort(),entries.filter(K.active).map(e=>e.id).sort());
});

test('新场景按原问识别目标，已说明的事实不重复问',()=>{
  const cases=[
    ['面试后今晚会有回复吗','general','reply'],
    ['已经买到票，多久会发货','general','deadline'],
    ['候补今晚能转正吗','general','slot'],
    ['云存档还能恢复吗','general','recovery'],
    ['内测白名单有我吗','general','slot'],
    ['联名项目周五前能交付吗','planning','deadline'],
    ['选蓝队还是红队','general','choice'],
    ['为什么联机一直掉线','general','cause'],
    ['接下来趋势怎么样','general','trend'],
    ['渲染队列能不能跑完','general','result'],
    ['怎么样','general','unclear'],
    ['手术后能恢复吗','sensitive',undefined],
    ['出发前会下雨吗','weather',undefined]
  ];
  const chart=E.byNumbers([6,3,5],'2026-12-21T09:00');
  for(const [q,t,g] of cases) {
    const r=K.evidence(chart,q);
    assert.equal(r.topic,t,q);
    assert.equal(r.context?.goal,g,q);
    if (t==='general') {
      assert.ok(r.analysis.signals.length>0);
      assert.ok(ids(r).includes('LY-002'));
    }
  }
  for(const q of ['首轮能否抢到裙子','本周能拿到最终录用吗','今晚能按时到达吗','几点前能收到通知','明天有雨吗']) {
    assert.equal(K.evidence(chart,q).analysis.clarifier,null,q);
  }
  assert.equal(K.evidence(chart,'新题','unknown').topic,'general');
  assert.equal(K.evidence(chart,'','general','recovery').context.goal,'recovery');
});

test('即使摘要丢失仍能排盘并按通则解释，不伪造引文',t=>{
  const os=require('node:os');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'meihua-test-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const scripts=path.join(temp,'scripts');
  fs.mkdirSync(scripts);
  for (const filename of fs.readdirSync(path.join(dir,'scripts')).filter(f=>f.endsWith('.cjs'))) {
    fs.copyFileSync(path.join(dir,'scripts',filename),path.join(scripts,filename));
  }
  const result=spawnSync(process.execPath,[path.join(scripts,'meihua.cjs'),'numbers','6','3','5',
    '--topic','general','--intent','slot','--json'],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const out=JSON.parse(result.stdout);
  assert.equal(out.chart.base.name,'水地比');
  assert.equal(out.reading.sourceStatus,'partial');
  assert.deepEqual(out.reading.references,[]);
  assert.ok(out.reading.analysis.signals.length>0);
  assert.equal(out.reading.context.goal,'slot');
});

test('从外部目录执行命令，敏感问题不写进输出，输入错误返回非零', () => {
  const run = (...args)=>spawnSync(process.execPath,[path.join(dir,'scripts/meihua.cjs'),...args],
    {cwd:__dirname,encoding:'utf8'});
  const q = '我想买到薄荷色外套';
  const result=run('numbers','6','3','5','--json','--question',q);
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).reading.topic,'transaction');
  assert.ok(!result.stdout.includes(q));
  assert.match(run('numbers','1','1','8','--topic','weather','--details').stdout,/JZ-012/);
  assert.equal(run('numbers','6','8').status,2);
  assert.equal(JSON.parse(run('sources','--json').stdout).length,18);
  assert.match(run('lookup','XL-C01').stdout,/待核/);
  assert.equal(fs.readFileSync(path.resolve(dir,'LICENSE'),'utf8'),fs.readFileSync(path.join(dir,'../../LICENSE'),'utf8'));
});
