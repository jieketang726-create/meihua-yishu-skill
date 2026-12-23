'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'../skills/meihua-yishu');
const load=name=>require(path.join(root,'scripts',name+'.cjs'));
const read=name=>require(path.join(root,'references/data',name+'.json'));
const E=load('engine'), K=load('knowledge'), S=load('study');
const {cli}=load('meihua');
const {existing}=load('existing');
const {resolve}=load('ruling');
const {cards,images}=read('study');
const cases=read('examples').cases;
const at='2026-12-21T15:00';
const chart=E.byCharacter('梅',at);
const ids=xs=>xs.map(x=>x.id);
const lookup=q=>ids(S.lookup(q));
const ask=(q,options={},intent,topic)=>K.evidence(chart,q,topic,intent,options);
const cited=question=>ids(ask(question).study.notes);

test('九份文本按来源统计，页码和记录有别，新旧摘要分层',()=>{
  const info=S.stats();
  assert.equal(E.SKILL_VERSION,'3.3.0');
  assert.equal(info.records,1814);
  assert.equal(info.locations,468);
  assert.equal(info.books.find(b=>b.id==='LF').locations,286);
  assert.equal(info.books.length,9);
  assert.deepEqual(info.books.map(b=>[b.id,b.records]),[
    ['TW',369],['JP',378],['MG',231],['KR',279],['K7',132],['LF',323],['WK',32],['WW',5],['GJ',65]
  ]);
  assert.equal(info.books.reduce((n,b)=>n+b.chunks,0),1853);
  assert.equal(info.sections,84);
  assert.equal(info.cards,190);
  assert.deepEqual(info.bySource,{lifeng:125,parallel:65});
  assert.equal(info.guides,108);
  assert.equal(info.images,8);
  assert.equal(info.cases,95);
  for (const b of info.books) {
    assert.ok(b.links>0);
    assert.equal(b.links,lookup(b.id).length);
  }
  assert.equal(JSON.parse(cli(['sources','--json'])).length,18);
  assert.deepEqual(JSON.parse(cli(['study','--json'])),info);
  assert.match(cli(['study','--details']),/扫描页 134，印刷页 110.+PDF 第 133 页/);
  assert.equal(K.lookup('JZ-001')[0].eligible,true);
  assert.equal(K.lookup('LF-031')[0].eligible,false);
  assert.equal(K.lookup('LF-031')[0].guide,true);
  assert.equal(S.canGuide({use:'解读',at:[{book:'K7'},{book:'JP'}]}),false);
  for (const r of S.lookup('K7')) {
    assert.match(r.citation,/仅定位/);
    if (r.guide) assert.ok(S.canGuide({...r,at:r.at.filter(l=>l.book!=='K7')}));
  }
});

test('条目不重号，页段存在，相关链接可到，书例与异说不能升为读法',()=>{
  const all=[...cards,...images,...cases];
  assert.equal(new Set(ids(all)).size,all.length);
  for (const item of all) {
    assert.deepEqual(S.entry(item.id),item);
    assert.deepEqual(lookup(item.id),[item.id]);
    assert.ok(item.summary.length && item.limit.length && item.at.length);
    assert.match(S.cite(item),/扫描页|记录/);
    assert.equal(S.canGuide(item),item.use==='解读');
    for (const ref of item.related||[]) assert.ok(S.entry(ref),item.id+' -> '+ref);
    for (const loc of item.at) for (const span of loc.span.split(',')) {
      const [a,b=a]=span.split('-').map(Number);
      for (let i=a;i<=b;i++) assert.ok(lookup([loc.book,loc.volume,i].filter(Boolean).join(':')).includes(item.id),item.id);
    }
  }
  assert.deepEqual(images.map(x=>x.features.trigram),E.trigrams.map(t=>t.name));
  for (const r of images) {
    const item=S.entry(r.related[0]);
    assert.equal(item.title[0],r.features.trigram);
    assert.ok(item.imageHints.identify && item.imageHints.locate);
  }
  assert.ok(!JSON.stringify(all).match(/OneDrive|[A-Za-z]:[\\\/]|wxid_|file:|sk-[a-zA-Z0-9]{18,}/));
});

test('按字形、卷页、资料号、行内序号、主题别名查找并注明材料层次',()=>{
  assert.ok(lookup('體用互變').includes('LF-071'));
  assert.deepEqual(lookup('鄰夜扣門'),['LF-C03']);
  assert.ok(lookup('夜借斧').includes('LF-C03'));
  assert.ok(lookup('射覆').includes('LF-088'));
  assert.equal(lookup('卦例').length,95);
  assert.ok(lookup('LF第134頁').includes('LF-071'));
  assert.deepEqual(lookup('ＬＦ：１３４'),lookup('LF:134'));
  assert.ok(lookup('LF:卷三').includes('LF-071'));
  assert.ok(lookup('LF:卷三').includes('LF-072'));
  assert.ok(lookup('LF:卷一').includes('LF-072'));
  assert.equal(S.lookup('LF:134').find(x=>x.id==='LF-072').section.volume,'三');
  assert.ok(lookup('JP:卷四:55').includes('HX-009'));
  assert.deepEqual(lookup('JP:55'),[]);
  assert.deepEqual(lookup('GJ:59'),['HX-050']);
  assert.equal(lookup('K7:15').length,0);
  assert.equal(lookup('LF:999').length,0);
  assert.equal(lookup('LF-C999').length,0);
  assert.throws(()=>S.lookup(' '));
  assert.throws(()=>S.lookup('字'.repeat(81)));
  assert.match(cli(['lookup','LF-071','--details']),/对读 · 李注/);
  assert.match(cli(['lookup','LF-C69']),/原记有冲突/);
  assert.match(cli(['lookup','HX-003']),/仅定位/);
  assert.match(cli(['lookup','GJ:59']),/记录 59/);
});

test('逐例从给定条件核盘，静卦、缺项、多变及冲突均不补盘',()=>{
  assert.deepEqual(S.stats().caseStatus,{single:66,multiple:16,incomplete:10,static:1,conflict:2});
  for (const original of cases) {
    const x=S.getCase(original.id);
    const out=S.caseText(x);
    assert.equal(x.status,original.status);
    assert.ok(out.includes(original.title));
    if (x.status!=='single') {
      assert.equal(x.chart,null);
      assert.equal(x.visual,null);
      assert.doesNotMatch(out,/━━━━━/);
      if (original.differences) assert.deepEqual(x.differences,original.differences);
      continue;
    }
    assert.equal(x.chart.method,'existing');
    assert.equal(x.chart.clock,null);
    assert.equal(x.chart.changed.name,original.check.changed);
    assert.equal(x.chart.movingLine,original.check.moving);
    assert.equal(x.chart.verification.inferredMoving,!original.given.moving);
    assert.equal(x.visual.rows.length,6);
    assert.ok(out.includes(x.visual.text));
    assert.deepEqual(x.chart.base.lines.flatMap((v,i)=>v!==x.chart.changed.lines[i]?[i+1]:[]),[x.chart.movingLine]);
  }
  assert.deepEqual(S.getCase('LF-C69').differences,[6]);
  assert.deepEqual(S.getCase('LF-C60').differences,[2,3]);
  assert.equal(S.getCase('LF-C04').chart.movingLine,6);
  assert.equal(S.getCase('夜借斧').chart.movingLine,4);
  assert.equal(S.getCase('观梅').item.id,'LF-C01');
  assert.equal(S.getCase('恒之解').item.id,'LF-C30');
  assert.throws(()=>S.verifyCase({...cases[0],sums:[1,2,3]}),/原数/);
  assert.throws(()=>S.verifyCase({...cases[0],status:'static'}),/标记/);
  assert.throws(()=>S.verifyCase({...cases[0],check:{}}),/复核/);
  assert.throws(()=>cli(['case','LF-001']),/未找到/);
  assert.throws(()=>cli(['case','天气']),/多个/);
  assert.throws(()=>cli(['case','LF-C03','--at',at]));
  assert.throws(()=>cli(['study','LF']));
  assert.throws(()=>cli(['lookup','LF:134','--moving','4']));
});

test('观梅、牡丹、叩门借物与旧三个案例逐项比对，原数不再加时',()=>{
  for(const [i,{expected:e}] of read('cases').cases.entries()){
    const {chart:c,item}=S.getCase(S.exampleName(i+1));
    assert.deepEqual([c.base.name,c.movingLine,c.changed.name,c.ti.name,c.yong.name,c.relation],
      [e.base,e.moving_line,e.changed,e.ti,e.yong,e.relation]);
    assert.deepEqual([c.mutual.upper,c.mutual.lower],[e.mutual_upper,e.mutual_lower]);
    assert.deepEqual(item.sums.slice(0,2),e.sums.slice(0,2));
  }
  assert.match(cli(['case','LF-C03']),/1、5、16（不再加时）/);
});

test('逐一检查 384 个原盘的位置和两种参照，主判断只按原算法计算',()=>{
  const map={'体克用':'controls','用克体':'controlled','体生用':'gives','用生体':'receives','比和':'equal'};
  let diff=0,total=0;
  for (let a=1;a<=8;a++) for (let b=1;b<=8;b++) for (let m=1;m<=6;m++) {
    const c=E.structure(a,b,m);
    const original=structuredClone(c);
    const reading=K.evidence(c,'这个申请能获批吗');
    const {body,use,different}=reading.study.mutual;
    assert.equal(body.side,m<=3?'upper':'lower');
    assert.notEqual(use.side,body.side);
    assert.deepEqual(reading.ruling,resolve(reading.detail,reading.context,reading.topic,reading.domain));
    assert.deepEqual(c,original);
    for (const [part,key,ref] of [[body,'both',c.ti],[use,'default',c.ti],[use,'lifeng',c.yong]]) {
      const t=E.trigrams[c.mutual[part.side]-1];
      assert.equal(part.trigram,t.name);
      assert.equal(part[key].reference,ref.name);
      assert.equal(part[key].effect,map[E.relation(ref.element,t.element)]);
    }
    assert.equal(different,c.ti.element!==c.yong.element);
    assert.equal(reading.sourceStatus,'available');
    assert.ok(reading.study.notes.length<=4);
    assert.ok(reading.study.notes.every(n=>S.canGuide(S.entry(n.id))));
    if(different) diff++;
    total++;
  }
  // 乾兑、震巽、坤艮各有 2×2 组同五行，坎、离各有 1 组，共 14 组。
  assert.deepEqual([total,diff,total-diff],[384,300,14*6]);
  const args=['existing','泽火革','初九'];
  assert.match(cli(args),/兑金克巽木.+巽木生离火/);
  const c=JSON.parse(cli(['existing','乾','九三','--mutual','乾','--compact','--json']));
  assert.equal(c.chart.mutualSource,'base');
  assert.equal(c.reading.study.mutual.different,false);
  assert.equal(c.reading.study.mutual.use.trigram,'乾');
  assert.ok(ids(c.reading.study.comparisons).includes('LF-004'));
});

test('天气看本互变六象和制约，同一恒卦按不同动爻比对，无人事判断',()=>{
  const rain=K.evidence(E.structure(6,8,2),'今天杭州会下雨吗');
  assert.equal(rain.study.mutual,null);
  assert.equal(rain.ruling,null);
  assert.ok(ids(rain.study.notes).includes('LF-058'));
  assert.deepEqual(rain.study.checks[0].sources,['LF-058','HX-035']);
  assert.equal(rain.study.checks[0].pair,'坎坤');
  assert.equal(rain.study.checks[0].role,'base');
  assert.match(rain.study.checks[0].note,/未必落雨/);
  for (const [moving,id] of [[5,'LF-C29'],[3,'LF-C30']]) {
    const sky=K.evidence(existing({base:'雷风恒',moving}),'未来五个小时会下雨吗');
    const example=sky.study.examples[0];
    assert.equal(example.id,id);
    assert.equal(example.match,'same-chart');
    assert.deepEqual(Object.keys(example),['id','match','method']);
    assert.ok(!JSON.stringify(example).includes(S.entry(id).summary));
  }
  const c=E.structure(7,7,3);
  assert.ok(ids(K.evidence(c,'已经连续下雨三天，今天会停雨吗',undefined,undefined,{rainState:'prolonged'}).study.notes).includes('LF-032'));
  assert.ok(!ids(K.evidence(c,'还没下雨，明天会下雨吗').study.notes).includes('LF-032'));
  assert.equal(K.evidence(c,'明天还会下雪吗').study.examples[0].id,'LF-C31');
  assert.ok(!K.evidence(c,'下雨会影响航班出发吗').study.notes.some(n=>n.id==='LF-031'));
});

test('按真实问题选择获评、入账、限时抢购、班次、约见和回复，控制异说与自动类推范围',()=>{
  assert.ok(cited('我能评上奖学金吗').includes('LF-041'));
  assert.ok(!cited('我能评上奖学金吗').includes('LF-042'));
  assert.ok(cited('这个月学业奖学金能发下来吗').includes('LF-042'));
  assert.ok(cited('这笔奖学金能到账吗').includes('HX-050'));
  assert.ok(!cited('这个月学业奖学金能发下来吗').includes('LF-041'));
  assert.ok(['LF-041','LF-042'].every(i=>cited('我能拿到奖学金吗').includes(i)));
  const sale=ask('今晚首轮能抢到裙子吗');
  assert.ok(ids(sale.study.comparisons).includes('HX-021'));
  assert.ok(ids(sale.study.comparisons).includes('LF-007'));
  assert.equal(sale.study.examples[0].id,'LF-C45');
  assert.match(sale.study.notes[0].limit,/锁单/);
  assert.ok(!ids(K.evidence(E.structure(2,3,1),'能抢到裙子吗').study.comparisons).includes('HX-021'));
  const ride=ask('地铁第一班能抢到座吗',{window:'opening'});
  assert.equal(ride.context.scene,'seat');
  assert.ok(ids(ride.study.notes).includes('LF-061'));
  assert.ok(ids(ride.study.notes).includes('HX-013'));
  assert.equal(ride.study.examples.length,0);
  assert.ok(cited('今晚能见面吗').includes('LF-046'));
  assert.ok(cited('能收到面试通知吗').includes('LF-045'));
  assert.ok(cited('他什么时候回来').includes('HX-043'));
  assert.ok(cited('服务器能恢复使用吗').includes('HX-057'));
  assert.ok(ids(ask('合同能签成吗',{observation:'mixed'}).study.notes).includes('HX-056'));
  assert.ok(cited('这场比赛能赢吗').includes('LF-075'));
  assert.ok(cited('我应该选哪个学校').includes('HX-004'));
  assert.ok(!cited('我应该选哪个学校').includes('LF-041'));
  assert.ok(ids(ask('确认这周的申请能否获批',{observation:'heard'}).study.notes).includes('HX-010'));
  assert.ok(ids(ask('申请能获批吗',{observation:'none'}).study.notes).includes('HX-016'));
  assert.ok(ids(ask('今天坐船能出发吗').study.comparisons).includes('HX-039'));
  assert.equal(ask('我现在能停药吗').study,null);
  assert.equal(ask('能投资这只股票吗').study,null);
});

test('射覆、寻物地点和找回结果分别提示，类象按部位去重，不向辨物人索取谜底',()=>{
  const locate=ask('我把钥匙弄丢了，在哪',{place:'卧室'},'locate','lost');
  assert.equal(locate.study.mode,'locate');
  assert.equal(locate.study.mutual,null);
  assert.ok(ids(locate.study.notes).includes('HX-044'));
  assert.ok(locate.study.images[0].roles.includes('变用'));
  assert.ok(locate.study.images.every(x=>!x.roles.includes('原体')&&!x.roles.includes('本用')));
  assert.ok(locate.study.images.every(x=>x.also.length===1));
  assert.equal(new Set(ids(locate.study.images)).size,locate.study.images.length);
  assert.ok(cited('丢失的钥匙还能找回吗').includes('LF-047'));
  const guess=ask('射覆，猜猜盒里是什么材质',{},'identify');
  assert.ok(ids(guess.study.notes).includes('HX-046'));
  assert.equal(guess.study.mutual,null);
  assert.equal(guess.ruling,null);
  assert.equal(guess.analysis.questionsLeft,0);
  for (const x of guess.study.images){
    assert.ok(x.cue.includes(S.entry(x.id).features.shape));
    assert.equal(x.also[0].cue,S.entry(x.also[0].id).imageHints.identify);
  }
  assert.ok(ids(ask('射覆，猜有几个',{},'identify').study.comparisons).includes('HX-047'));
  const food=ask('午餐吃什么',{},'identify');
  assert.ok(ids(food.study.notes).includes('HX-014'));
  assert.equal(food.study.examples.length,0);
});

test('精简版保留可迁移提示，详情按需展示，不引入历史案例结局',()=>{
  const args=['numbers','6','3','5','--at',at,'--question','上车就有座吗','--scene','seat'];
  const raw=JSON.parse(cli([...args,'--json']));
  const slim=JSON.parse(cli([...args,'--json','--compact']));
  assert.deepEqual(raw.reading.study,slim.reading.study);
  assert.deepEqual(raw.chart,slim.chart);
  assert.ok(slim.reading.references.every(v=>typeof v==='string'));
  assert.ok(!JSON.stringify(slim.reading.study).includes('上车就有座吗'));
  const details=cli([...args,'--details']);
  assert.match(details,/海南出版社/);
  assert.match(details,/HX-013/);
  assert.match(cli(['existing','雷火丰','初九','--intent','identify','--details']),/HX-0(?:2[789]|3[0-4])/);
  assert.match(cli(['existing','水地比','六二','--weather','rain']),/本卦 坎坤/);
  const cold=K.evidence(chart,'新平台能否开通内测权限');
  assert.ok(cold.study.notes.length>0);
  assert.ok(cold.study.notes.length<=4);
  assert.equal(cold.sourceStatus,'available');
});

test('缺少知识或页码越界时标明缺项，保留可核盘面和既有依据',()=>{
  // Isolate the intentionally broken fixture in a subprocess. Do not edit the on-disk skill.
  const input=String.raw`
    const fs=require('node:fs');
    const readFile=fs.readFileSync;
    fs.readFileSync=function(file,...args) {
      const data=readFile.call(this,file,...args);
      if (String(file).endsWith('examples.json')) return 'bad-json';
      if (String(file).endsWith('study.json')) {
        const d=JSON.parse(data);
        d.cards.find(x=>x.id==='LF-071').at[0].span='450';
        d.cards.find(x=>x.id==='LF-043').at[0].span='9999';
        return JSON.stringify(d);
      }
      return data;
    };
    const {cli}=require('./scripts/meihua.cjs');
    process.stdout.write(cli(['existing','泽火革','初九','--question','能买到裙子吗','--json','--compact']));
  `;
  const {chart:c,reading:r}=JSON.parse(execFileSync(process.execPath,['-e',input],{cwd:root,encoding:'utf8'}));
  assert.equal(c.changed.name,'泽山咸');
  assert.equal(r.sourceStatus,'partial');
  assert.equal(r.study.mutual,null);
  assert.ok(['LF-071','LF-043','LF-C45'].every(id=>r.missing.includes(id)));
  assert.ok(r.ruling);
  assert.ok(r.references.includes('JZ-002'));
});
