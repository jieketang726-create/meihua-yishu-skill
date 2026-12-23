'use strict';
// An editorial convention, not a historical quotation or a numeric forecast.
// Keep the deciding stage and contrary evidence separately inspectable.
const { topics, favorable:stageFavorable } = require('./interpret.cjs');
const relationIndex = {体克:0,克体:1,体生:2,生体:3,比和:4};
function resolve(detail, context, topic, domain) {
  const {goal,window}=context;
  const favorable=p=>stageFavorable(p,context);
  const [,start,upper,lower,end]=detail.parts;
  const process=[upper,lower];
  const all=[start,...process,end];
  const path=all.map(p=>({key:p.key,label:p.label,relation:p.relation,
    direction:favorable(p)?'support':'resistance'}));
  const name=key=>path.find(p=>p.key===key).label;
  const withheld=['choice','unclear','cause','trend'].includes(goal);
  let deciding,rule,orientation;
  // The two mutual trigrams are simultaneous hints, not two votes or two dates.
  if (context.condition==='closed') {
    deciding=[];
    rule='原条件已失效，先核实通道是否重开。';
  } else if (withheld) {
    deciding=[];
    rule='选择、原因、趋势或目标未明：只列条件，不把某卦分给某个选项或直接断成败。';
  } else if (window==='opening') {
    deciding=[start];
    rule=context.openingDelay?'体克用有迟成之象，首轮偏难。后来成交另计。':'只问起点，后段不能倒推开头。';
  } else if (window==='continuous') {
    deciding=all.filter(p=>!favorable(p));
    if (!deciding.length) deciding=all;
    rule='全程要求各段持续成立；中途恢复不足以证明从未中断。';
  } else if (window==='during') {
    deciding=[start,end].filter(favorable);
    if (!deciding.length) {
      // A mixed middle does not by itself establish one successful occurrence.
      if (process.every(favorable)) deciding=process;
      else if (process.some(favorable)) deciding=[];
      else deciding=[start,end];
    }
    rule='期间一次即可；单条互象不独立证明已经兑现。';
  } else if (window==='deadline') {
    const early=[start,upper,lower];
    deciding=early.every(favorable) || early.every(p=>!favorable(p)) ? early : [];
    rule='无排期不把后段算入期限，前中段不一致就保留时限疑点。';
    if (context.slowTrade) {
      deciding=[];
      rule='成交偏迟，未核实际排期前无法确认是否赶得上截止时间。';
    }
  } else if (window==='final' || domain && !['overview','compare'].includes(domain.stage)) {
    deciding=[end];
    rule='针对所问的那个结果看变用，互卦只说明过程，不把原对象换成另一路径。';
  } else {
    deciding=favorable(start)===favorable(end)?[start,end]:[];
    rule='未指定阶段，首尾反向时先分清所问节点。';
  }
  orientation=!deciding.length?'undetermined':favorable(deciding[0])?'support':'resistance';
  const focus=deciding.map(p=>p.key);
  const contrary=path.filter(p=>p.direction!==orientation && !focus.includes(p.key)).map(p=>p.key);
  const cautions=[];
  for (const p of deciding) {
    const actor=p.relation==='体克' || p.relation==='体生'?'body':p.key;
    const state=detail.strength.states.find(s=>s.key===actor);
    if (state.level==='偏弱') {
      cautions.push(`${p.label}${p.relation}的作用方${state.level}，保留方向，降低断语强度。`);
    }
  }
  for (const link of detail.mediation.chains) {
    if (!link.inFocus || !focus.includes(link.affected)) continue;
    cautions.push(`${name(link.source)}制${name(link.affected)}：${link.condition}；${link.scope}。`);
  }
  const text={support:'有利条件占主导',resistance:'制约或耗力占主导',undetermined:'这一步尚分不出'}[orientation];
  const cues=[...new Set(deciding.map(p=>p.key==='use' && context.openingDelay
    ? '成交偏迟，首轮有阻力':topics[topic].cues[relationIndex[p.relation]]))];
  const summary=[`${text}。${rule}`];
  if (contrary.length && deciding.length) summary.push('反向线索：'+contrary.map(name).join('、')+'，只核其所在阶段。');
  return {version:'meijian-balance-v2',orientation,focus,contrary:deciding.length?contrary:[],
    path,rule,cues,cautions:[...new Set(cautions)],summary,
    boundary:'先对照已知事实与原问，再取阶段。旺衰制化只修正力度；爻辞按条件核验，错综不计票。方向指事件的推进，不等于用户愿望或事实。'};
}
module.exports={resolve};
