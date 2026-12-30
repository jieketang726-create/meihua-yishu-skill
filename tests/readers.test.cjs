'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const home=path.resolve(__dirname,'../skills/meihua-yishu');
const {cli}=require(path.join(home,'scripts/meihua.cjs'));
const R=require(path.join(home,'scripts/readers.cjs'));
const K=require(path.join(home,'scripts/knowledge.cjs'));
const {existing,resolveHex}=require(path.join(home,'scripts/existing.cjs'));
const {verse}=require(path.join(home,'scripts/classic.cjs'));
const E=require(path.join(home,'scripts/engine.cjs'));
const json=(...args)=>JSON.parse(cli([...args,'--json']));
const roles=['本卦','互卦','变卦','错卦','综卦'];
const keys=['base','mutual','changed','opposite','reversed'];

test('64 卦 · 384 动爻 · 五个角色与原盘一致，单动只见于本卦',()=>{
  const all=new Set(),checks=new Set();
  for(let number=1;number<=64;number++) {
    const h=resolveHex(number);
    const card=R.guide(h.name);
    assert.equal(card.symbol.codePointAt(0),0x4dbf+number);
    assert.equal(card.lines.length,6);
    assert.equal(card.structure,E.trigrams[h.upper-1].name+'上'+E.trigrams[h.lower-1].name+'下');
    assert.equal(card.classic.statement,verse(number,1).statement);
    assert.equal(card.classic.image,verse(number,1).image);
    assert.deepEqual(card.missing,[]);
    assert.match(card.analogyPage,/^1[5-7][左右]$/);
    for (const line of card.lines) {
      assert.ok(line.page>=card.page&&line.page<290);
      assert.deepEqual(line.classic,verse(number,line.position).line);
      assert.equal(line.name,line.classic.name);
      all.add(line.id);
      const chart=existing({base:h.name,moving:line.name});
      const r=K.evidence(chart,'这件事情能办妥吗？');
      const z=r.zhiji;
      const side=line.position<=3?'lower':'upper';
      assert.deepEqual(z.moving,card.zhiji.lines[line.position-1]);
      assert.equal(z.moving.name,line.name);
      checks.add(z.moving.check);
      assert.equal(z.turn.from,chart.yong.name);
      assert.equal(z.turn.to,E.trigrams[chart.changed[side]-1].name);
      assert.equal(z.turn.fixed,chart.ti.name);
      assert.equal(z.position.central,[2,5].includes(line.position));
      assert.equal(z.position.counterpart,card.lines[(line.position+2)%6].name);
      assert.deepEqual(r.learning.items.map(i=>i.role),roles);
      assert.deepEqual(r.learning.items.map(i=>i.key),keys);
      const seen=new Map();
      for (const c of r.learning.items) {
        assert.equal(c.name,chart[c.key].name);
        assert.equal(c.number,chart[c.key].number);
        assert.equal(c.duplicateOf,seen.get(c.number));
        if (!c.duplicateOf) seen.set(c.number,c.role);
        assert.ok(c.meaning&&c.distinguish&&c.analogy&&c.page&&c.imagePage);
        assert.ok(!('lines' in c));
        if (c.key==='base') {
          assert.equal(c.moving.name,chart.movingName);
          assert.equal(c.moving.id,line.id);
          assert.equal(c.moving.cue,line.cue);
        } else assert.ok(!('moving' in c));
      }
    }
  }
  assert.equal(all.size,384);
  assert.equal(checks.size,384);
});

test('五卦知识贯通原盘、报数、一字、简版、正文和明确只要结论',()=>{
  for(const start of [['existing','丰','初九'],['numbers','4','5','6','--at','2026-12-03T17:10'],['character','梅','--at','2026-12-03T17:10']]) {
    const ask=[...start,'--question','直断，我的奖学金本月能到账吗？'];
    const out=json(...ask);
    for(const flag of ['--brief','--compact']){
      const r=json(...ask,flag).reading;
      assert.deepEqual(r.learning,out.reading.learning);
      assert.deepEqual(r.zhiji,out.reading.zhiji);
      assert.equal(r.zhiji.contrast.key,'payment');
    }
    for(const extra of [[],['--brief'],['--details']]) {
      const rendered=cli([...ask,...extra]);
      for(const c of out.reading.learning.items) assert.ok(rendered.includes(c.role+' '+c.symbol+' '+c.name));
    }
    assert.equal(out.reading.learning.examples[0].id,'GL-015');
    assert.ok(!JSON.stringify(out.reading.learning).includes('持卡人'));
    assert.doesNotMatch(cli([...ask,'--diagram']),/对读|取象练习/);
    const quiet=json(...start,'--question','只要结论');
    assert.equal(quiet.reading.learning,null);
    assert.equal(quiet.reading.zhiji,null);
    assert.deepEqual(quiet.chart,out.chart);
  }
  assert.deepEqual(json('existing','丰','初九').reading.learning.items.map(i=>i.number),[55,28,62,59,56]);
  assert.equal(json('existing','乾','初九','--mutual','乾').reading.learning.items[1].duplicateOf,'本卦');
});
test('天时、辨物和重大决定仍各守范围，不把故例和错综当成额外定断',()=>{
  const common=['existing','水地比','六二','--compact'];
  for(const [q,opts,scope] of [
    ['现在会下雨吗',['--topic','weather'],'weather'],
    ['用药安全吗',['--topic','sensitive'],'structure'],
    ['盒子里是什么',['--intent','identify'],'imagery']
  ]) {
    const r=json(...common,...opts,'--question',q).reading;
    assert.equal(r.learning.scope,scope);
    if(scope==='structure') assert.equal(r.zhiji,null);
    else {
      assert.equal(r.zhiji.scope,scope);
      assert.ok(!r.zhiji.moving&&!r.zhiji.contrast&&!r.zhiji.position);
    }
    assert.equal(r.learning.items.length,5);
    assert.deepEqual(r.learning.examples,[]);
    if (scope!=='imagery') {
      assert.ok(r.learning.items.every(i=>!i.moving&&!i.analogy&&!i.distinguish));
      assert.equal(r.classic,null);
    }
    if (scope==='weather') assert.equal(r.images.length,6);
    assert.equal(r.ruling,null);
  }
  const r=json(...common,'--question','朋友迟到了，是路上堵车吗').reading;
  assert.equal(r.learning.examples[0].id,'GL-111');
  assert.ok(!r.learning.examples[0].feedback);
  assert.equal(json(...common,'--question','今天上车有座吗').reading.learning.examples.length,0);
});
test('能用异体、卦序、卦画、卦名查书和爻位，书页区分经解和意象',()=>{
  const f=json('guide','豐','初九');
  assert.deepEqual([f.page,f.imagePage,f.lines[0].page,f.analogyPage],[244,245,246,'17左']);
  assert.equal(f.lines[0].name,'初九');
  for(const key of ['丰','雷火豐','55','䷶']) assert.deepEqual(json('guide',key,'1'),f);
  assert.equal(json('guide','遯').number,33);
  assert.equal(json('guide','屯').lines.length,6);
  assert.equal(json('guide','坤').lines.length,6);
  assert.throws(()=>cli(['guide','乾','初六']),/爻名/);
  assert.throws(()=>cli(['guide','未济','7']),/爻名/);
  assert.throws(()=>cli(['guide','65']),/未识别/);
  assert.match(cli(['lookup','JJ-55-1']),/初九[\s\S]*246/);
  assert.match(cli(['lookup','GL-H55']),/信号灯[\s\S]*17左/);
  assert.equal(json('lookup','JJ-55')[0].eligible,false);
  assert.ok(json('lookup','JJ:246').some(x=>x.id==='JJ-55-1'));
  assert.ok(json('lookup','GL:17左').some(x=>x.id==='GL-H55'));
  assert.match(cli(['guide','蛊','--details']),/山下有風/);
});
test('卦例逐一核本变、反馈与缺页，六爻不造梅花单动盘',()=>{
  const list=json('examples'),stats=json('study').readers;
  assert.equal(list.length,145);
  assert.equal(stats.examples,142);
  assert.equal(stats.comparison,32);
  assert.equal(stats.pairs,72);
  assert.deepEqual(stats.missing,[]);
  assert.equal(stats.includesSourceTexts,false);
  const known=list.filter(e=>e.chart);
  assert.equal(known.length,72);
  for(const e of list) {
    assert.equal(e.status,[70,71].includes(e.number)?'missing':e.number===69?'fragment':'study');
    if (e.status!=='study') {assert.equal(e.chart,null); continue;}
    assert.ok(e.approach&&e.feedback&&e.lesson&&e.citation);
    assert.match(e.page,/^\d+[左右]$/);
    if (e.number>=114) {
      assert.match(e.method,/六爻/);
      assert.equal(e.chart,null);
    }
    if (e.chart) {
      const c=existing({base:e.chart.base,changed:e.chart.changed});
      assert.equal(e.chart.movingName,c.movingName);
      assert.equal(e.chart.movingLine,c.movingLine);
      for(const id of e.sameChart) assert.ok(list.find(x=>x.id===id).sameChart.includes(e.id));
    }
  }
  assert.deepEqual(json('examples','大过之咸').map(e=>e.number),[7,9]);
  assert.deepEqual(json('examples','水地比之坎为水').map(e=>e.number),[100,111]);
  assert.equal(json('examples','例5')[0].method,'复盘');
  assert.equal(json('case','GL-015')[0].number,15);
  assert.equal(json('lookup','GL-071')[0].eligible,false);
  assert.match(cli(['examples','69']),/残篇/);
  assert.match(cli(['examples','70']),/缺页/);
  assert.match(cli(['examples','71']),/缺页/);
  assert.equal(json('examples','GL-145')[0].page,'97左');
  assert.throws(()=>cli(['examples','146']),/范围/);
});
test('离线逐批读取，两组读本全覆盖且不混入原有九种的计数',()=>{
  const info=json('study');
  assert.equal(info.books.length,9);
  assert.equal(info.readers.books.length,2);
  for(const [series,total,pages] of [['JJ',64,16],['GL',145,15]]) {
    const items=[];
    for(let i=1;i<=pages;i++) {
      const r=json('learn',series+i);
      assert.equal(r.next,i<pages?series+(i+1):null);
      items.push(...r.entries.map(e=>e.number));
    }
    assert.deepEqual(items,Array.from({length:total},(_,i)=>i+1));
    assert.throws(()=>cli(['learn',series+(pages+1)]),/批次/);
  }
});
test('随包数据缺失或错行时不编出处，原来的排盘与判断仍工作',t=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'meijian-clean-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  fs.cpSync(home,folder,{recursive:true});
  const script=path.join(folder,'scripts/meihua.cjs');
  const read=()=>JSON.parse(execFileSync(process.execPath,[script,'existing','丰','初九','--json','--compact'],{encoding:'utf8'}));
  const baseline=read();
  const notes=path.join(folder,'references/data/zhiji.json');
  const checked=fs.readFileSync(notes);
  fs.appendFileSync(notes,' ');
  const incomplete=read();
  assert.deepEqual(incomplete.chart,baseline.chart);
  assert.deepEqual(incomplete.reading.ruling,baseline.reading.ruling);
  assert.deepEqual(incomplete.reading.learning,baseline.reading.learning);
  assert.equal(incomplete.reading.zhiji,null);
  assert.ok(incomplete.reading.missing.includes('zhiji'));
  fs.writeFileSync(notes,checked);
  const table=path.join(folder,'references/data/readers.tsv');
  const saved=fs.readFileSync(table,'utf8');
  const rows=saved.split('\n');
  [rows[2],rows[3]]=[rows[3],rows[2]];
  fs.writeFileSync(table,rows.join('\n'));
  const bad=read();
  assert.equal(bad.reading.learning,null);
  assert.ok(bad.reading.missing.includes('readers'));
  assert.deepEqual(bad.chart,baseline.chart);
  assert.deepEqual(bad.reading.ruling,baseline.reading.ruling);
  fs.writeFileSync(table,saved.replace(/\r?\n/g,'\r\n'));
  fs.unlinkSync(path.join(folder,'references/data/examples.tsv'));
  const degraded=read();
  assert.ok(degraded.reading.missing.includes('examples.tsv'));
  assert.equal(degraded.reading.learning.items.length,5);
  assert.equal(degraded.reading.learning.examples.length,0);
});

test('保留前句款项与后句核验口径，收笔、收齐、通知和评选不能混淆',()=>{
  const read=q=>json('existing','临','六四','--question',q,'--direct','--compact').reading;
  for(const [goal,requests] of [
    ['至少一笔实际到账',['月底前这笔奖学金能到我卡里吗？学院已公示，听说可能分两笔，我只问这个月能不能至少收到一笔。',
      '助学金分两次发，我只想知道这个月能否至少有一笔入账','本月工资至少一笔到账吗']],
    ['首笔实际到账',['奖学金第一笔这个月能到账吗','补贴分两笔，首笔会到卡上吗']],
    ['全额实际到账',['奖金发了一半，只问这个月能不能收齐','奖学金能全部到账吗']],
    ['剩余款项实际到账',['奖学金到了一半，另一半月底能入账吗']],
    ['实际到账',['这笔奖学金能到我卡里吗','报销款能入账吗']]
  ]) for (const q of requests) {
    const r=read(q);
    assert.equal(r.event.payout,true,q);
    assert.equal(r.detail.comparison.target,goal,q);
    assert.equal(r.study.application.id,'payment',q);
    assert.equal(r.learning.examples[0].id,'GL-015',q);
  }
  for(const q of ['奖学金已到账，能收到短信通知吗','我会评上学业奖学金吗','钱已到账，只问周五能见面吗','我能收到奖学金到账通知吗']) {
    const r=read(q);
    assert.equal(r.event.payout,false,q);
    assert.ok(!r.learning.examples.some(e=>e.id==='GL-015'));
  }
});
test('学习例保留事前信息与事后反馈的界限',()=>{
  const [wheel]=R.find(100), [later]=R.find(111);
  assert.doesNotMatch(wheel.approach,/已知骑车|已知自行车/);
  assert.match(wheel.feedback,/才明确/);
  assert.match(later.feedback,/落空/);
  assert.match(R.find(5)[0].feedback,/次序错/);
  assert.match(R.find(83)[0].feedback,/没有上台/);
});

test('问法末尾的表达偏好不会替换所问事项，明确要求读五卦仍讲依据',()=>{
  const r=q=>json('existing','地泽临','六四','--question',q,'--direct','--compact').reading;
  const a=r('月底前这笔奖学金能到我卡里吗？学院已公示，听说可能分两笔，我只问这个月能不能至少收到一笔。直断。');
  assert.equal(a.event.payoutTarget,'至少一笔实际到账');
  assert.equal(a.analysis.questionsLeft,0);
  assert.equal(a.learning.examples[0].id,'GL-015');
  assert.equal(r('这个月能到账吗？只押一个结果。').study.application.id,'payment');
  assert.equal(r('会下雨吗？只要结论，但我也想看五卦的意思。').learning.items.length,5);
  assert.throws(()=>R.lookup('JJ:246右'),/单页/);
});
test('离线读本可复现且与全部原盘、读本、卦例一致，无远程资源',()=>{
  const make=require(path.join(home,'scripts/make-reader.cjs')).build;
  const text=make();
  assert.equal(text,make());
  assert.doesNotMatch(text,/<(?:link|script|img|iframe|source)\b[^>]*(?:href|src)=["']https?:|fetch\(|XMLHttpRequest|<!--MODEL-->/i);
  const model=JSON.parse(text.match(/<script id="model" type="application\/json">(.+?)<\/script>/s)[1]);
  assert.equal(model.version,E.SKILL_VERSION);
  assert.equal(model.hexagrams.length,64);
  assert.deepEqual(model.examples,R.find());
  assert.equal(model.zhiji.notes.length,50);
  assert.deepEqual(model.zhiji.trigrams.map(t=>t.name),E.trigrams.map(t=>t.name));
  for (const record of model.hexagrams) {
    const original=R.guide(record.number);
    assert.deepEqual(record.lines,original.lines);
    assert.deepEqual(record.zhiji,original.zhiji);
    assert.equal(record.panels.length,6);
    for (const [i,panel] of record.panels.entries()) {
      const c=existing({base:record.name,moving:String(i+1)});
      assert.deepEqual(panel.ids,keys.map(k=>c[k].number));
      assert.equal(panel.body,c.ti.name+c.ti.element);
      assert.equal(panel.use,c.yong.name+c.yong.element);
      assert.equal(panel.relation,c.relation);
    }
  }
});

test('知几选读逐批可读，查考不计票，引诗、注语和经传分明',()=>{
  const stats=json('study').zhiji;
  assert.deepEqual([stats.zhouyi,stats.yinfu,stats.trigrams,stats.hexagrams,stats.checks],[34,16,8,64,384]);
  const topic=json('learn','知几');
  assert.equal(topic.steps.length,5);
  assert.ok(topic.steps.every(s=>s.notes.length===2));
  for(const [code,total] of [['ZY',34],['YF',16]]){
    const all=[];
    for(let p=1;p<=Math.ceil(total/5);p++){
      const b=json('learn',code+p);
      assert.equal(b.next,p<b.pages?code+(p+1):null);
      all.push(...b.entries);
    }
    assert.equal(new Set(all.map(n=>n.id)).size,total);
    assert.deepEqual(all.map(n=>n.id),K.lookup(code).map(n=>n.id));
    assert.throws(()=>cli(['learn',code+'0']),/批次/);
    for(const n of all){
      const [hit]=K.lookup(n.id);
      assert.equal(hit.eligible,false);
      assert.ok(hit.context&&hit.apply&&hit.limit);
      assert.ok(K.lookup(code+':'+n.lines[0]).some(x=>x.id===n.id));
    }
  }
  for(const [phrase,id,kind] of [['幾者，動之微','ZY-16','传文'],['雖旬無咎','ZY-25','经文'],
    ['人從心上起經綸','YF-04','注中引诗'],['將動未動之間','YF-13','注语']]){
    assert.ok(K.lookup(phrase).some(x=>x.id===id&&x.kind===kind),phrase);
  }
  assert.match(cli(['guide','丰','初九']),/均.*十日/);
  assert.equal(json('guide','丰','六二').zhiji.lines[0].at,11880);
  assert.match(json('guide','姤','初六').zhiji.lines[0].anchor,/仅定位至注释/);
  assert.equal(K.lookup('YF:3610')[0].id,'YF-08');
});
test('从实际条件区分知几提示，外应只按明确见闻处理',()=>{
  const ask=(q,...opts)=>json('existing','丰','初九','--question',q,...opts).reading.zhiji;
  const a=ask('如果我愿意多等一班，上地铁能有座吗？');
  const b=ask('不愿意多等一班，只坐这一班车，上车能有座吗？');
  assert.equal(a.contrast.key,'requeue');
  assert.equal(b.contrast.key,'seat');
  assert.equal(a.observation,null);
  assert.deepEqual(a.turn,b.turn);
  assert.deepEqual([a.turn.from,a.turn.to,a.turn.fixed],['离','艮','震']);
  assert.ok(a.notes.some(n=>n.id==='ZY-21'));
  assert.ok(a.notes.some(n=>n.id==='ZY-25'));
  assert.equal(ask('这个月奖学金剩余款项能到账吗？','--scene','application')?.scope,'general');
  assert.equal(ask('剩下的奖学金这周能到账吗？').contrast.key,'balance');
  assert.match(ask('两科考试能过吗？','--observation','seen').observation,/交换主客/);
  assert.match(ask('这周能到账吗？','--observation','thought').observation,/心中念头/);
});
