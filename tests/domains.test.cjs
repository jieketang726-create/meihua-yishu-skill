'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../skills/meihua-yishu/scripts/engine.cjs');
const {validateOptions} = require('../skills/meihua-yishu/scripts/context.cjs');
const {evidence} = require('../skills/meihua-yishu/scripts/knowledge.cjs');
const {positions} = require('../skills/meihua-yishu/scripts/dynamics.cjs');
const {domains,domainTopic,inferTopic,describeDomain} = require('../skills/meihua-yishu/scripts/domains.cjs');
const data = require('../skills/meihua-yishu/references/data/domains.json');

const chart = E.byNumbers([6,3,5],'2026-12-21T09:00');
const inspect = (q,options={},intent) => evidence(chart,q,undefined,intent,options);

test('考研、升学：渠道不等于轮次，中途进展不当作录取',()=>{
  for (const [q,stage] of [
    ['初试过线吗','exam'], ['能过国家线吗','national-line'], ['能過國家線嗎','national-line'],
    ['考研能过院校线吗','school-line'], ['考研复试线能过吗','school-line'],
    ['初试已过线，能进复试吗','shortlist'], ['考研能入围吗','shortlist'],
    ['一志愿复试能通过吗','retest'], ['已入围，能通过复试吗','retest'],
    ['进了复试，能通过吗','retest'], ['调剂有资格吗','transfer-entry'],
    ['一志愿能拟录取吗','first-provisional'], ['第一志愿能拟录取吗','first-provisional'],
    ['已收到复试通知，能进拟录取名单吗','provisional'], ['拟录取了吗','provisional'],
    ['一志愿没过，调剂能成功吗','transfer'], ['调剂成功吗','transfer'],
    ['调剂申请资格有吗','transfer-entry'], ['能进调剂复试吗','transfer-shortlist'],
    ['调剂复试能通过吗','retest'], ['调剂后能拟录取吗','transfer-provisional'],
    ['排除调剂，一志愿能否录取','first-final'], ['一志愿最终录取吗，不算调剂','first-final'],
    ['一志愿能拟录取吗，调剂不算','first-provisional'], ['一志愿落选，调剂能否最终录取','transfer-final'],
    ['调剂能录取吗，不考虑第一志愿','transfer'], ['调剂最终能拟录取吗','transfer-provisional'],
    ['一志愿能正式录取吗','first-final'], ['已经拟录取了，最终能正式录取吗','final']
  ]) {
    assert.equal(inferTopic(q),'recognition',q);
    const {topic,context,domain,detail,analysis} = inspect(q);
    assert.equal(topic,'recognition',q);
    assert.equal(domain.id,'education',q);
    assert.equal(domain.stage,stage,q);
    assert.equal(detail.comparison.target,domain.target,q);
    assert.equal(analysis.clarifier,null,q);
    assert.notEqual(context.window,'opening',q);
    assert.ok(domain.target && domain.checks.length>=2);
  }
  assert.equal(inspect('第一志愿能拟录取吗').context.window,'unspecified');
  assert.equal(inspect('一志愿最终录取吗，不算调剂').context.window,'final');
  assert.equal(inspect('考研首轮能入围吗').context.window,'opening');
  assert.equal(inspect('考研第一轮已结束，最终能正式录取吗').context.window,'final');
  assert.equal(inspect('一志愿本周能拟录取吗').context.window,'deadline');
  assert.equal(inspect('考研能入围吗',{window:'during'}).context.window,'during');
  assert.equal(inspect('没过一志愿，只问调剂能否成功').domain.stage,'transfer');
  assert.equal(inspect('一志愿已拟录取，只关心今天能否收到通知').context.goal,'reply');
});

test('考公、求职、感情与比赛按实际目标分开',()=>{
  for (const [q,id,stage] of [
    ['考公笔试能过吗','civil','written'], ['省考能进面吗','civil','shortlist'],
    ['国考进面了，面试能过吗','civil','interview'], ['考编能进拟聘公示吗','civil','provisional'],
    ['事业编能上岸吗','civil','final'], ['简历筛选能过吗','job','screen'],
    ['校招能进终面吗','job','shortlist'], ['公司复试能过吗','job','interview'],
    ['终面后能拿到ＯＦＦＥＲ吗','job','offer'], ['拿到offer了，能顺利入职吗','job','onboard'],
    ['试用期能转正吗','job','probation'], ['前任会重新联系我吗','relationship','contact'],
    ['分手后会见面吗','relationship','meet'], ['已经复联，能复合吗','relationship','reconcile'],
    ['已经复合，能稳定维持吗','relationship','sustain'], ['篮球比赛这场能赢吗','competition','win'],
    ['竞赛能进决赛吗','competition','advance'], ['比赛能获奖吗','competition','award'],
    ['进入决赛，能夺冠吗','competition','champion']
  ]) {
    const {domain} = inspect(q);
    assert.equal(domain?.id,id,q);
    assert.equal(domain.stage,stage,q);
  }
  assert.equal(inferTopic('和前任能复合吗'),'general');
  assert.equal(inferTopic('跟前任能约见面吗'),'meeting');
  assert.equal(inspect('试用期能转正吗').context.goal,'result');
  assert.equal(inspect('前任会恢复联系吗').context.goal,'result');
  assert.equal(inspect('求职后今天能收到面试通知吗').domain.stage,'reply');
  assert.equal(inspect('考研能录取吗',{},'reply').domain.stage,'reply');
});

test('选择题保持同一目标，明确选择专题时可以不传原问',()=>{
  for (const [q,id] of [['甲校还是乙校更适合我','school-choice'],['两个专业选哪个','school-choice'],
    ['工作选甲公司还是乙公司','job-choice'],['两个offer选哪个更稳','job-choice']]) {
    const {domain,context} = inspect(q);
    assert.equal(inferTopic(q),'general',q);
    assert.equal(domain?.id,id,q);
    assert.equal(context.goal,'choice');
    assert.equal(inspect('',{domain:id}).context.goal,'choice');
    assert.match(domain.checks.join(''),/事先/);
  }
  assert.equal(inspect('工作还是没回复吗').context.goal,'reply');
  assert.equal(inspect('今天能拿到offer吗',{domain:'education'}).domain.id,'education');
});

test('专题数据完整；类比仅取实际出现的单卦，不增加卦盘或引文',()=>{
  assert.deepEqual([...domains].sort(),Object.keys(data.domains).sort());
  const original = JSON.stringify(chart);
  for (const id of domains) {
    validateOptions(domainTopic(id),undefined,{domain:id});
    const entry = data.domains[id];
    assert.deepEqual(Object.keys(entry.images).sort(),[...'乾兑离震巽坎艮坤'].sort());
    assert.ok(Object.values(entry.stages).every(pair=>pair.length===2 && pair.every(Boolean)));
    const {topic,domain} = inspect('',{domain:id});
    assert.equal(topic,domainTopic(id));
    assert.ok(domain.summary.length>0 && domain.summary.length<=2);
    assert.match(domain.origin,/项目类比.*非古籍/);
    assert.equal(new Set(domain.images.map(i=>i.trigram)).size,domain.images.length);
    assert.deepEqual(domain.images.flatMap(i=>i.roles).sort(),positions(chart).map(p=>p.key).sort());
    for (const image of domain.images) {
      assert.equal(image.analogy,entry.images[image.trigram]);
      assert.ok(!('source' in image));
    }
  }
  assert.equal(JSON.stringify(chart),original);
  assert.ok(!JSON.stringify(inspect('小明考研能过国家线吗')).includes('小明'));
  assert.equal(domainTopic('__proto__'),undefined);
  assert.throws(()=>validateOptions('general',undefined,{domain:'unknown'}),/--domain/);
});

test('只作匹配专题的补充，失物、交易、天气、婚事和重大决定各守原题',()=>{
  for (const q of ['复合材料能通过验收吗','今天能抢到比赛门票吗','比赛会延期吗','考研准考证丢了能找回吗',
    '分手后还能结婚吗','地铁全程有座吗','新的项目本周能交付吗']) {
    assert.equal(inferTopic(q),undefined,q);
    assert.equal(inspect(q).domain,null,q);
  }
  for (const topic of ['sensitive','weather']) {
    assert.equal(describeDomain(chart,'考研',topic,null,{domain:'education'}),null);
  }
  assert.equal(inspect('考研要不要停药',{domain:'education'}).domain,null);
});
