'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'../skills/meihua-yishu');
const load=k=>require(path.join(root,'scripts',k+'.cjs'));
const data=k=>require(path.join(root,'references/data',k+'.json'));
const E=load('engine'),K=load('knowledge'),S=load('study'),{cli}=load('meihua');
const when='2026-12-21T15:00',chart=E.byCharacter('梅',when);
const ask=(q,opts={})=>K.evidence(chart,q,undefined,undefined,opts);
const json=(...args)=>JSON.parse(cli([...args,'--json']));
const ids=xs=>xs.map(x=>x.id);
const archive=/LF-071|HX-021|XL-004|XL-C01|JZ-P01|用互对用|异文待核/;

test('安装说明分清源库和随包条目，30 批可读完，九种资料关联不重复计数',()=>{
  const scope=json('study'),index=json('learn');
  assert.equal(scope.records,1814);
  assert.deepEqual(scope.collection,{includesSourceTexts:false,entries:293,access:'on-demand'});
  assert.match(cli(['study','--details']),/原文未随包提供/);
  assert.deepEqual([index.total,index.pageSize,index.pages],[293,10,30]);
  const rows=[];
  for(let page=1;page<=index.pages;page++){
    const batch=json('learn',String(page));
    assert.equal(batch.next,page===30?null:page+1);
    assert.equal(batch.page,page);
    assert.equal(batch.entries.length,page===30?3:10);
    assert.ok(batch.entries.every(x=>x.summary && x.limit && x.citation && x.use && x.layer));
    rows.push(...batch.entries);
  }
  const all=[...data('study').cards,...data('study').images,...data('examples').cases];
  assert.deepEqual(ids(rows),ids(all));
  const bookRows=scope.books.flatMap(({id,links})=>{
    const items=json('lookup',id);
    assert.equal(items.length,links);
    return ids(items);
  });
  assert.equal(new Set(ids(rows)).size,293);
  assert.deepEqual(new Set(ids(rows)),new Set(bookRows));
  for(const row of rows) {
    assert.equal(row.summary,S.entry(row.id).summary);
    assert.equal(row.limit,S.entry(row.id).limit);
    assert.equal(row.guide,S.canGuide(S.entry(row.id)));
  }
  assert.throws(()=>cli(['learn','0']),/批次/);
  assert.throws(()=>cli(['learn','31']),/批次/);
  assert.throws(()=>cli(['learn','payment','trade']),/一个/);
  assert.throws(()=>cli(['learn','--question','能否拿到']),/无需/);
  assert.throws(()=>cli(['learn','constructor']),/未找到/);
});

test('41 个专题覆盖全部可用于解卦的提示，阅读时有出处、对例和迁移练习',()=>{
  const index=json('learn');
  assert.equal(index.chapters.length,41);
  assert.equal(index.guides,108);
  assert.equal(data('practice').lessons.length,index.chapters.length);
  const seen=new Set();
  for(const {id,title,missing} of index.chapters) {
    assert.deepEqual(missing,[],id);
    const x=json('learn',id);
    assert.deepEqual(json('learn',title),x);
    assert.equal(x.id,id);
    assert.ok(x.principle && x.contrast && x.exercise && x.answer);
    assert.equal(x.examples.length,2);
    assert.deepEqual(ids(x.guides),x.basis);
    assert.deepEqual(ids(x.examples),x.cases);
    assert.equal(new Set(x.basis).size,x.basis.length);
    assert.equal(new Set(x.cases).size,x.cases.length);
    for(const a of x.guides){
      assert.ok(a.guide && a.summary && a.limit && a.citation);
      seen.add(a.id);
    }
    for(const e of x.examples){
      assert.equal(e.use,'书例');
      assert.equal(e.status,S.getCase(e.id).status);
      assert.ok(e.citation);
      assert.equal(e.guide,false);
    }
  }
  assert.deepEqual(seen,new Set(ids(data('study').cards.filter(S.canGuide))));
  assert.match(cli(['learn','payment']),/LF-042[\s\S]+HX-050[\s\S]+LF-C53[\s\S]+换个情境/);
  assert.ok(json('learn','review').examples.some(x=>x.id==='LF-C62'));
});

test('按编号精确取条目，不因对照项引用了正式编号就把它们并列',()=>{
  for(const id of [...S.recordIds(),...ids(data('rules').entries)]) {
    assert.deepEqual(ids(K.lookup(id.toLowerCase())),[id],id);
  }
  for(const id of ['LF-071','HX-021','XL-004','JZ-P01','XL-C01']) {
    const [x]=json('lookup',id);
    assert.equal(x.eligible,false);
    assert.ok(!x.guide);
    assert.ok(x.citation);
  }
  assert.match(cli(['lookup','LF-071']),/体互对体/);
  assert.equal(json('lookup','ＬＦ－０４３')[0].guide,true);
  assert.doesNotMatch(cli(['lookup','LF-043']),archive);
  assert.ok(K.lookup('交易').some(x=>x.id==='XL-004'));
});

test('交易体克用看迟速，首轮、补货、期限、最终成交分别判断',()=>{
  for (const [q,w,o] of [
    ['今晚首轮能抢到裙子吗','opening','resistance'],
    ['一开售就能买到吗','opening','resistance'],
    ['刚开售能买到裙子吗','opening','resistance'],
    ['我能抢到裙子吗，只看第一轮','opening','resistance'],
    ['今晚能买到裙子吗，补货不算','opening','resistance'],
    ['首轮没抢到，第二轮也算，能买到吗','during','support'],
    ['开售没抢到也行，补货买到也算','during','support'],
    ['已开售，周五前能买到吗','deadline','undetermined'],
    ['第一轮没抢到，我最终能买到吗','final','support']
  ]) {
    const r=ask(q);
    assert.deepEqual([r.topic,r.context.window,r.ruling.orientation],['transaction',w,o],q);
    assert.ok(r.context.slowTrade);
    assert.equal(r.analysis.clarifier,null);
    assert.equal(r.study.application.id,'trade');
    assert.equal(r.study.notes[0].id,'LF-043');
    assert.equal(r.study.application.basis[0],'LF-043');
    assert.ok(r.study.application.anchor.includes(r.detail.comparison.target));
    assert.doesNotMatch(JSON.stringify(r),archive);
    if(w==='opening'){
      assert.deepEqual(r.ruling.focus,['use']);
      assert.ok(r.detail.comparison.blocked.evidence.includes('use'));
      assert.ok(!r.detail.comparison.attainable.evidence.includes('use'));
      assert.match(r.ruling.rule,/迟成/);
      assert.match(r.study.application.anchor,/本用艮土受体所克/);
    }
    if(w==='final') assert.deepEqual(r.ruling.focus,['end']);
  }
  assert.equal(ask('问首轮能抢到吗',{window:'final'}).context.window,'final');
  assert.equal(ask('补货也算，能抢到吗',{window:'opening'}).context.window,'opening');
  assert.equal(ask('已经开售还能买到吗').topic,'transaction');
  assert.equal(ask('这周我准备申请，能通过吗').context.slowTrade,undefined);
});

test('条件取消与其他机会分开，购票、座位、耐用、交易及重大决定分开',()=>{
  const closed=ask('首轮抢购已经取消，现在还能抢到吗');
  assert.equal(closed.event.condition,'closed');
  assert.equal(closed.ruling.orientation,'undetermined');
  assert.match(closed.study.application.anchor,/关闭/);
  for(const q of ['首轮开售已经取消，第二轮能买到吗','活动已取消，还能买到回去的票吗','首轮抢购并未取消，能买到吗']){
    assert.equal(ask(q).event.condition,'open',q);
  }
  assert.equal(ask('如果首轮抢购已取消，能买到吗').event.condition,'hypothesis');
  for(const [q,id] of [
    ['已买到的杯子会坏吗','wear'],['买到的木碗耐用吗','wear'],['这班地铁上车就能抢到座吗','seat'],
    ['买票后，第一班车有座吗','seat'],['我能抢到高铁座位票吗','trade'],['刚抢到票能否赶上这趟车','travel'],
    ['今天有雨，能否按时到机场','travel'],['丢的耳机在哪里','locate'],['今天能抢到候补名额吗','selection'],
    ['今天能收到补贴申请的回复吗','reply'],['网站恢复后能保持稳定吗','system'],['同事会帮我吗','cooperation']
  ]) assert.equal(ask(q).study.application.id,id,q);
  for(const q of ['股票开售时能买吗','买到药后能不能直接停药','酒后能开车回去吗']){
    const r=K.evidence(chart,q,'transaction');
    assert.equal(r.topic,'sensitive');
    assert.equal(r.study,null);
    assert.equal(r.ruling,null);
  }
});

test('明确获评、实际到账和含糊说法有不同提示，不重复问已知进度',()=>{
  const a=ask('我能评上奖学金吗');
  assert.equal(a.study.application.id,'selection');
  assert.equal(a.analysis.clarifier,null);
  assert.match(a.study.application.anchor,/获评/);
  for(const q of ['这个月学业奖学金能发下来吗','4点前能收到单位发的奖学金吗','已评上，这个月能拿到奖学金吗']) {
    const x=ask(q);
    assert.equal(x.study.application.id,'payment');
    assert.equal(x.study.application.check.id,'deadline');
    assert.ok(x.study.application.basis.includes('HX-050'));
    assert.match(x.study.application.anchor,/实际到账/);
    assert.equal(x.study.examples[0].id,'LF-C53');
    assert.equal(x.context.window,'deadline');
    assert.match(x.analysis.clarifier,/打款/);
  }
  assert.equal(ask('已经进入打款流程，这个月奖学金能到账吗').analysis.clarifier,null);
  const b=ask('这个月能拿到奖学金吗');
  assert.equal(b.context.goal,'unclear');
  assert.equal(b.ruling.orientation,'undetermined');
  assert.match(b.analysis.clarifier,/获评.*到账/);
  assert.equal(ask('我能拿到奖学金吗',{direct:true}).analysis.clarifier,null);
  assert.equal(ask('我能拿到奖学金吗',{rounds:2}).analysis.clarifier,null);
});

test('夏季火令和季土月有别，缺月令时不猜，按原体给出取象依据',()=>{
  for(const a of [1,2]) for(const b of [7,8]){
    const c=E.structure(a,b,1);
    for(const options of [{season:'夏'},{monthBranch:'巳'},{monthBranch:'午'},{monthBranch:'未'},{monthBranch:'unknown'}]){
      const x=K.evidence(c,'如何看月令旺衰',undefined,undefined,options);
      const levels=x.detail.strength.states.slice(0,2).map(s=>s.level);
      const expected=options.monthBranch==='unknown'?['未定','未定']:
        options.monthBranch==='未'?['较强','较强']:['偏弱','较强'];
      assert.deepEqual(levels,expected);
      assert.equal(x.study.mutual.reference,c.ti.name);
      assert.doesNotMatch(JSON.stringify(x),archive);
    }
  }
  const edge=K.evidence(E.byCharacter('梅','2026-02-04T04:00'),'能合作吗');
  assert.equal(edge.detail.strength.status,'boundary');
  assert.ok(edge.detail.strength.states.every(x=>x.level==='未定'));
});

test('同类问题按目标、盘面、专法调用知识，精简输出也有，练习答案和书例结局不进入日常解读',()=>{
  for (const [q,id] of [
    ['今天会不会下雨','rain'],['已经连续下雨三天，今天会停雨吗','rainstop'],['下周会下雪吗','climate'],
    ['射覆，猜盒子里的东西','identify'],['射覆，猜猜是什么材质','material'],['射覆，里面有几个','count'],
    ['射覆，猜物品形状','shape'],['耳机丢了在哪里','locate'],['耳机丢了能找到吗','lost'],
    ['他何时回来','return'],['能约他见面吗','meeting'],['今晚会有饭局吗','meal'],['婚事能定下来吗','match'],
    ['比赛能不能晋级','competition'],['项目能通过审批吗','planning'],['我应该选哪个学校','choice']
  ]){
    const args=['character','梅','--at',when,'--question',q];
    const full=json(...args);
    const slim=json(...args,'--compact');
    const {study:s}=slim.reading;
    assert.deepEqual(full.chart,slim.chart);
    assert.deepEqual(full.reading.study,s);
    assert.equal(s.application.id,id,q);
    const a=s.application, chapter=json('learn',id);
    assert.equal(a.principle,chapter.principle);
    assert.equal(a.contrast,chapter.contrast);
    assert.ok(a.anchor);
    assert.ok(!JSON.stringify(s).includes(chapter.answer));
    assert.ok(!JSON.stringify(s).includes(chapter.exercise));
    assert.ok(!chapter.examples.some(r=>JSON.stringify(s).includes(r.summary)));
    assert.doesNotMatch(JSON.stringify(s),archive);
    assert.doesNotMatch(cli([...args,'--details']),archive);
    if (s.mode==='weather') {
      assert.match(a.anchor,/本卦震艮、互卦兑巽、变卦震巽/);
      assert.doesNotMatch(a.anchor,/原体|本用/);
    } else if(s.mode!=='progress') {
      assert.match(a.anchor,/动侧艮变巽/);
      assert.equal(full.reading.ruling,null);
    } else if (id!=='choice') assert.match(a.anchor,/震木/);
  }
  for (const [line,end] of [['六五','兑巽'],['九三','震坎']]){
    const x=json('existing','雷风恒',line,'--question','明天会降雨吗');
    assert.ok(x.reading.study.application.anchor.includes('变卦'+end));
  }
  const trade=['character','梅','--at',when,'--question','首轮能买到裙子吗'];
  assert.doesNotMatch(cli([...trade,'--details']),archive);
  assert.match(cli(trade),/本盘与专题.*trade/);
});

test('知识文件损坏时仍能排盘，明确标记缺项，禁止转用存档分歧',()=>{
  const script=String.raw`
    const fs=require('node:fs'),read=fs.readFileSync;
    fs.readFileSync=function(file,...args){
      if(String(file).endsWith('practice.json')) return 'bad';
      return read.call(this,file,...args);
    };
    const {cli}=require('./scripts/meihua.cjs');
    process.stdout.write(cli(['character','梅','--at','2026-12-21T15:00','--question','一开售能买到吗','--json','--compact']));
  `;
  const out=JSON.parse(execFileSync(process.execPath,['-e',script],{cwd:root,encoding:'utf8'}));
  assert.deepEqual(out.chart,chart);
  assert.equal(out.reading.study.application,null);
  assert.equal(out.reading.sourceStatus,'partial');
  assert.ok(out.reading.missing.includes('practice:trade'));
  assert.equal(out.reading.study.notes[0].id,'LF-043');
  assert.doesNotMatch(JSON.stringify(out),archive);
});
