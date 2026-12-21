'use strict';
// Interpret an existing dynamics frame. Never recast, read the system clock or score it.
const {relation}=require('./engine.cjs');
const {seasonalContext,dayContext,peakBranches}=require('./season.cjs');
const {windows}=require('./context.cjs');

const stage={use:0,upper:1,lower:1,end:2};
const levels={旺:'较强',相:'较强',休:'退气',囚:'偏弱',死:'偏弱',未定:'未定'};
const units={
  seat:'一趟车内的上下客节点',slot:'一轮分配或递补',transaction:'一轮交易',reply:'一次沟通与答复',
  application:'一轮审核',work:'一个交付节点',lost:'一轮查找',system:'一次运行或恢复周期',travel:'一段行程'
};
const domainUnits={education:'一轮考试或录取',civil:'一轮招录',job:'一轮招聘',relationship:'一次联系或约见',
  competition:'一轮比赛','school-choice':'同一招生批次','job-choice':'同一决策期限'};

function strengthOf(chart,{parts,season},opts) {
  // Also support supplying only a day comparison after the month has been fixed.
  const override=(opts.monthBranch!=null && (opts.monthBranch!==season?.month.branch || season.month.status!=='supplied')) ||
    (opts.season!=null && (opts.season!==season?.month.season || season.month.status!=='season-only'));
  const observed=!season || override ?
    seasonalContext(chart.clock,parts,{...opts,dayBranch:opts.dayBranch??season?.day?.branch}) : season;
  const day=opts.dayBranch!=null && opts.dayBranch!==observed.day?.branch ?
    dayContext(parts,opts.dayBranch) : observed.day;
  const states=observed.states.map(({key,phase,disputed})=>({
    key,phase,level:disputed?'异文待核':levels[phase],
    day:day?.states.find(s=>s.key===key)?.relation??null
  }));
  return {month:observed.month.dominant,status:observed.month.status,day:day?.branch??null,states,
    rule:'五态及强弱分组为项目推演；月令为背景，日扶克另列，时支不加权。'};
}

function mediationOf({parts,forces,comparison},strength,window) {
  const {bodyParty,useParty,sharedParty,drain}=forces;
  const [body,...others]=parts;
  const level=key=>strength.states.find(s=>s.key===key).level;
  function condition(source,affected,bridge) {
    const actor=level(source),target=level(affected);
    if ([actor,target,level('body')].includes('异文待核')) return '夏衰异文，暂不比较强弱';
    if (actor==='未定') return '月令未定，力度待核';
    if (bridge) return actor==='较强'?'中介得令或得生，仍需两端接通':
      actor==='偏弱'?'中介偏弱，未必接得住':'中介退气，需另核承接条件';
    if (actor==='较强' && target==='偏弱') return '制方较强，受制方偏弱，可查牵制是否有效';
    if (actor==='偏弱' && target==='较强') return '制方偏弱，受制方较强，牵制恐不足';
    return `制方${actor}、受制方${target}，须核现实作用`;
  }
  function link(source,affected,bridge=false) {
    const delayed=stage[source]>stage[affected];
    const inFocus=window!=='opening' && !(window==='deadline' && source==='end') &&
      (comparison?.focus?.includes(source)??true);
    const scope=delayed?'后见，不能倒推原阶段':'两互同段，仍需实际同时作用';
    return {source,affected,delayed,inFocus,scope,sourceLevel:level(source),affectedLevel:level(affected),
      condition:condition(source,affected,bridge)};
  }
  // Keep the direct controls already established by dynamics, including those limiting assistance.
  const chains=forces.chains.map(({source,affected,effect})=>({...link(source,affected),effect}));
  const bridges=[];
  for (const p of others) {
    if (!['克体','体克'].includes(p.relation)) continue;
    const [a,b]=p.relation==='克体'?[p,body]:[body,p];
    for (const q of others) {
      if (stage[q.key]<stage[p.key] || relation(a.element,q.element)!=='体生用' ||
          relation(q.element,b.element)!=='体生用') continue;
      bridges.push({...link(q.key,p.key,true),path:[a.key,q.key,b.key],
        effect:a===body?'体先泄力再生对方，须看代价':'阻力可能经中介转为生体，非自动解克'});
    }
  }
  return {bodyParty,useParty,sharedParty,drain,chains,bridges,
    rule:'同党与生助分看。通关是项目推演；同一环节的泄耗、制约、通关不叠算。仅看同一事项及实际可用阶段。'};
}

function timingOf(chart,{parts,comparison},context,strength,opts) {
  const {scene,window,goal}=context;
  const unit=units[goal] || domainUnits[opts.domain] || units[scene] || '原问可核实的事件周期';
  const numberFirst=['numbers','character'].includes(chart.method);
  const candidates=[];
  if (numberFirst && strength.month && scene!=='seat' && window!=='opening') {
    // Only an actual body, helper, or constraint within the question's focus. One hint per element.
    for (const p of parts) {
      if (p.key!=='body' && (!['生体','克体'].includes(p.relation) ||
          (comparison?.focus && !comparison.focus.includes(p.key)))) continue;
      if (strength.states.find(s=>s.key===p.key).level==='异文待核') continue;
      const existing=candidates.find(c=>c.element===p.element);
      if (existing) existing.roles.push(p.key);
      else candidates.push({roles:[p.key],element:p.element,monthBranches:peakBranches(p.element),
        check:p.key==='body'?'体旺时核承接':p.relation==='生体'?'生体方旺时核助力':'克体方旺时核阻力'});
    }
  }
  return {unit,window,school:numberFirst?'先天数起':'起法未核',
    numbers:numberFirst?{upper:chart.base.upper,lower:chart.base.lower,use:'仅核对本卦数，不换算时长。'}:null,
    candidates,limit:context.windowFocus||windows[window]||windows.unspecified,
    rule:'先天数起参卦气，仅当时间尺度及期限容许才查旺月；后天象起须核原法与当时动静才另看卦数。只取同法候选，不混算、不定日期。'};
}

function assess(chart,detail,context,opts={}) {
  if (!detail || !context) return {};
  const strength=strengthOf(chart,detail,opts);
  const mediation=mediationOf(detail,strength,context.window);
  const timing=timingOf(chart,detail,context,strength,opts);
  const [body,use]=strength.states;
  const phase=s=>s.level==='异文待核'?'异文待核':s.phase;
  const month=strength.month?`体${phase(body)}、用${phase(use)}`:'时令未定';
  const day=strength.day?`；${strength.day}日另参：体（${body.day}）、用（${use.day}）`:'';
  const links=[...mediation.chains,...mediation.bridges].filter(c=>c.inFocus);
  const clue=links.find(c=>!c.delayed)||links[0];
  const label=k=>detail.parts.find(p=>p.key===k).label;
  const link=clue?`；${label(clue.source)}${clue.path?'通关候选':'制'+label(clue.affected)}：${clue.scope}`:'';
  const summary=[`旺衰（项目推演）  ${month}${day}${link}。`,
    `应期  按${timing.unit}核对。${timing.school}，只论相对先后，不定日期。`];
  return {strength,mediation,timing,summary};
}
module.exports={assess};
