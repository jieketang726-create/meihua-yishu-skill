'use strict';
const {applyLesson}=require('./learning.cjs');
const {entry,version,idName:lf,compareName:hx,exampleName:eg,canGuide}=require('./study.cjs');

// Position tells us which side a mutual trigram belongs to. Keep the original subject
// for the relationship, just as in dynamics.positions() and ruling.resolve().
function mutualReading(chart,parts) {
  if (!canGuide(entry(lf(70))) || !parts) return null;
  const bodySide=chart.tiPosition;
  function pick(side) {
    const part=parts.find(p=>p.key===side);
    return {side,trigram:part.name,element:part.element,relation:part.relation};
  }
  return {source:lf(70),reference:chart.ti.name,element:chart.ti.element,
    body:pick(bodySide),use:pick(bodySide==='upper'?'lower':'upper')};
}

function weatherNotes(sky) {
  // A counterexample is a question to check in the same stage, never a new weather vote.
  const pairs=[
    ['坎','坤艮','土与坎同见，水意可能受制，有云未必落雨。'],
    ['离','坎','水火同见，明暗和落雨需分时段看。'],
    ['巽震','乾兑','金木同见，风雷的表现可能受限。']
  ];
  const checks=[];
  for (const {role,upper:a,lower:b} of sky.stages) {
    for (const [x,y,note] of pairs) {
      if ((x.includes(a)&&y.includes(b))||(x.includes(b)&&y.includes(a))) {
        checks.push({role,pair:a+b,note,sources:[lf(58),hx(35)].filter(id=>canGuide(entry(id)))});
      }
    }
  }
  return checks;
}

const O=require('./object-reading.cjs');
const {interpretation}=require('./interpretation.cjs');
const casebook=require('./casebook.cjs');
function topicPlan(r,q) {
  const {topic,context:c,domain,event,detail}=r;
  if (topic==='transaction') return [[r.studyId,hx(25)],[45]];
  if (event?.parcel==='delivery') return [[lf(45),lf(20),hx(36)],[53]];
  if (event?.parcel==='dispatch') return [[lf(44),lf(20),hx(36)],[51]];
  if (event?.payout) return [[lf(42),hx(50)],[53]];
  if (c?.scene==='system'||c?.goal==='recovery') return [[lf(20),hx(57),hx(50)],[]];
  if (c?.scene==='seat') return [[lf(29),hx(13),lf(61)],[]];
  if (domain?.id==='school-choice'||domain?.id==='job-choice') return [[lf(20),hx(4),lf(52)],[]];
  if (c?.goal==='reply' || c?.scene==='reply' || domain?.stage==='reply') return [[lf(45),lf(20)],[53]];
  if (domain?.id==='competition') return [[lf(75),lf(30)],[72,74,75]];
  if (domain?.id==='relationship' || topic==='marriage') return [[lf(37),lf(52)],[38,37]];
  if (topic==='recognition' || ['education','civil','job'].includes(domain?.id) || c?.scene==='slot') return [[lf(41),hx(25)],[41]];
  if (/奖学金|补助|补贴/.test(q) && /拿到|领到|得到|获得/.test(q)) return [[lf(20),lf(41),lf(42)],[]];
  if (topic==='planning') return [[lf(40),hx(25)],[]];
  if (topic==='travel') {
    return /回来|回家|归来|返程|行人|归期/.test(q)
      ? [[lf(45),hx(36),hx(43)],[53]] : [[lf(44),hx(36)],[51,37]];
  }
  if (topic==='meeting') return [[lf(46),hx(36),lf(119)],[17]];
  if (topic==='lost') return [[lf(47),hx(15)],[58,7]];
  if (/家宅|租房|房屋|住房|搬家|迁居|修房|屋舍/.test(q)) return [[lf(36),lf(57)],[32,33]];
  if (/宴会|饭局|聚餐|请客|吃饭|赴宴|请我吃|饮食/.test(q)) return [[lf(39),hx(14),lf(79)],[8]];
  if (/器物|会坏|耐用|能用多久|使用寿命/.test(q)) return [[lf(65),lf(77)],[]];
  if (/回家|归来|回来|返程|行人|归期/.test(q)) return [[lf(45),hx(36),hx(43)],[53]];
  if (/合作|合伙|配合|谁帮|帮我|能帮|依靠/.test(q)) return [[lf(52),lf(27)],[]];
  if (c?.scene==='application'||c?.scene==='work'||/签合同|签约|订合约/.test(q)) return [[lf(40),hx(25)],[]];
  if (c?.goal==='deadline') return [[lf(77),lf(68)],[]];
  if (c?.goal==='choice') return [[lf(20),hx(4),lf(52)],[]];
  if (detail?.mediation.bridges.some(b=>b.inFocus)) return [[lf(69),lf(29)],[70,71]];
  if (detail?.mediation.chains.some(b=>b.inFocus)) return [[lf(57),hx(59)],[63,64]];
  return [[lf(27),lf(20),hx(6)],[]];
}
function select(chart,r,q='',options={}) {
  if (r.topic==='sensitive') return null;
  const missing=new Set();
  const notes=[],examples=[],images=[];
  const advice=(...keys)=>{
    for (const id of keys) {
      if (!id || notes.some(note=>note.id===id) || notes.length>=4) continue;
      const card=entry(id);
      if (!canGuide(card)) { missing.add(id); continue; }
      notes.push({id,title:card.title,summary:card.summary,limit:card.limit});
    }
  };
  const sample=(...ids)=>{
    // Compare a method only within the intended topic. The old answer does not enter any score.
    const rows=ids.map(n=>eg(n)).map(id=>{
      const row=entry(id);
      if (!row) {missing.add(id);return null;}
      if (row.status!=='single') return null;
      if (!row.transfer) {missing.add(id);return null;}
      return row;
    }).filter(Boolean);
    const match=rows.find(row=>row.given.base===chart.base.name && row.check.moving===chart.movingLine);
    const item=match||rows.find(row=>row.given.base===chart.base.name)||rows[0];
    if (item) examples.push({id:item.id,match:match?'same-chart':'analogy',method:item.transfer});
  };
  let mutual=null,checks=[],primary;
  const mode=r.imagery?.mode;
  const question=mode==='identify'?O.aspect(q):null;
  if (mode==='weather') {
    const sky=r.weather;
    advice(lf(31));
    const snow=/雪|霜|寒潮|冰雹/.test(q);
    if (snow) advice(lf(35));
    if (sky.stop.length || (sky.target==='stop'&&sky.stages.some(s=>s.upper==='艮'||s.lower==='艮'))) advice(lf(32));
    checks=weatherNotes(sky);
    if (checks.length) {
      for (const id of [lf(58),hx(35)]) if (!canGuide(entry(id))) missing.add(id);
      checks=checks.filter(x=>x.sources.length>0);
    }
    if (checks.length && canGuide(entry(lf(58)))) advice(lf(58));
    if (['rain','clear'].includes(sky.target)) advice(lf(34));
    if (sky.target==='other') advice(lf(33));
    if (sky.stop.length) advice(hx(20));
    if (snow) sample(31);
    else if (chart.base.name==='雷风恒'&&['rain','clear'].includes(sky.target)) sample(29,30);
    else if (chart.base.name==='地天泰' && sky.rain.length) sample(31);
  } else if (mode==='identify' || mode==='locate') {
    images.push(...O.shapeHints(r.imagery,question,missing));
    if (mode==='locate') {
      advice(lf(48),lf(49),hx(15));
      if (r.event?.place) advice(hx(44));
      sample(56,54);
    } else {
      const {kind}=question;
      const attrs=[question,...question.others];
      const has=k=>attrs.some(x=>x.kind===k);
      const appearance=has('person')||has('attire');
      // The four-note budget favours an actual transition over general reading tips.
      if (attrs.some(x=>O.transform(r.imagery,x))) advice(lf(86));
      if (attrs.some(x=>O.combine(r.imagery,x))) advice(lf(81));
      if (appearance) advice(lf(10),lf(20));
      if (has('count')) advice(lf(89));
      if (has('color')||attrs.some(x=>x.color)) advice(lf(17));
      if (has('material')) advice(lf(84));
      if (has('food')||has('taste')) advice(lf(39),hx(14),hx(60));
      if (has('sound')) advice(lf(15),lf(74));
      if (has('material')) advice(hx(46));
      advice(lf(80));
      if (has('color')) advice(lf(87));
      if (has('shape')) advice(hx(54));
      if (['identify','shape','material','function'].some(has)) advice(lf(88));
      if (!appearance && !['food','taste','sound','color','count'].includes(kind)) sample(81,92,3,76,77);
      else if (kind==='count') sample(90,91);
    }
  } else {
    const [base,similar]=topicPlan(r,q);
    primary=base[0];
    advice(...base);
    if (options.observation==='none') advice(hx(16));
    if (options.observation && options.observation!=='none') {
      advice(options.observation==='heard'?hx(10):options.observation==='mixed'?hx(56):lf(73),
        options.observation==='seen'?hx(45):lf(51));
    }
    const d=r.detail, effect=chart.relation.replace('用','');
    if (r.context?.goal==='deadline'||r.context?.window==='deadline') advice(lf(77));
    if (d?.mediation.bridges.some(b=>b.inFocus)) advice(lf(69));
    else if (d?.mediation.chains.some(b=>b.inFocus)) advice(lf(57));
    if (d?.parts.at(-1).relation!==effect) advice(lf(29));
    if (effect==='体克' && ['planning','travel','lost','meeting'].includes(r.topic)) advice(lf(119));
    if (r.event?.place) advice(lf(54),hx(8));
    if (d?.season.month.dominant) advice(d.season.month.dominant==='火'?lf(19):lf(59));
    if (similar.length) sample(...similar);
    mutual=mutualReading(chart,d?.parts);
    if (!mutual) missing.add(lf(70));
  }
  const application=applyLesson(r,q,options,primary,missing,question);
  const guide=interpretation(chart,r,q,application,mutual,question,missing);
  const caseMethod=casebook.method(chart,r,application,guide,missing,q);
  return {version:version||null,mode,notes,mutual,images,checks,examples,application,interpretation:guide,caseMethod,missing:[...missing]};
}
module.exports={select};
