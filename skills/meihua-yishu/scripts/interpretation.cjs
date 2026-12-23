'use strict';
// A second pass over an immutable chart. Resolve the question and time window
// first. Only then suggest *how* a force could act, never rescore the event.
const S=require('./study.cjs');
const A=require('./atlas.cjs');
const O=require('./object-reading.cjs');
const rows=A.readRows('reading-topics','专题 依据 所问 易混 乾 兑 离 震 巽 坎 艮 坤',21,
  r=>/^[a-z]+$/.test(r.专题) && /^LF-\d{3}$/.test(r.依据),r=>r.专题);
const topics=new Map(rows.map(x=>[x.专题,x]));
const movement={比和:'彼此有共同条件，仍待实际交接',克体:'外在条件压住这一步',生体:'这一步有外力相助',
  体克:'要由自身主动完成',体生:'先有自身投入，回报另验'};
const labels={use:'本用',upper:'上互',lower:'下互',end:'变用'};
const mainSource='LF';
function angle(r,q,lesson) {
  if (r.event.parcel) return r.event.parcel;
  if (r.context.goal==='slot') return 'slot';
  if (lesson==='trade' && /卖出|卖掉|售出|转卖|卖得掉|卖出去/.test(q)) return 'sale';
  return lesson;
}
function attachment(name,topic) {
  if (topic!=='reply') return null;
  const key=name==='坤'?'音信':name==='艮'?'事意':'信音';
  const x=A.image(name,key,'卦应');
  if (!x) return null;
  return {column:key,cue:name==='艮'?'无专门信音栏，仅借事意辨停滞':x.取意,source:A.lf(x.扫描页)};
}
function keyTarget(r,row) {
  const t=r.detail.comparison.target;
  if (t!=='用户说出的具体变化') return t;
  return row?.所问||'原问中能实际核对的变化';
}
function readingPath(chart,r,topic,row,mutual) {
  const {detail:d,domain,ruling}=r;
  const trace=ruling.path;
  const useSide=mutual.use.side,bodySide=mutual.body.side;
  return ['use',bodySide,useSide,'end'].map(key=>{
    const part=d.parts.find(p=>p.key===key);
    const tri=A.tri(part.name);
    const role=key===bodySide?'体互':key===useSide?'用互':labels[key];
    const hint=domain?.images?.find(x=>x.trigram===part.name)?.analogy;
    const fromScene=d.guide?.options.find(x=>x.trigram===part.name)?.analogy;
    const meaning=row?.[part.name] || hint || (r.context.scene!=='general' && fromScene) || tri.引申;
    const item={key,role,name:part.name,element:part.element,relation:part.relation,
      direction:trace.find(p=>p.key===key).direction,
      inWindow:d.comparison.focus.includes(key),deciding:ruling.focus.includes(key),form:tri.象理,cue:meaning};
    const ref=attachment(part.name,topic);
    if (ref) item.reference=ref;
    return item;
  });
}
function pivotFor(r,path) {
  const {window}=r.context;
  const [start,body,use,end]=path;
  if (window==='opening') return {key:start.key,reason:'只看起点。之后即使有转机，也不能补算开局。'};
  if (window==='final'||r.ruling.focus.length===1&&r.ruling.focus[0]==='end'&&window==='unspecified') return {key:end.key,reason:'只核交付或收尾，前面的动作不能代替最后结果。'};
  if (window==='continuous') {
    const weak=path.find(x=>x.direction==='resistance');
    return {key:(weak||end).key,reason:weak?'核这一处是否打断连续性。':'须逐段维持，尤其要核最后能否守住。'};
  }
  if (window==='deadline') {
    if (r.context.slowTrade) return {key:start.key,reason:'成交需要时间。核能否在截止前完成交易。'};
    const p=[body,use].find(x=>x.direction!==start.direction) || use;
    return {key:p.key,reason:'核中间环节能否赶在期限内。没有实际排期，后段不能代替限期内的结果。'};
  }
  if (window==='during') {
    return {key:r.ruling.focus[0]||use.key,reason:'只需一次真正发生。若改变原定对象或路径，另行核对。'};
  }
  if (start.direction!==end.direction) {
    return {key:end.key,reason:'前后方向有变。分清问的是起步、过程，还是最终落实。'};
  }
  const opposing=[body,use].find(p=>p.direction!==end.direction);
  if (opposing) return {key:end.key,reason:'首尾同向，中途有相反条件。核它能否改变结果，还是只改变快慢。'};
  return {key:end.key,reason:'首尾同向，核最后一步的实际条件能否兑现。'};
}
function evidenceAt(p) {
  const t=A.tri(p.name);
  // Only 生体/克体 have the eight source lists in this chapter. Do not
  // reverse them for 体生/体克 or treat a symbolic cause as an observation.
  if (!['生体','克体'].includes(p.relation)) return null;
  return {key:p.key,name:p.name,relation:p.relation,source:A.lf(p.relation==='生体'||p.name==='乾'?'73':'74'),
    cue:t[p.relation],limit:'仅在原问确有对应环节时借用。'};
}
function progress(chart,r,q,lesson,mutual,missing) {
  const c=r.context,d=r.detail;
  if (!mutual||!d||!lesson||!r.ruling) return null;
  if (r.event.condition==='closed') return {mode:'closed',summary:'原机会已经关闭，先核是否有同一机会重新开放。'};
  if (c.goal==='unclear') return {mode:'unclear',summary:'先辨要验证的事，保留原盘。'};
  if (c.goal==='choice') return {mode:'choice',summary:'先定同一比较标准。两互只分主体和所问一侧，不能把两个选项分派给两卦。'};
  const topic=angle(r,q,lesson.id);
  const row=topics.get(topic);
  if (row&&!S.canGuide(S.entry(row.依据))) {missing.add(row.依据);return null;}
  if (!rows.length||A.missing.includes('lifeng-trigrams')) return null;
  const path=readingPath(chart,r,topic,row,mutual);
  const target=keyTarget(r,row);
  const pivot=pivotFor(r,path);
  const at=path.find(p=>p.key===pivot.key);
  const middle=(at.key==='upper'||at.key==='lower');
  const role=middle?at.role+'（'+labels[at.key]+'）':at.role;
  const act=at.key==='use' && c.openingDelay?'主动争取仍有迟意':movement[at.relation];
  const point=role+at.name+at.element+'，'+act+'，可从“'+at.cue+'”这一处看。';
  // In an undecided window this is a competing reading, not a vote for either outcome.
  const counter=path.find(p=>p.inWindow && p.direction!==at.direction);
  const source=evidenceAt(at);
  const whole={base:A.sense(chart.base),changed:A.sense(chart.changed)};
  const contrast=row?.易混 || r.domain?.target && lesson.contrast || whole.base?.contrast || lesson.contrast;
  const signal=r.event.polarity==='absence'?'先看事件能否发生，再按原问的否定方向作答。':'';
  return {mode:'progress',topic,target,reference:chart.ti.name,whole,path,pivot,source,
    formSource:'梅间整理 · 参'+A.lf(A.formPages),contrary:counter?.key||null,contrast,
    summary:point+pivot.reason+signal,
    basis:[...new Set([row?.依据||'LF-020','LF-028','LF-029','LF-070'])],
    use:'按卦形与物性理解场景，类比是推测。两互并看，原体不换。取符合实际的一条，也可另作更贴切的解释，不重复计票。'};
}
function sky(r,q) {
  const w=r.weather;
  const label={base:'本卦',mutual:'互卦',changed:'变卦'};
  const where=xs=>xs.map(x=>label[x]).join('、');
  const actual=['ongoing','prolonged'].includes(w.state);
  const wet=w.rain.length>0;
  const soils=w.stages.filter(p=>['坎坤','坤坎','艮坎','坎艮'].includes(p.upper+p.lower)).map(x=>x.role);
  let summary=wet?where(w.rain)+'见坎，可取雨意。':'三段都未见坎，单凭风云难支持落雨。';
  if (wet&&soils.length) summary+=where(soils)+'土水同见，还要辨雨势是否受制。';
  if (w.target==='other') {
    summary=/雪|霜|雹/.test(q)?'有水象仍须结合当地寒暖，不能只凭旧例定雨雪。':'只取所问天象，风、雷、云各看自己的条件。';
  } else if (w.target==='clear') {
    summary=(w.clear.length?where(w.clear)+'有明象。':'晴明线索不显。')+'核实际见晴，别只看雨有没有停。';
  } else if (w.target==='stop') {
    summary=w.stop.length?where(w.stop)+'见艮，已有久雨条件，可取止意，另核雨后是否放晴。':
      w.state==='prolonged'?'久雨已知，盘中未见艮的止象，仍要看末段明晦。':
      w.state==='ongoing'?'已在下雨，尚无久雨依据。比较后段雨象和明象，区分暂歇与转干。':
      w.state==='dry'?'目前没有下雨，若问未来一场，先辨是否会落雨。':
      w.state==='conditional'?'依假设只看雨开始后的变化，不能把假设当作已有久雨。':'未有久雨条件，先辨眼下是否在下、问的是暂歇还是转干。';
  } else if (['amount','duration'].includes(w.target)) {
    if (actual) summary='已知正在下雨，先以实况为准。';
    if (w.state==='conditional') summary='按开始落雨这个假设往下看。';
    if (w.target==='amount') summary+='不把见坎次数折成雨量。';
    else {
      if (!actual && w.state!=='conditional') summary+='若未落雨，时长无从核验。';
      summary+='只比较各段雨象延续或转弱。';
    }
  } else if (actual) {
    summary='已知正在下雨，先辨问的是继续下还是下一场。';
  } else if (wet && w.clear.length) {
    summary+='明象在'+where(w.clear)+'，辨同段牵制还是先后变化。';
  }
  return {mode:'weather',target:w.target,summary,source:A.lf('75-78,119-120'),basis:['LF-031','LF-034']};
}
function interpretation(chart,r,q,lesson,mutual,question,missing) {
  const mode=r.imagery?.mode;
  const relevant=mode==='progress'?['lifeng-trigrams','reading-topics','hexagram-sense',
    ...(lesson?.id==='reply'?['lifeng-images']:[])]:mode==='weather'?[]:['lifeng-trigrams','lifeng-images'];
  for (const id of relevant) if (A.missing.includes(id)) missing.add(id);
  let v;
  if (mode==='weather') v=sky(r,q);
  else if (mode==='locate') {
    v={mode,summary:'以最后确定的范围为界。变用取地点，两互取近旁特征，先看物品能否放进去。',basis:['LF-048','LF-049']};
  } else if (mode==='identify') {
    // Keep each requested attribute distinct, including contrary cues. A line
    // can describe a change without naming a particular garment or a person.
    const {others,...first}=question;
    const aspects=[first,...others];
    const transform=aspects.map(x=>O.transform(r.imagery,x)).find(Boolean)||null;
    const pair=aspects.map(x=>O.combine(r.imagery,x)).find(Boolean)||null;
    const person=aspects.some(x=>x.kind==='person'||x.kind==='attire');
    const color=aspects.some(x=>x.kind==='color'||x.color);
    const {base,mutual,changed}=r.imagery;
    const side=chart.tiPosition==='upper'?'lower':'upper';
    const movement={line:chart.movingName,side,from:base[side],to:changed[side],
      unchanged:base[chart.tiPosition],mutual:[mutual.upper,mutual.lower]};
    v={mode,aspect:first.kind,aspects,summary:aspects.map(x=>x.check).join(''),movement,transform,pair,
      basis:['LF-080',...(person?['LF-010','LF-020']:[]),...(color?['LF-017']:[]),
        ...(transform?['LF-086']:[]),...(pair?['LF-081']:[])]};
  } else v=progress(chart,r,q,lesson,mutual,missing);
  if (!v) return null;
  const invalid=(v.basis||[]).filter(id=>!S.canGuide(S.entry(id)));
  if (invalid.length) {for (const id of invalid) missing.add(id);return null;}
  const key=v.transform?'change':v.aspect||v.topic||lesson?.id;
  const method=['progress','identify','locate','weather'].includes(v.mode) && key
    ? A.forTopic(key,v.transform):null;
  if (A.missing.includes('lifeng-guides')) missing.add('lifeng-guides');
  return {primary:mainSource,...v,method};
}
function describe(v,images,details) {
  if (!v) return [];
  const lines=[v.summary,...(v.situation?.notes||[])];
  if (details && v.method) lines.push(v.method.title+' · '+v.method.rule+v.method.check+'（'+v.method.source+'）');
  if (v.mode==='progress') {
    const {base,changed}=v.whole;
    if (details) {
      for (const h of [base,changed].filter(Boolean)) lines.push(h.name+' · '+h.image+'。'+h.contrast+'。（'+h.source+'）');
      const pivot=v.path.find(x=>x.key===v.pivot.key);
      lines.push('取象起点　'+pivot.name+'，'+pivot.form+'（'+v.formSource+'）');
      for (const p of v.path) lines.push(p.role+p.name+p.element+' · '+p.relation+' · '+p.cue+
        (p.reference?'（'+p.reference.column+' · '+p.reference.cue+'，'+p.reference.source+'）':''));
      if (v.source) lines.push('核来源　'+v.source.cue+'（'+v.source.source+'）'+v.source.limit);
    }
    lines.push('容易混淆　'+v.contrast);
  } else if (['identify','locate'].includes(v.mode)) {
    if (v.mode==='identify') lines.push(...O.describe(v,images));
    else if (images.length) lines.push(images.map(x=>x.roles.join('、')+x.trigram+'取'+x.cue).join(' / '));
    if (v.transform) lines.push(v.transform.change+' · '+v.transform.cue);
    if (v.pair) lines.push('可合看'+v.pair.pair+' · '+v.pair.cue);
  }
  return lines;
}
module.exports={interpretation,describe,topics};
