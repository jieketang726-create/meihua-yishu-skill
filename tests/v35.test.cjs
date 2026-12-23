'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'../skills/meihua-yishu');
const load=k=>require(path.join(root,'scripts',k+'.cjs'));
const E=load('engine'),K=load('knowledge'),S=load('study'),A=load('atlas');
const C=load('casebook'),I=load('interpretation'),{cli}=load('meihua');
const json=(...args)=>JSON.parse(cli([...args,'--json']));
const chart=E.structure(4,2,1);
const read=(q,c=chart,opts={})=>K.evidence(c,q,undefined,undefined,opts);
const brief=(q,c=chart)=>json('existing',c.base.name,c.movingName,'--question',q,'--brief');
const all=[];
for(let a=1;a<=8;a++)for(let b=1;b<=8;b++)for(let n=1;n<=6;n++) all.push(E.structure(a,b,n));
const guide=(q,c)=>read(q,c).study.interpretation;

test('3.5 为解读扩展，原计算版本仍在，分类、卦应、篇章和字诀分别计数',()=>{
  assert.equal(cli(['--version']),'3.6.0');
  assert.equal(E.VERSION,'meijian-sancai-hour-v1');
  const {atlas,casebook}=json('study');
  assert.deepEqual(atlas,{primary:'LF',trigrams:8,categories:216,responses:196,
    hexagrams:64,sections:91,guides:44,appendix:33,missing:[]});
  assert.equal(I.topics.size,21);
  assert.equal(casebook.entries,48);
  assert.equal(casebook.primary,38);
  assert.deepEqual(casebook.sources,S.sourceList.map(b=>b.id).sort());
  assert.deepEqual(casebook.missing,[]);
  for (const row of I.topics.values()) assert.ok(S.canGuide(S.entry(row.依据)));
  for (const t of E.trigrams) {
    const {rows}=json('xiang',t.name);
    const categories=rows.filter(x=>x.section==='类属');
    assert.equal(categories.length,27);
    assert.equal(new Set(categories.map(x=>x.category)).size,27);
    for(const x of rows)assert.ok(S.validLocation({book:'LF',span:x.pages}));
  }
  assert.equal(json('xiang','震','器皿').rows[0].pages,'165');
  assert.deepEqual(json('xiang','艮','信音').rows,[]);
  assert.equal(json('xiang','坤','信音').rows[0].category,'音信');
  assert.equal(json('xiang','兌','声音').rows[0].category,'声音');
  assert.ok(json('xiang','乾','五色').rows.some(x=>x.cue==='大赤、玄黑'));
  assert.equal(json('xiang','乾','射色').rows[0].cue,'白');
  assert.equal(json('xiang','射色').rows.length,8);
  assert.equal(json('xiang','兑','射色').rows[0].pages,'171');
  assert.equal(json('xiang','震','声音').rows[0].section,'卦应');
  assert.throws(()=>cli(['book','x','y']));
  assert.throws(()=>cli(['xiang','???','天气']));
  assert.throws(()=>cli(['xiang','乾','--at','2025-01-01T00:00']));
});

test('按段定位覆盖李峰本全部 323 条记录，歌诀与附录按需读，64 卦均有出处及反向条件',()=>{
  const seen=new Set();
  for(let i=1;i<=323;i++) {
    const rows=A.book(['LF:'+i]).items;
    assert.ok(rows.some(x=>!x.id),String(i));
    for(const r of rows)assert.ok(S.contains(r.pages,i));
    for(const r of rows.filter(r=>r.id))seen.add(r.id);
  }
  assert.equal(seen.size,44);
  assert.equal(A.book(['解卦']).items.filter(r=>r.id).length,44);
  for (const key of seen) assert.equal(json('lookup',key)[0].id,key);
  assert.match(cli(['book','观物看变爻']),/J36/);
  assert.match(cli(['book','LF:149']),/困、讼/);
  assert.equal(json('book','附录').items.length,33);
  assert.equal(json('book','324').items.length,0);
  for(const h of Object.values(E.hexagrams)){
    const {record}=json('xiang',h.name);
    assert.equal(record.name,h.name);
    assert.equal(record.number,h.number);
    assert.match(record.source,/参《周易》|参李峰注解本/);
    assert.ok(record.contrast&&record.image&&record.theme);
  }
});

test('所有单爻盘按实际动侧取加工例，颜色、数量、味道、器用与寻物分流',()=>{
  const colors={乾:'白',坤:'黄',震:'青',巽:'青',坎:'黑',离:'赤红',艮:'黄',兑:'素白'};
  let qualified=0;
  const changes=new Set();
  for(const c of all) {
    const color=read('射覆，里面的东西是什么颜色',c);
    const object=read('射覆，猜猜是什么',c);
    const material=read('射覆，里面的东西是什么材质',c);
    const count=read('射覆，里面有几件',c);
    const location=read('我的钥匙在哪儿',c);
    for (const r of [color,object,material,count,location]){
      assert.equal(r.sourceStatus,'available');
      assert.ok(r.study.images.length);
      assert.equal(r.ruling,null);assert.equal(r.study.mutual,null);
      assert.ok(!r.study.interpretation.path);
    }
    const x=color.study;
    assert.ok(x.images.every(y=>y.cue===colors[y.trigram]&&y.column==='射色'));
    assert.equal(x.interpretation.aspect,'color');
    assert.equal(x.interpretation.transform,null);
    assert.ok(!x.notes.some(y=>y.id==='LF-086'));
    assert.notDeepEqual(x.images,object.study.images);
    const trs=c.yong.name==='乾';
    if(trs)qualified++;
    for (const {study:s} of [object,material]){
      assert.equal(!!s.interpretation.transform,trs);
      assert.equal(s.notes.some(n=>n.id==='LF-086'),trs);
      if (trs) {
        changes.add(s.interpretation.transform.change);
        assert.equal(s.interpretation.method.id,'J36');
      }
    }
    assert.deepEqual(count.study.images.flatMap(x=>x.roles).sort(),['上互','下互']);
    assert.equal(location.study.mode,'locate');
    const end=c.changed[c.tiPosition==='upper'?'lower':'upper'];
    assert.equal(location.study.images[0].trigram,E.trigrams[end-1].name);
    assert.equal(location.study.images[0].column,'寻物');
  }
  assert.equal(qualified,48);
  assert.deepEqual([...changes].sort(),['乾变巽','乾变离','乾变兑'].sort());
  for(const [q,key,column] of [['是什么味道','taste','五味'],['是什么声音','sound','声音'],
    ['有什么用途','function','器用'],['猜是什么形状','shape','静物'],['是什么食物','food','饮食']]){
    const s=read('射覆，手里这件东西'+q).study;
    assert.equal(s.interpretation.aspect,key);
    assert.ok(s.images.every(x=>x.column===column));
  }
});

test('384 盘中两互永远对原体，判定环节不越时限，十六种生助与克制的来源各有条件',()=>{
  const found=new Set();
  for(const c of all){
    for (const [q,w] of [['一上车就有座吗','opening'],['这个月奖学金能发下来吗','deadline'],['最终能成交吗','final']]) {
      const r=read(q,c),v=r.study.interpretation;
      assert.equal(r.sourceStatus,'available');
      assert.equal(r.context.window,w);
      assert.equal(v.reference,c.ti.name);
      assert.equal(v.path[1].key,c.tiPosition);
      assert.equal(v.path[1].role,'体互');assert.equal(v.path[2].role,'用互');
      assert.equal(v.whole.base.name,c.base.name);
      assert.ok(v.method.rule&&v.method.check);
      assert.ok(v.formSource.includes(A.formPages));
      assert.equal(v.whole.changed.name,c.changed.name);
      for(const p of v.path) {
        assert.equal(p.relation,E.relation(c.ti.element,p.element).replace('用',''));
        assert.equal(p.form,A.tri(p.name).象理);
        assert.equal(p.direction,r.ruling.path.find(x=>x.key===p.key).direction);
        assert.equal(p.deciding,r.ruling.focus.includes(p.key));
        assert.equal(p.inWindow,r.detail.comparison.focus.includes(p.key));
      }
      const pivot=v.path.find(x=>x.key===v.pivot.key);
      assert.ok(pivot.inWindow);
      if(v.contrary)assert.ok(v.path.some(x=>x.key===v.contrary && x.inWindow && x.direction!==pivot.direction));
      assert.equal(!!v.source,['生体','克体'].includes(pivot.relation));
      if (v.source) {
        found.add(pivot.name+pivot.relation);
        assert.equal(v.source.cue,A.tri(pivot.name)[pivot.relation]);
      }
    }
  }
  assert.equal(found.size,16);
});

test('同一盘按问法改变取象，归妹之解与解之归妹不能颠倒',()=>{
  const q='地铁一上车能有座吗';
  const a=read(q),b=read(q,E.structure(4,6,1));
  assert.equal(a.ruling.orientation,'resistance');
  assert.equal(b.ruling.orientation,'support');
  assert.equal(a.study.caseMethod.id,'P20');
  const opening=a.study.interpretation.path[0];
  const answer=guide('他会回复消息吗').path[0];
  assert.equal(opening.form,answer.form);
  assert.match(opening.form,/上缺下实/);
  assert.match(opening.cue,/空座/);
  assert.match(answer.cue,/回应/);
  assert.equal(b.study.caseMethod.id,'P21');
  const s=read('地铁一路上能坐一段也算');
  assert.equal(s.context.window,'during');
  assert.equal(s.ruling.orientation,'support');
  assert.equal(read('这趟地铁全程能有座吗').ruling.orientation,'resistance');
  assert.equal(read('留在这班车还是去下一班有座').study.interpretation.mode,'choice');
  assert.equal(read('一上车有座吗').context.window,'opening');
  assert.equal(read('我能订到高铁票吗').topic,'transaction');
  const topics=[
    ['我今年奖学金能评上吗','selection'],['我本月的奖学金能发下来吗','payment'],
    ['报销单通过后本月能收到钱吗','payment'],['今晚有打款通知吗','reply'],
    ['能抢到裙子吗','trade'],['我的车能卖出去吗','sale'],
    ['订单今天能发货吗','dispatch'],['这件裙子发货消息今晚会有吗','reply'],
    ['我买到的裙子这周能送到吗','delivery'],['我的快递今天能到吗','delivery'],
    ['这个月能见到他吗','meeting'],['我的申请今天能通过吗','planning']
  ];
  for (const [ask,key] of topics) {
    const v=guide(ask);
    assert.equal(v.topic,key,ask);
    for (const p of v.path) assert.equal(p.cue,I.topics.get(key)[p.name],ask);
  }
  assert.notEqual(guide(topics[0][0]).target,guide(topics[1][0]).target);
  assert.equal(read('这事能行吗').study.interpretation.mode,'unclear');
  assert.equal(brief('这个月能拿到奖学金吗').reading.study.interpretation.mode,'unclear');
  assert.ok(brief('这个月能拿到奖学金吗').reading.analysis.clarifier);
  const unknown=brief('机器人能把花盆托起来吗').reading.study.interpretation;
  assert.ok(unknown.path.every(p=>p.cue));
  assert.ok(!JSON.stringify(unknown).includes('教材未提供'));
});

test('关于联系的线索优先信音，乾坤与艮的专栏差别可追溯',()=>{
  const seen=new Set();
  for(const c of all){
    const v=guide('他今天会回复消息吗',c);
    for (const p of v.path) {
      seen.add(p.name);
      assert.equal(p.reference.column,p.name==='艮'?'事意':p.name==='坤'?'音信':'信音');
      if (p.name==='震') assert.match(p.reference.cue,/许诺/);
      if (p.name==='艮') assert.match(p.reference.cue,/无专门/);
      assert.match(p.reference.source,/扫描页/);
    }
  }
  assert.equal(seen.size,8);
});

test('误断、校读与独立复盘分开，日常只移用辨别方法',()=>{
  const cases=C.find();
  assert.equal(new Set(cases.map(x=>x.id)).size,48);
  assert.equal(C.find('误断').length,4);
  assert.deepEqual(C.find('JP:卷二:54').map(x=>x.id),['P45']);
  assert.deepEqual(C.find('LF:149').map(x=>x.id),['P30','P31']);
  assert.deepEqual(C.find('P99'),[]);
  for(const x of cases){
    assert.ok(x.feedback&&x.original&&x.lesson&&x.process&&x.context);
    assert.ok(x.at.every(S.validLocation));
    assert.equal(json('lookup',x.id)[0].eligible,false);
    if (x.link) assert.ok(S.entry(x.link));
    if(x.kind==='校读'||x.kind==='定位'||x.kind==='辨误')assert.equal(x.usable,false);
    assert.ok(cli(['cases',x.id]).includes(x.feedback));
  }
  assert.match(cli(['case','P17']),/误断/);
  const home=read('家宅建屋怎么样',E.structure(4,3,3));
  const item=read('射覆，猜手里的东西',E.structure(4,3,3));
  assert.equal(home.study.caseMethod.id,'P10');
  assert.equal(item.study.caseMethod.id,'P24');
  for (const r of [home,item,read('今天天气会下雨吗',E.structure(4,5,3)),read('盒中物是什么形状')]){
    const x=r.study.caseMethod;
    if (!x)continue;
    const data=C.find(x.id)[0];
    assert.equal(data.usable,true);
    assert.deepEqual(Object.keys(x).sort(),['id','lesson','match']);
    assert.ok(!JSON.stringify(r.study).includes(data.feedback));
    assert.ok(!JSON.stringify(r.study).includes(data.original));
  }
  for(const n of [29,30]){
    const w=read('明天会下雨吗',S.getCase(S.exampleName(n)).chart).study;
    assert.equal(w.caseMethod.match,'same-chart');
    assert.equal(w.caseMethod.id,n===29?'P07':'P08');
  }
});

test('精读与简读同盘，直断不追问，高风险与天时隔离，字诀不进入两种起法',()=>{
  for (const q of ['我能抢到裙子吗','这件事怎么办','我丢的耳机在哪儿','射覆，猜材质',
    '本月能拿到奖学金吗','能否考上研究生','对方会不再联系我吗','我能停药吗','天会不会下雨','已经连下三天雨，今天能停吗']) {
    for (const input of [['character','梅'],['numbers','9','5','1'],['existing','雷泽归妹','初九']]) {
      const args=[...input,'--at','2026-12-21T15:00','--direct','--question',q];
      const x=json(...args,'--brief'),y=json(...args,'--compact');
      assert.deepEqual(x.chart,y.chart);
      assert.deepEqual(x.visual.rows,y.visual.rows);
      assert.deepEqual(x.visual.text,y.visual.text);
      assert.equal(x.reading.analysis.clarifier,null);
      assert.equal(x.reading.ruling?.orientation,y.reading.ruling?.orientation);
      assert.deepEqual(x.reading.study?.interpretation,y.reading.study?.interpretation);
      assert.doesNotMatch(JSON.stringify(x.reading),/拆字十法|测字十法|字画指迷|字头索引|心易六法|LF-071|HX-021/);
      assert.doesNotThrow(()=>cli([...args,'--brief']));
      if (x.reading.topic==='sensitive'){
        assert.equal(x.reading.study,null);assert.equal(x.reading.ruling,null);
      }
      if (x.reading.topic==='weather') {
        assert.equal(x.reading.study.interpretation.mode,'weather');
        assert.doesNotMatch(JSON.stringify(x.reading.study.interpretation),/体克|生体|原体|本用/);
        assert.equal(x.reading.weather.stages.length,3);
      }
    }
  }
  assert.throws(()=>cli(['existing','雷泽归妹','初九','--brief','--compact','--json']));
  assert.throws(()=>cli(['existing','雷泽归妹','初九','--brief','--details']));
  assert.equal(brief('我现在能停药吗').reading.study,null);
  assert.match(brief('杭州今天会不会下雨',E.structure(1,1,3)).reading.study.interpretation.summary,/未见坎/);
  assert.equal(brief('下雨会影响我航班起飞吗').reading.study.interpretation.mode,'progress');
});

test('资料缺损时跳过相关解读，排卦与基础方向保留',()=>{
  const input=String.raw`
    const fs=require('node:fs'),read=fs.readFileSync;
    fs.readFileSync=function(file,...args) {
      const raw=read.call(this,file,...args);
      if (['lifeng-images','hexagram-sense','reading-cases','lifeng-guides','reading-topics'].some(k=>String(file).endsWith(k+'.tsv')))return '损坏';
      return raw;
    };
    const {cli}=require('./scripts/meihua.cjs');
    const results=['他会回我吗','射覆，猜盒里什么味道','本月能收到奖学金吗'].map(q=>JSON.parse(cli(['existing','雷泽归妹','初九','--question',q,'--brief','--json'])));
    process.stdout.write(JSON.stringify(results));`;
  const results=JSON.parse(execFileSync(process.execPath,['-e',input],{cwd:root,encoding:'utf8'}));
  for(const x of results) {
    assert.equal(x.chart.changed.name,'雷水解');
    assert.equal(x.reading.sourceStatus,'partial');
    assert.ok(x.reading.missing.includes('reading-cases'));
    assert.equal(x.reading.study.caseMethod,null);
  }
  assert.equal(results[0].reading.study.interpretation,null);
  assert.ok(results[0].reading.ruling);
  assert.equal(results[1].reading.study.images.length,0);
});

test('问发放先看所等之物，通知、证件、钱与物流不互换，补充后保留原盘',()=>{
  const cases=[
    ['我今年能评上奖学金吗','selection','获评奖学金'],
    ['已评上了，这个月能收到奖学金发放通知吗','reply','收到所问的通知'],
    ['我的钱已经到账了，之后还会发通知吗','reply','收到所问的通知'],
    ['奖学金评上以后，证书什么时候发下来','planning','证书实际发放'],
    ['我的考试已经通过了，什么时候拿证','planning','实际取得证件'],
    ['资格证会发下来吗','planning','资格证实际发放'],
    ['我已收到打款通知，今天能收到钱吗','payment','实际到账'],
    ['学业奖学金评上了，这个月能拿到吗','payment','实际到账'],
    ['研究生奖学金申请通过后几时能领到','payment','实际到账'],
    ['商家已经发货了，今天能收到吗','delivery','包裹送到指定地点'],
    ['他会不会不再联系我','reply','对方实际联系我']
  ];
  for (const [q,key,target] of cases) {
    const x=brief(q),r=x.reading;
    assert.equal(x.chart.base.name,'雷泽归妹');
    assert.equal(r.study.interpretation.topic,key,q);
    assert.equal(r.study.interpretation.target,target,q);
    assert.equal(r.event.payout,key==='payment',q);
    if (key!=='payment') assert.doesNotMatch(r.analysis.clarifier||'',/财务|打款/);
  }
  assert.equal(read('我的证件丢了，能找回吗').topic,'lost');
  assert.equal(read('什么时候和对象领证').topic,'marriage');
  assert.equal(guide('我的钱已经到账了，明天我能买到裙子吗').topic,'trade');
  assert.equal(read('我已收到打款通知，今天能收到钱吗').analysis.clarifier,null);
  assert.equal(read('他会不会不再联系我').event.polarity,'absence');
  for(const q of ['能办成吗','我们这件事能成吗','我这件事情能不能办成','这事如何']){
    const r=read(q);
    assert.equal(r.study.interpretation.mode,'unclear');
    assert.equal(r.ruling.orientation,'undetermined');
    assert.ok(r.analysis.clarifier);
    assert.equal(read(q,chart,{direct:true}).analysis.clarifier,null);
  }
});

test('李注困之讼、泰之临只在对应动侧借法，不因卦名预设方向',()=>{
  for (const [a,b,n,ending,id,relation,orientation] of [
    [2,6,6,'天水讼','P30','生体','support'],[8,1,3,'地泽临','P31','体生','resistance']
  ]) {
    const c=E.structure(a,b,n);
    assert.equal(c.changed.name,ending);
    const r=read('仅看卦名就能判断吗',c);
    assert.equal(r.ruling.orientation,orientation);
    assert.equal(r.study.caseMethod.id,id);
    assert.equal(r.study.caseMethod.match,'analogy');
    assert.equal(r.study.interpretation.path[0].relation,relation);
    assert.equal(r.study.interpretation.path.at(-1).relation,relation);
    assert.notEqual(read('仅看卦名就能判断吗',E.structure(a,b,n-1)).study.caseMethod?.id,id);
    assert.notEqual(read('地铁上车就有座吗',c).study.caseMethod?.id,id);
    assert.notEqual(read('今天会下雨吗',c).study.caseMethod?.id,id);
  }
  let mixed=0;
  for(const c of all) {
    const r=read('我能抢到裙子吗',c),v=r.study.interpretation;
    if(r.ruling.orientation==='undetermined'||!r.ruling.contrary.length) continue;
    mixed++;
    assert.equal(v.pivot.key,'end');
    assert.ok(r.ruling.contrary.includes(v.contrary));
  }
  assert.ok(mixed);
  const msg=cli(['existing','雷泽归妹','初九','--question','地铁一上车有座吗','--brief']);
  assert.match(msg,/可能情形.*有人起身/);
});

test('天气区别已降雨、尚未降雨、未来假设和未知状态，后两者不当作实况',()=>{
  const c=E.structure(1,1,3);
  for(const [q,state,target] of [
    ['正在下雨，还能下多久','ongoing','duration'],
    ['刚开始下雨了，大概什么时候停','ongoing','stop'],
    ['已经连续下雨三天，今天会停雨吗','prolonged','stop'],
    ['明天会连续下三天雨吗','unknown','duration'],
    ['明天会一直下雨吗','unknown','duration'],
    ['如果下雨，会持续多久','conditional','duration'],
    ['一直没下雨，明天会停雨吗','dry','stop']
  ]) {
    const r=read(q,c);
    assert.equal(r.weather.state,state,q);
    assert.equal(r.weather.target,target,q);
    const summary=r.study.interpretation.summary;
    assert.equal(r.ruling,null);
    if (['ongoing','prolonged'].includes(state)) {
      assert.doesNotMatch(summary,/未落雨|先辨眼下是否|难支持落雨/);
      assert.equal(r.analysis.clarifier,null);
    } else assert.doesNotMatch(summary,/已知正在下雨|已有久雨条件/);
    if (state==='conditional') assert.match(summary,/假设/);
  }
});

test('原盘详解把人物、衣色、上下装分清，保留九四的相反线索',()=>{
  const input=['existing','离为火','九四','--changed','山火贲','--mutual','泽风大过',
    '--opposite','坎为水','--reversed','离为火','--body','下','--source','screenshot'];
  const q='出门见到的第一位路人是男是女，上衣和裤子分别什么颜色？';
  const args=[...input,'--question',q];
  const full=json(...args,'--compact');
  const slim=json(...args,'--brief','--direct');
  assert.equal(full.chart.clock,null);
  assert.equal(full.chart.relation,'比和');
  assert.deepEqual(full.visual.rows.map(x=>x.bits),['10101','01010','11001','11101','01010','10101']);
  assert.deepEqual(full.chart,slim.chart);
  for (const {reading:r} of [full,slim]) {
    assert.equal(r.context.goal,'identify');
    assert.equal(r.sourceStatus,'available');
    assert.equal(r.ruling,null);
    assert.equal(r.analysis.questionsLeft,0);
    assert.equal(r.analysis.clarifier,null);
    const {interpretation:v,images,application}=r.study;
    assert.equal(application.id,'symbols');
    assert.deepEqual(v.aspects.map(x=>x.kind),['person','attire']);
    assert.deepEqual(v.aspects[1].parts,['上装','下装']);
    assert.deepEqual(v.movement,{line:'九四',side:'upper',from:'离',to:'艮',unchanged:'离',mutual:['兑','巽']});
    const cues=kind=>Object.fromEntries(images.filter(x=>x.aspect===kind).map(x=>[x.trigram,x]));
    const person=cues('person'),clothes=cues('attire');
    assert.deepEqual(person.离.roles,['原体','本用']);
    assert.match(person.离.cue,/中女/);
    assert.match(person.兑.cue,/少女/);
    assert.match(person.巽.cue,/长女/);
    assert.match(person.艮.cue,/少男/);
    assert.equal(clothes.离.cue,A.image('离','衣物','卦应').取意);
    assert.deepEqual(clothes.艮.roles,['变用']);
    assert.equal(clothes.离.level,'garment-color');
    assert.equal(clothes.兑.level,'garment');
    assert.equal(clothes.巽.level,'garment');
    assert.match(clothes.艮.source,/170/);
    assert.ok(!images.some(x=>x.trigram==='坎'||x.column==='射色'));
    assert.ok(!JSON.stringify(v).includes('黑裤'));
  }
  for (const view of [[],['--details'],['--brief']]){
    const txt=cli([...args,...view]);
    assert.ok(txt.includes('中女')&&txt.includes('红紫')&&txt.includes('少男'));
  }
});

test('人物和衣着不串栏，384 盘的动侧和角色都能还原，不预置路人答案',()=>{
  const names=new Set();
  for(const c of all){
    const r=read('第一位路人性别、上衣颜色是什么',c);
    const {interpretation:v,images}=r.study;
    assert.equal(r.sourceStatus,'available');
    assert.deepEqual(v.aspects[1].parts,['上装']);
    const step=v.movement;
    assert.equal(step.side,c.tiPosition==='upper'?'lower':'upper');
    assert.equal(step.line,c.movingName);
    assert.equal(step.from,c.yong.name);
    assert.equal(step.unchanged,c.ti.name);
    assert.equal(step.to,E.trigrams[c.changed[step.side]-1].name);
    for(const kind of ['person','attire']){
      const group=images.filter(x=>x.aspect===kind);
      assert.equal(new Set(group.map(x=>x.trigram)).size,group.length);
      assert.deepEqual(group.flatMap(x=>x.roles).sort(),['原体','本用','上互','下互','变用'].sort());
      for(const x of group) {
        names.add(x.trigram);
        const raw=kind==='person'?A.image(x.trigram,'人物'):
          A.image(x.trigram,'衣物','卦应')||A.image(x.trigram,'衣服','卦应')||A.image(x.trigram,'五色');
        assert.equal(x.cue,raw.取意);
        assert.equal(x.source,A.lf(raw.扫描页));
        if(kind==='attire' && raw.栏==='五色')assert.equal(x.level,'indirect');
      }
    }
  }
  assert.equal(names.size,8);
});

test('只问一项不添其他项，手中物按射色，多个物性可一起查，其他问题沿用原范围',()=>{
  const kinds=q=>guide(q).aspects.map(x=>x.kind);
  assert.deepEqual(kinds('遇见的第一个人是男生还是女生'),['person']);
  assert.deepEqual(kinds('那人的上衣是红色吗'),['attire']);
  assert.deepEqual(kinds('那个人穿红色还是黑色的上衣'),['attire']);
  assert.deepEqual(kinds('射覆，路人外套颜色'),['attire']);
  assert.deepEqual(kinds('我手里的东西是什么颜色'),['color']);
  assert.deepEqual(kinds('猜猜手里这件衣服是什么颜色'),['color']);
  assert.deepEqual(kinds('射覆，盒里的东西是什么颜色、什么材质和形状'),['color','material','shape']);
  const multi=read('射覆，猜颜色和材质',E.structure(1,3,5));
  assert.ok(multi.study.interpretation.transform);
  assert.ok(multi.study.notes.some(n=>n.id==='LF-086'));
  assert.deepEqual(new Set(multi.study.images.map(x=>x.column)),new Set(['射色','质用']));
  assert.notEqual(read('我该选什么颜色的裙子').context.goal,'identify');
  assert.notEqual(read('我出门要穿什么颜色的衣服比较好').context.goal,'identify');
  assert.equal(read('我能抢到那件红色上衣吗').topic,'transaction');
  assert.equal(read('我的上衣丢了，在哪里').context.goal,'locate');
  assert.equal(read('今晚的地铁一上车会有座吗').context.window,'opening');
  assert.equal(read('明天会下雨吗').topic,'weather');
  assert.equal(read('射覆，穿什么颜色衣服能治病，能否停药').topic,'sensitive');
});
