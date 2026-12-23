'use strict';
const {trigrams,relation}=require('./engine.cjs');
const {entry,version,idName:lf,imgName,compareName:hx,exampleName:eg,canGuide}=require('./study.cjs');

// relation(a,b) is defined for a=体. Here the reference changes, so use explicit subjects.
function compare(ref,other) {
  const kind=relation(ref.element,other.element);
  const terms={
    比和: ['equal',ref.name===other.name?'两者皆为'+ref.name+ref.element:ref.name+'与'+other.name+'同属'+ref.element],
    体克用:['controls',ref.name+ref.element+'克'+other.name+other.element],
    用克体:['controlled',other.name+other.element+'克'+ref.name+ref.element],
    体生用:['gives',ref.name+ref.element+'生'+other.name+other.element],
    用生体:['receives',other.name+other.element+'生'+ref.name+ref.element]
  };
  const [effect,text]=terms[kind];
  return {reference:ref.name,element:ref.element,effect,text};
}
function compareMutual(chart) {
  const links=[lf(70),lf(71)];
  if (!canGuide(entry(lf(70))) || entry(lf(71))?.use!=='对读') return null;
  const bodySide=chart.tiPosition;
  const useSide=bodySide==='upper'?'lower':'upper';
  const body=trigrams[chart.mutual[bodySide]-1];
  const use=trigrams[chart.mutual[useSide]-1];
  const old=compare(chart.ti,use);
  const alt=compare(chart.yong,use);
  const different=old.effect!==alt.effect;
  const label=useSide==='upper'?'上互':'下互';
  const note=different
    ? label+use.name+'是用互。梅间对原体看，'+old.text+'。李峰本对本用看，'+alt.text+'。后者说的是所问一方的处境。'
    : '体用同属'+chart.ti.element+'，用互的生克方向一致，李峰本仍将它归在本用一侧。';
  return {sources:links,body:{side:bodySide,trigram:body.name,both:compare(chart.ti,body)},
    use:{side:useSide,trigram:use.name,default:old,lifeng:alt},different,note};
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

const shapeNames={upper:'上互',lower:'下互',body:'原体',use:'本用',end:'变用'};
function shapeHints(view,missing){
  const locate=view.mode==='locate';
  const seen=new Map();
  const roles=locate?['end','upper','lower']:['body','use','upper','lower','end'];
  for (const role of roles) {
    const part=view.parts.find(p=>p.key===role);
    if (!part) continue;
    const id=imgName(part.number);
    const r=entry(id);
    if (!r?.features || r.features.trigram!==part.name) {missing.add(id);continue;}
    if (seen.has(id)) {seen.get(id).roles.push(shapeNames[role]);continue;}
    const f=r.features;
    const cue=locate ? (role==='end'?f.direction+'，':'')+f.place+'，'+f.shape :
      f.shape+'。'+f.action;
    const also=[];
    for (const k of r.related||[]) {
      const item=entry(k);
      if (canGuide(item) && item.imageHints?.[view.mode]) also.push({id:k,cue:item.imageHints[view.mode]});
      else missing.add(k);
    }
    seen.set(id,{id,roles:[shapeNames[role]],trigram:f.trigram,cue,also});
  }
  return [...seen.values()];
}
function topicPlan(r,q) {
  const {topic,context:c,domain,event,detail}=r;
  if (event?.payout) return [[lf(42),hx(50)],[]];
  if (c?.scene==='system'||c?.goal==='recovery') return [[lf(20),hx(57),hx(50)],[]];
  if (c?.scene==='seat') return [[lf(29),hx(13),lf(61)],[]];
  if (domain?.id==='school-choice'||domain?.id==='job-choice') return [[lf(20),hx(4),lf(52)],[]];
  if (c?.goal==='reply' || c?.scene==='reply' || domain?.stage==='reply') return [[lf(45),lf(20)],[53]];
  if (domain?.id==='competition') return [[lf(75),lf(30)],[72,74,75]];
  if (domain?.id==='relationship' || topic==='marriage') return [[lf(37),lf(52)],[38,37]];
  if (topic==='transaction') return [[lf(43),hx(25)],[45]];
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
  if (/合作|合伙|配合|谁帮|依靠/.test(q)) return [[lf(52),lf(27)],[]];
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
  const notes=[],examples=[],images=[],comparisons=[];
  const advice=(...keys)=>{
    for (const id of keys) {
      if (!id || notes.some(note=>note.id===id) || notes.length>=4) continue;
      const card=entry(id);
      if (!canGuide(card)) { missing.add(id); continue; }
      notes.push({id,title:card.title,summary:card.summary,limit:card.limit});
    }
  };
  const contrast=no=>{
    const id=typeof no==='number'?lf(no):no;
    const row=entry(id);
    if (!row || row.use!=='对读') {missing.add(id);return;}
    comparisons.push({id,title:row.title,summary:row.summary,limit:row.limit});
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
  let mutual=null,checks=[];
  const mode=r.imagery?.mode;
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
    images.push(...shapeHints(r.imagery,missing));
    if (mode==='locate') {
      advice(lf(48),lf(49),hx(15));
      if (r.event?.place) advice(hx(44));
      if (/夹在|缝隙|夹缝|缝里|夹层/.test(q)) contrast(hx(40));
      sample(56,54);
    } else {
      const food=/食物|饭|餐|吃|菜|饮料|喝/.test(q);
      if (food) advice(lf(39),hx(14),hx(60));
      const material=/材质|材料|金属|木头|加工|什么做的/.test(q);
      if (/几个|几件|多少个|数量|层数|几层|枚数/.test(q)) contrast(hx(47));
      const form=/朝向|开口|仰|倒扣|形状|外形/.test(q);
      advice(lf(80),lf(88),lf(86),material?hx(46):form?hx(54):hx(7));
      if (!food) sample(81,92,3,76,77);
    }
  } else {
    const [base,similar]=topicPlan(r,q);
    advice(...base);
    if (options.observation==='none') advice(hx(16));
    if (options.observation && options.observation!=='none') {
      advice(options.observation==='heard'?hx(10):options.observation==='mixed'?hx(56):lf(73),
        options.observation==='seen'?hx(45):lf(51));
    }
    const d=r.detail, effect=chart.relation.replace('用','');
    if (r.topic==='transaction'&&effect==='体克') contrast(hx(21));
    if (r.topic==='travel' && /上船|登船|轮渡|坐船|坐渡轮/.test(q)) contrast(hx(39));
    if (r.context?.goal==='deadline'||r.context?.window==='deadline') advice(lf(77));
    if (d?.mediation.bridges.some(b=>b.inFocus)) advice(lf(69));
    else if (d?.mediation.chains.some(b=>b.inFocus)) advice(lf(57));
    if (d?.parts.at(-1).relation!==effect) advice(lf(29));
    if (effect==='体克') advice(lf(119));
    if (r.event?.place) advice(lf(54),hx(8));
    if (d?.season.month.dominant) advice(lf(59));
    if (similar.length) sample(...similar);
    mutual=compareMutual(chart);
    if (!mutual) {
      if (!canGuide(entry(lf(70)))) missing.add(lf(70));
      if (entry(lf(71))?.use!=='对读') missing.add(lf(71));
    }
  }
  if (chart.method==='character' && mode!=='weather') contrast(7);
  if (chart.base.number<=2 && r.topic!=='weather') contrast(4);
  return {version:version||null,mode,notes,comparisons,mutual,images,checks,examples,missing:[...missing]};
}
module.exports={select,compareMutual};
