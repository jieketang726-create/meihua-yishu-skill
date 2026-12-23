'use strict';
const { trigrams, relation } = require('./engine.cjs');
const { favorable }=require('./interpret.cjs');
const { seasonalContext } = require('./season.cjs');

const linePhases = [
  '起步或最先接触的环节','初步承接和内部配合','从准备到交接的关口',
  '进入外部环节或接手','主导与决定的环节','尾声或原条件已到极限'
];
const cues = {
  生体:'外来助力',克体:'外在约束',体生:'付出和耗泄',体克:'尚能主动争取',比和:'同类相应'
};
const relative = (ti,x) => relation(ti.element,x.element).replace('用','');
const imageId = number => 'LY-'+String(number+8).padStart(3,'0');
const nameAt = (hex,pos) => trigrams[hex[pos]-1];
function positions(chart) {
  const side = chart.tiPosition==='upper'?'lower':'upper';
  const items = [
    ['body','原体',chart.ti],['use','本用',chart.yong],
    ['upper','上互',nameAt(chart.mutual,'upper')],['lower','下互',nameAt(chart.mutual,'lower')],
    ['end','变用',nameAt(chart.changed,side)]
  ];
  return items.map(([key,label,t])=>({key,label,name:t.name,number:t.number,element:t.element,
    relation:key==='body'?null:relative(chart.ti,t)}));
}
function movement(chart) {
  const idx=chart.movingLine-1;
  const side=idx<3?'lower':'upper';
  return {line:chart.movingName,number:idx+1,side,
    change:chart.base.lines[idx]?'阳转阴':'阴转阳',
    from:chart.yong.name,to:nameAt(chart.changed,side).name,
    stage:linePhases[idx],scope:'阶段为项目提示，非爻辞。不能由爻号换算站数、天数或具体时间。'};
}
function forces(parts) {
  const [body,use,...later]=parts;
  const kin = x => later.filter(p=>p.element===x.element).map(p=>p.key);
  const shared=body.element===use.element;
  const chains=[];
  // Only actual non-body participants can moderate a force. A later sign
  // cannot retroactively clear an earlier obstacle.
  for (const p of parts.slice(1)) {
    if (!['生体','克体'].includes(p.relation)) continue;
    for (const q of parts.slice(1)) {
      if (relation(q.element,p.element)!=='体克用') continue;
      const when={use:0,upper:1,lower:1,end:2};
      const simultaneous=when[q.key]===when[p.key];
      if (when[q.key]<when[p.key]) continue;
      chains.push({source:q.key,affected:p.key,scope:simultaneous?'同在互卦':'后段才见，不能倒推',
        effect:p.relation==='克体'?'制约阻力，或有缓解':'助力受制，未必落实'});
    }
  }
  return {bodyParty:shared?[]:kin(body),useParty:shared?[]:kin(use),sharedParty:shared?kin(body):[],
    drain:parts.filter(p=>p.relation==='体生').map(p=>p.key),chains,
    rule:'同类不等于生助。只看上下互和变动的一侧，原体不重复计算。制化须能对应同一件事，不能自动反转成败。'};
}
const windows = {
  opening:['use'],during:['use','upper','lower','end'],continuous:['use','upper','lower','end'],
  deadline:['use','upper','lower'],final:['end'],unspecified:['use','upper','lower','end']
};
function compare(parts,context) {
  const phases = parts.slice(1).map(p=>({key:p.key,
    cue:context.slowTrade && p.key==='use' ? '成交偏迟' : cues[p.relation],
    kind:favorable(p,context)?'opportunity':'constraint'}));
  const positive=phases.filter(p=>p.kind==='opportunity').map(p=>p.key);
  const friction=phases.filter(p=>p.kind==='constraint').map(p=>p.key);
  const focus=windows[context.window];
  const easy=key=>positive.includes(key);
  const start=easy('use'),end=easy('end');
  const mixed=easy('upper')!==easy('lower');
  const startRole=parts[1].relation, endRole=parts.at(-1).relation;
  const transition=context.openingDelay?'开局有迟滞，不能把稍后成交提前算入':
    context.slowTrade && context.window==='deadline'?'先核对成约时间，晚成未必赶得上期限':
    !start && end ? '先受制或耗力，后来才有可用条件' :
    start && !end ? '起头有条件，末段反而受制或耗力' :
    mixed ? '两互方向不同，过程有条件也有阻力' :
    easy('upper')!==start ? '中途与首尾方向有别' :
    startRole!==endRole ? '开局侧重'+cues[startRole]+'，收尾转为'+cues[endRole] :
    start ? '首尾都有可用条件' : '首尾都有阻力或损耗';
  // These are competing readings, not a point system or a prediction API.
  const target = ({
    seat:{opening:'上车即有座',continuous:'从上车到下车都有座',during:'途中能坐到',final:'下车前能坐到'},
    reply:{opening:'一开始就有明确回音'},
    system:{continuous:'全程保持可用',during:'期间至少恢复一次'},
    transaction:{opening:'首轮即成交',during:'所允许的轮次内至少成交一次',deadline:'在指定期限内成交',final:'最终达成交易'}
  })[context.scene]?.[context.window];
  return {target:target||null,focus,transition,
    attainable:{evidence:positive,check:'有利条件能否在所问时段实际兑现？'},
    blocked:{evidence:friction,check:'阻力会阻止结果，还是只会拖慢进度？'},
    signals:phases.map(({key,cue})=>({key,cue})),
    alternatives:context.scene==='seat'?['上车就坐到','上车时没坐到，途中坐到','全程未坐到']:[],
    timing:context.windowFocus+'缺少时间依据时只谈相对先后。',
    decision:'找出最能区分两种结果的事实或卦象。体克用有主动空间，比和仅说明同类，均不保证取得。不要按数量取胜。'};
}
function imageGuide(chart,context,data,available) {
  const entry=data?.scenes?.[context.scene];
  const valid=entry && ['label','target','limit','opposite','reversed'].every(k=>typeof entry[k]==='string' && entry[k]) &&
    trigrams.every(t=>typeof entry.images?.[t.name]==='string' && entry.images[t.name]);
  if (!valid) return null;
  const {label,target,limit,opposite,reversed,images}=entry;
  const parts=positions(chart);
  const numbers=[...new Set(parts.map(p=>p.number))];
  const options=numbers.map(n=>{
    const t=trigrams[n-1];
    const id=imageId(n);
    return {trigram:t.name,element:t.element,roles:parts.filter(p=>p.number===n).map(p=>p.key),
      source:available.has(id)?id:null,analogy:images[t.name]};
  });
  return {label,target,limit,options,origin:'项目类比，可自由延伸。按真实处境挑选能解释变化的象，具体情节可作为另行核验的推测。',
    opposite:{name:chart.opposite.name,check:opposite},
    reversed:{name:chart.reversed.name,check:reversed,
      repeats:chart.reversed.number===chart.base.number?'base':chart.reversed.number===chart.opposite.number?'opposite':null}};
}
function dynamics(chart,context,options,data,available) {
  const parts=positions(chart);
  const guide=imageGuide(chart,context,data,available);
  const comparison=compare(parts,context);
  comparison.target ||= guide?.target || '原问要求的实际结果';
  const observation=options.observation||'none';
  const external=observation==='none'?null:{kind:observation,
    use:observation==='thought'?'心中所想只标记关注点，不能当作外部事实。':
      '只用当时实际见闻且与问题有直接联系的部分。若已是可核实事实，不能再次当作外应。'};
  return {parts,movement:movement(chart),guide,comparison,forces:forces(parts),
    season:seasonalContext(chart.clock,parts,options),external};
}
module.exports={dynamics,positions,imageId,movement};
