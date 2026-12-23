'use strict';
// These are editorial studies of reasoning, including mistakes. Historical
// answers are available to an explicit reader, never to the live selector.
const S=require('./study.cjs');
const A=require('./atlas.cjs');
const parse=s=>{
  const [book,b,c]=s.split(':');
  return c?{book,volume:b,span:c}:{book,span:b};
};
const books=new Map(S.sourceList.map(s=>[s.id,s]));
const approved=new Set(['经典','反例','误断','分项','对读']);
const valid=r=>r.定位.split(/,(?=[A-Z0-9]{2}:)/).every(s=>/^[A-Z0-9]{2}:(?:卷[一二三四五六]:)?[\d,-]+$/.test(s)&&S.validLocation(parse(s)));
const rows=A.readRows('reading-cases','编号 类别 专题 标题 定位 关联 条件 推演 原断 核验 可借鉴处',48,
  (r,i)=>r.编号==='P'+String(i+1).padStart(2,'0') && valid(r) &&
    /^(?:-|LF-C\d{2}|HX-\d{3})$/.test(r.关联) && /^[a-z]+(?:,[a-z]+)*$/.test(r.专题),r=>r.编号);
const items=rows.map(r=>{
  const at=r.定位.split(/,(?=[A-Z0-9]{2}:)/).map(parse);
  const link=r.关联==='-'?null:r.关联;
  const linked=link&&S.entry(link);
  const trusted=at.every(x=>books.get(x.book)?.tier==='core');
  // Historical mistakes may supply a check, never the corrected answer.
  return {id:r.编号,kind:r.类别,topics:r.专题.split(','),title:r.标题,at,link,
    status:linked?.status||null,context:r.条件,process:r.推演,original:r.原断,feedback:r.核验,
    lesson:r.可借鉴处,usable:trusted&&approved.has(r.类别)&&(!link||!!linked),citation:S.cite({at})};
});
function stats() {
  const names=new Set(items.flatMap(x=>x.at.map(p=>p.book)));
  return {entries:items.length,sources:[...names].sort(),primary:items.filter(x=>x.at[0].book==='LF').length,
    categories:Object.fromEntries(Array.from(new Set(items.map(x=>x.kind)),k=>[k,items.filter(x=>x.kind===k).length])),
    missing:items.filter(x=>x.link&&!S.entry(x.link)).map(x=>x.link)};
}
function find(term='') {
  const q=S.norm(term);
  if(q.length>80) throw Error('查例请用不超过 80 字的关键词。');
  if(!items.length) throw Error('判断过程表缺失或未通过校验，请检查技能包。');
  if(!q)return items;
  if (/^p\d+$/.test(q))return items.filter(x=>x.id===q.toUpperCase());
  if (books.has(q.toUpperCase())) return items.filter(x=>x.at.some(p=>p.book===q.toUpperCase()));
  if (items.some(x=>x.topics.includes(q))) return items.filter(x=>x.topics.includes(q));
  if (items.some(x=>x.kind===q))return items.filter(x=>x.kind===q);
  const page=/^([a-z0-9]{2}):(?:(卷[一二三四五六]):)?(\d+)$/.exec(q);
  if (page) return items.filter(x=>x.at.some(p=>p.book===page[1].toUpperCase() &&
    p.volume===page[2] && S.contains(p.span,Number(page[3]))));
  return items.filter(x=>[x.title,x.kind,x.link,x.context,x.process,x.original,x.feedback,x.lesson]
    .some(text=>S.norm(text).includes(q)));
}
function lookup(term) {
  return find(term).map(x=>({id:x.id,title:x.title,layer:'过程对照',use:x.kind,eligible:false,guide:false,
    summary:x.context+'。'+x.process,conditions:[x.lesson],citation:x.citation,related:x.link?[x.link]:[]}));
}
function render(xs,details) {
  const lines=['梅间 · 判断过程 '+xs.length+' 条。原记按书中叙述整理，未作独立验证。'];
  for (const x of xs) {
    lines.push('',x.id+' · '+x.kind+' · '+x.title+(x.link?'（'+x.link+'）':''));
    if (!details && xs.length>1) continue;
    lines.push('当时已知　'+x.context,'怎样推　'+x.process,'原断　'+x.original,'核验　'+x.feedback,
      '解卦时可借鉴　'+x.lesson,x.citation);
    if (x.link?.startsWith('LF-C')) lines.push('核对原记用 case '+x.link+'，以原记是否足够排盘为准。');
  }
  return lines.join('\n');
}
function method(chart,r,application,guide,missing,q='') {
  if (!items.length) {missing.add('reading-cases');return null;}
  if (!application || !guide || ['unclear','closed','choice'].includes(guide.mode)) return null;
  const key=guide.aspect || guide.topic || application.id;
  // Borrow only the distinction between two plausible images. No old result.
  const transfer=guide.aspects?.some(x=>x.kind==='attire')?'P03':key==='climate'&&/雪/.test(q)?'P09':null;
  if (transfer) {
    const x=items.find(i=>i.id===transfer && i.usable);
    if (x) return {id:x.id,match:'analogy',lesson:x.lesson};
  }
  // LF p.149 compares names with actual forces. These illustrations have
  // no linked historical witness. Only use them at the matching transition.
  const pair={'泽水困:6':'P30','地天泰:3':'P31'}[chart.base.name+':'+chart.movingLine];
  if (pair && ['purpose','verse','bridge','aid'].includes(key) && !r.domain) {
    const example=items.find(x=>x.id===pair && x.usable);
    if (example) return {id:example.id,match:'analogy',lesson:example.lesson};
  }
  const relevant=items.filter(x=>x.usable && x.topics.includes(key) && !['P30','P31'].includes(x.id));
  // Prefer an exact single-line witness within the question. No cross-topic
  // similarity and no agreement score for reprints of the same story.
  const base=x=>x.status==='single'&&S.entry(x.link)?.given.base===chart.base.name;
  const exact=relevant.find(x=>base(x)&&S.entry(x.link).check.moving===chart.movingLine);
  const later=guide.path?.at(-1),earlier=guide.path?.[0];
  let candidate=exact||relevant.find(base);
  if (!candidate && key==='seat' && earlier?.direction!==later?.direction) {
    candidate=relevant.find(x=>x.id===(earlier.direction==='resistance'?'P20':'P21'));
  }
  if (!candidate && ['purpose','rain','climate','seat','strength'].includes(key)) return null;
  if (!candidate && key==='planning' && !r.detail?.mediation.chains.some(x=>x.inFocus)) return null;
  if (!candidate && key==='system') candidate=relevant.find(x=>x.id==='P37');
  const x=candidate||relevant[0];
  if(!x)return null;
  return {id:x.id,match:exact?'same-chart':'analogy',lesson:x.lesson};
}
module.exports={stats,find,render,method,lookup};
