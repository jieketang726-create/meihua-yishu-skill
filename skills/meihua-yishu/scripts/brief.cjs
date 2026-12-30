'use strict';
const O=require('./object-reading.cjs');
// Render two short views of the same evidence. No new casting, voting or scoring.
function shorten(full) {
  const {reading:r,skillVersion,chart,visual,notes}=full;
  const {topic,label,sourceStatus,missing,event,domain,classic,ruling,context,study,detail:d,analysis}=r;
  const reading={topic,label,sourceStatus,missing,event,wenxin:r.wenxin,learning:r.learning,zhiji:r.zhiji,response:r.response,explanation:r.explanation,context:context&&{
    goal:context.goal,scene:context.scene,window:context.window,windowFocus:context.windowFocus
  },analysis:{clarifier:analysis.clarifier,questionsLeft:analysis.questionsLeft}};
  if (topic==='sensitive') {
    reading.guidance=r.guidance;
    reading.study=null;
    reading.ruling=null;
  } else {
    const {application:a,interpretation:v,caseMethod}=study;
    reading.study={interpretation:v,caseMethod,application:a&&{id:a.id,principle:a.principle,contrast:a.contrast},
      notes:study.notes.map(n=>n.id)};
    if (domain) reading.domain={id:domain.id,stage:domain.stage,target:domain.target,summary:domain.summary};
    if (classic) reading.classic={line:classic.base.line,url:classic.base.url};
    if (r.weather) {
      reading.weather=r.weather;
      reading.weatherSeason=r.weatherSeason?.month;
      reading.study.checks=study.checks;
    }
    if (r.scope==='imagery') {
      reading.study.images=study.images.map(({aspect,roles,trigram,column,cue,source,supplement,level})=>
        ({aspect,roles,trigram,column,cue,source,supplement,level}));
      reading.view=r.imagery.view;
    }
    reading.ruling=ruling&&{orientation:ruling.orientation,focus:ruling.focus,contrary:ruling.contrary,
      rule:ruling.rule,cautions:ruling.cautions};
    if (d) {
      reading.detail={target:d.comparison.target,parts:v?.path?undefined:d.parts,month:d.season.month,
        states:d.strength.states,transition:d.comparison.transition,
        bridges:d.mediation.bridges.filter(x=>x.inFocus),chains:d.mediation.chains.filter(x=>x.inFocus),
        external:d.external,opposite:d.guide?.opposite?.check,reversed:d.guide?.reversed?.check};
    }
  }
  return {skillVersion,chart,visual:{caption:visual.caption,text:visual.text,rows:visual.rows},notes,reading};
}

const progression={use:'眼下',upper:'过程中',lower:'过程中',end:'后段'};
function concise(full) {
  const {chart,visual,notes,reading:r}=full;
  const v=r.study?.interpretation;
  const lines=[...chart.steps,'',visual.caption,visual.text,'',...notes,''];
  if (v?.mode==='progress') {
    const p=v.path.find(x=>x.key===v.pivot.key);
    const term={support:'偏有助力',resistance:'偏有阻力',undetermined:'须分辨条件'}[r.ruling.orientation];
    lines.push(v.target+' · '+term);
    const body=chart.ti.name+chart.ti.element;
    const phrase={'生体':'生'+body,'克体':'克'+body,'体生':'由'+body+'所生','体克':'受'+body+'所克','比和':'与'+body+'比和'};
    const show=x=>x.role+x.name+x.element+phrase[x.relation];
    lines.push(progression[p.key]+show(p)+'。'+p.name+p.form.split('，')[0]+'，这里可取“'+p.cue+'”。'+v.pivot.reason);
    if (v.contrary) {
      const other=v.path.find(x=>x.key===v.contrary);
      lines.push('另一面，'+show(other)+'，可从“'+other.cue+'”核对。');
    } else if (r.context.window==='opening' && v.path.at(-1).direction!==p.direction) {
      lines.push('后来'+show(v.path.at(-1))+'，只说明后段有变化。');
    }
    if (p.reference) lines.push('可参照的信音象　'+p.reference.cue.replace(/[。！？]+$/,'')+'。');
    lines.push('要分清的可能情形　'+v.contrast.replace(/[。！？]+$/,'')+'。',...r.ruling.cautions);
  } else if (v) {
    lines.push(v.summary);
    if (r.weather) lines.push(r.weather.stages.map(s=>s.upper+s.lower).join(' → '),...r.study.checks.map(x=>x.note));
    if (v.mode==='identify') lines.push(...O.describe(v,r.study.images));
    else for (const x of r.study.images) lines.push(x.roles.join('、')+x.trigram+' · '+x.cue);
    if (v.transform) lines.push(v.transform.change+' · '+v.transform.cue);
    if (v.pair) lines.push('合看'+v.pair.pair+' · '+v.pair.cue);
  } else lines.push(r.guidance);
  if (v?.situation) lines.push(...v.situation.notes);
  if (r.event?.time.at) lines.push('所指时刻　'+r.event.time.at);
  else if (r.event?.time.relative) lines.push(r.event.time.note);
  else if (r.event?.time.end) lines.push(r.explanation?.scope.when || '截止 '+r.event.time.end);
  if (r.event?.payout || r.event?.path || r.event?.condition!=='open' || r.event?.polarity==='absence') lines.push(...(r.event?.notes||[]));
  lines.push(...require('./wenxin.cjs').display(r.wenxin));
  lines.push(...require('./zhiji.cjs').display(r.zhiji));
  lines.push(...require('./readers.cjs').display(r.learning));
  if (r.analysis.clarifier) lines.push(r.analysis.clarifier);
  if (r.missing.length) lines.push('资料缺项　'+r.missing.join('、'));
  return lines.join('\n');
}
module.exports={shorten,concise};
