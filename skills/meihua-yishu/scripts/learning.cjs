'use strict';
// Textbook reading is local, opt-in for full lessons, and independent of casting.
// Reasoning aids are selected *after* computing the chart and its time window.
const fs=require('node:fs');
const path=require('node:path');
const S=require('./study.cjs');
const readers=require('./readers.cjs');
const zhiji=require('./zhiji.cjs');
let data;
try { data=JSON.parse(fs.readFileSync(path.join(__dirname,'../references/data/practice.json'),'utf8')); }
catch { data=null; }
const valid=item=>item && /^[a-z]+$/.test(item.id) &&
  [item.title,item.principle,item.contrast,item.exercise,item.answer].every(v=>typeof v==='string' && v.trim()) &&
  [item.basis,item.cases].every(xs=>Array.isArray(xs) && xs.length && xs.every(x=>typeof x==='string'));
const lessons=new Map((Array.isArray(data?.lessons)?data.lessons:[]).filter(valid).map(l=>[l.id,l]));
const PAGE_SIZE=10;
function checkLesson(lesson) {
  if (!lesson) return ['practice'];
  return [...lesson.basis.filter(k=>!S.canGuide(S.entry(k))),
    ...lesson.cases.filter(k=>S.entry(k)?.use!=='书例')];
}
function entries(ids) {
  return ids.map(id=>S.entry(id)).filter(Boolean).map(r=>({
    id:r.id,title:r.title,layer:r.layer,use:r.use,guide:S.canGuide(r),
    summary:r.summary,limit:r.limit,citation:S.cite(r),
    ...(r.given?{given:r.given,status:r.status,basis:r.basis,transfer:r.transfer,check:r.check}:{}),
    ...(r.features?{features:r.features}:{})
  }));
}
function learn(key) {
  const ids=S.recordIds();
  const total=ids.length;
  const pages=Math.ceil(total/PAGE_SIZE);
  if (key===undefined) {
    const chapters=Array.from(lessons.values(),l=>({id:l.id,title:l.title,missing:checkLesson(l)}));
    const guides=new Set([...lessons.values()].flatMap(l=>l.basis).filter(id=>S.canGuide(S.entry(id)))).size;
    return {mode:'index',zhiji:zhiji.stats(),supplement:readers.stats(),version:data?.version||null,chapters,guides,total,pages,pageSize:PAGE_SIZE,
      scope:'按主题读方法和对例，按批次读基础条目。查篇章、卦象或判断过程，另用 book、xiang 或 cases。未附原书全文。浏览目录不代表已读完。'};
  }
  const q=String(key).normalize('NFKC').trim().toLowerCase();
  if (/^(?:知[几幾]|zhiji|(?:zy|yf)\d+)$/.test(q)) return zhiji.lesson(q);
  if (q==='wenxin'||q==='问心') {
    const entries=JSON.parse(fs.readFileSync(path.join(__dirname,'../references/data/wenxin.json'),'utf8'));
    return {mode:'wenxin',entries,scope:'梅间自拟的五组同盘练习。只换一项条件，不另起卦，先自行判断，再读两边的区别。'};
  }
  const series=/^(jj|gl)(?:-)?(\d{1,3})$/i.exec(q);
  if (series) {
    const jj=series[1]==='jj', key=series[1].toUpperCase(), page=+series[2];
    // Batch by original numbers, including notices where a case is missing.
    const total=jj?64:145, size=jj?4:10, pages=Math.ceil(total/size);
    if (page<1||page>pages) throw Error('请用 learn '+key+'1 至 '+key+pages+' 选择批次。');
    const start=(page-1)*size+1, end=Math.min(page*size,total);
    const entries=Array.from({length:end-start+1},(_,i)=>jj?readers.guide(start+i):readers.find(start+i)[0]);
    return {mode:'readers',series:key,page,pages,start,end,entries,next:page<pages?key+(page+1):null};
  }
  if (/^\d+$/.test(q)) {
    const page=Number(q);
    if (!Number.isInteger(page) || page<1 || page>pages) throw new Error('请按 learn 目录给出的批次范围阅读。');
    return {mode:'batch',page,pages,total,next:page<pages?page+1:null,
      entries:entries(ids.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)),
      scope:'按用途区分解读、查法和对读。书例只看方法与条件，旧说和异文不作为现行判断。'};
  }
  const found=lessons.get(q) || [...lessons.values()].find(c=>c.title===q);
  if (!found) throw new Error('未找到该专题。运行 learn 查看主题代号，关键词请用 lookup。');
  const missing=checkLesson(found);
  if (missing.length) throw new Error('专题缺少依据，先核对安装文件。缺少 '+missing.join('、'));
  return {mode:'lesson',...found,guides:entries(found.basis),examples:entries(found.cases),
    scope:'专题与练习是梅间整理。先看例子给出的条件，再想条件改变会怎样。练习答案不作新卦的结论。'};
}
function learnText(r) {
  const show=xs=>xs.flatMap(x=>['',x.id+' '+x.title+' · '+x.layer+' · '+x.use,
    ...(x.given?['原例 '+x.given.base+(x.given.changed?' 变 '+x.given.changed:'')+' · '+x.basis]:[]),
    x.summary,x.limit,...(x.transfer?['可借鉴的用法　'+x.transfer]:[]),x.citation]);
  if (r.mode==='zhiji'||r.mode==='zhiji-batch') return zhiji.lessonText(r);
  if (r.mode==='wenxin') return [r.scope,...r.entries.flatMap(e=>['',e.title,...e.options.map(v=>v.label+'　'+v.question+' '+v.note),e.tryIt])].join('\n');
  if (r.mode==='readers') return [r.series+' · 第 '+r.page+' / '+r.pages+' 批',
    r.series==='JJ'?r.entries.map(e=>readers.guideText(e)).join('\n\n'):readers.examplesText(r.entries,true),
    r.next?'下一批用 learn '+r.next:'本系列已到最后一批。'].join('\n');
  if (r.mode==='index') return ['梅间 · '+r.chapters.length+' 个专题 · '+r.guides+' 条解读提示 · '+r.total+' 项基础整理',
    '用 learn wenxin 读五组同盘换条件练习。',
    r.zhiji.missing.length?'知几资料缺项。':'用 learn zhiji 读观理、察时、知几、观心、应变。另有 learn ZY1 至 ZY7 和 learn YF1 至 YF4。',
    '另有 learn JJ1 至 JJ16，每批 4 卦。learn GL1 至 GL15 按原例号每批至多 10 项，含残缺提示。',
    r.scope,'按主题用 learn 加代号。分批通读用 learn 1 至 learn '+r.pages+'，每批至多 '+r.pageSize+' 项。',
    ...r.chapters.map(x=>x.id+'  '+x.title+(x.missing.length?'（缺资料）':''))].join('\n');
  if (r.mode==='batch') return ['基础整理 · 第 '+r.page+' / '+r.pages+' 批',r.scope,...show(r.entries),'',
    r.next?'下一批用 learn '+r.next:'已到最后一批。'].join('\n');
  return [r.title,r.scope,'',r.principle,r.contrast,'','所据方法',...show(r.guides),'','对照书例',...show(r.examples),
    '','换个情境',r.exercise,'','可核对的区别',r.answer].join('\n');
}

// Use the same primary guide that selected the daily notes, not nearby nouns in
// the query. A secondary topic may add a check, never another verdict or cast.
const firstGuide={
  'LF-042':'payment','LF-043':'trade','LF-029':'seat','LF-045':'return','LF-075':'competition',
  'LF-037':'match','LF-041':'selection','LF-040':'planning','LF-044':'travel','LF-046':'meeting',
  'LF-047':'lost','LF-036':'home','LF-039':'meal','LF-065':'wear','LF-052':'cooperation',
  'LF-077':'deadline','LF-069':'bridge','LF-057':'aid'
};
function chapter(r,q,primary,question) {
  const {context:c,domain,weather:w,imagery}=r;
  if (w) {
    if (/雪|霜|冰雹/.test(q)||w.target==='other') return 'climate';
    return w.target==='stop'||w.target==='clear'||(w.target==='duration' && w.state==='prolonged')?'rainstop':'rain';
  }
  if (imagery?.mode==='locate') return 'locate';
  if (imagery?.mode==='identify') {
    if (['person','attire'].includes(question?.kind)) return 'symbols';
    if (/食物|饭|餐|吃|菜|饮料|喝/.test(q)) return 'meal';
    if (/几个|多少|几件|数量|枚数|层数|几层/.test(q)) return 'count';
    if (/材质|材料|金属|木头|加工|什么做的/.test(q)) return 'material';
    if (/朝向|开口|仰|倒扣|形状|外形|形态/.test(q)) return 'shape';
    return 'identify';
  }
  if (c?.goal==='unclear') return 'purpose';
  if (c?.scene==='seat') return 'seat';
  if (c?.goal==='choice'||domain?.stage==='compare') return 'choice';
  if (r.event?.payout) return 'payment';
  if (c?.goal==='reply'||c?.scene==='reply'||domain?.stage==='reply') return 'reply';
  if (c?.scene==='system'||c?.goal==='recovery') return 'system';
  if (firstGuide[primary]) return firstGuide[primary];
  if (c?.window==='deadline') return 'deadline';
  if (/主客|谁是体|体互|用互|体用关系/.test(q)) return 'owner';
  if (/爻辞/.test(q)) return 'verse';
  if (/旺衰|时令|月令/.test(q)) return 'strength';
  return 'purpose';
}
function crossCheck(r,q,options,main) {
  const {detail:d,weather:w,context:c,event}=r;
  if (w) {
    if (main!=='rain' && w.target!=='other' && !/雪|霜|冰雹/.test(q)) return 'rain';
    if (main==='rain' && w.state==='prolonged') return 'rainstop';
    return null;
  }
  if (['identify','locate'].includes(r.imagery?.mode)) return main==='locate'?'place':main==='symbols'?null:'symbols';
  if (c?.goal==='unclear'||c?.goal==='choice'||event?.condition==='closed') return null;
  if (options.observation) return ({heard:'sound',none:'quiet',seen:'effect',mixed:'observe',thought:'observe'})[options.observation];
  if (c?.window==='deadline' && main!=='deadline') return 'deadline';
  if (['opening','during','continuous'].includes(c?.window)) return 'sequence';
  if (main!=='bridge' && d?.mediation.bridges.some(x=>x.inFocus && !x.delayed)) return 'bridge';
  if (main!=='aid' && d?.mediation.chains.some(x=>x.inFocus)) return 'aid';
  if (event?.place && main!=='place') return 'place';
  if (d?.strength.month && main!=='strength' && /旺衰|时令|月令/.test(q)) return 'strength';
  if (main!=='verse' && /爻辞/.test(q)) return 'verse';
  if (d && d.parts[1].relation!==d.parts.at(-1).relation) return 'sequence';
  return main==='purpose'?'owner':null;
}
// Anchor the reading in this chart, never in the charts used in the lesson.
function anchorFor(r,id) {
  const {weather:w,imagery:v,detail:d,context:c,event,ruling}=r;
  if (w) {
    const label={base:'本卦',mutual:'互卦',changed:'变卦'};
    const rows=w.stages.map(s=>label[s.role]+s.upper+s.lower).join('、');
    const sky=w.target==='clear'?w.clear:w.target==='stop'?w.stop:w.rain;
    const subject=w.target==='clear'?'明象':w.target==='stop'?'久雨后的止意':'坎水';
    const focus=sky.length?subject+'见于'+sky.map(k=>label[k]).join('、'):'六象中没有可直接采用的'+subject;
    if (w.target==='stop' && w.state!=='prolonged') return rows+'。没有久雨前提，不能由艮直接判断停雨。';
    return rows+'。'+(w.target==='other'?'按所问现象分辨风、云、雷或雨雪。':focus+'，再核同段制约和实际时段。');
  }
  if (v?.mode==='identify'||v?.mode==='locate') {
    const part=k=>v.parts.find(x=>x.key===k).name;
    const rule=v.mode==='locate'?'先查最后确认处附近能容纳它的地方。':
      id==='symbols'?'分别查所问栏目，区分直指的特征和另外加上的猜测。':'对照整体开合，区分可见特征与猜出的功能。';
    return '动侧'+part('use')+'变'+part('end')+'，上互'+part('upper')+'、下互'+part('lower')+'。'+rule;
  }
  if (event?.condition==='closed') return '原机会已关闭。若另开通道，先核实新条件是否在原问范围内。';
  if (c?.goal==='unclear') return '先辨用户要核实的结果。沿用原盘，信息不足时不预设是哪一步。';
  if (c?.goal==='choice') return '固定比较标准，不把本卦和变卦分别指派给两个选项。';
  if (!d || !ruling) return null;
  const fallback={meeting:'是否实际见到对方',return:'本人实际归来',cooperation:'对方能否实际提供帮助',
    home:'所问的居住或营建条件',wear:'器物的实际使用状况',meal:'所问的赴宴或饮食事项',match:'双方约定的关系进展'};
  const target=d.comparison.target==='用户说出的具体变化' ? fallback[id]||'原问要核实的结果':d.comparison.target;
  const shown=ruling.focus.length?ruling.focus:d.comparison.focus;
  const phrasing={比和:'与体比和',体克:'受体所克',生体:'生体',克体:'克体',体生:'泄体'};
  const at=k=>d.parts.find(p=>p.key===k);
  const link=k=>{const p=at(k);return p.label+p.name+p.element+phrasing[p.relation];};
  const boundary=event?.path?event.notes[0]:c.window==='deadline'?'变用未必赶得上期限。':
    c.window==='opening'?'仅核开头。':c.window==='final'?'只以收尾核验。':
    id==='payment'?'以入账为准。':'';
  return '围绕“'+target+'”，原体'+at('body').name+at('body').element+'。'+shown.map(link).join('、')+'。'+boundary;
}
function applyLesson(r,q,options,primary,missing,question) {
  const key=chapter(r,q,primary,question);
  const lesson=lessons.get(key);
  if (!lesson) {missing.add('practice:'+key);return null;}
  // Only live, sourced guides inform a reading. Historical outcomes, practice
  // answers and optional comparisons stay behind an explicit learn/lookup.
  const inspect=l=>{
    const absent=l.basis.filter(id=>!S.canGuide(S.entry(id)));
    for (const id of absent) missing.add(id);
    return !absent.length;
  };
  if (!inspect(lesson)) return null;
  const {id,title,principle,contrast,basis}=lesson;
  const more=crossCheck(r,q,options,id);
  let check=null;
  if (more && more!==id) {
    const other=lessons.get(more);
    if (!other) missing.add('practice:'+more);
    else if (inspect(other)) check={id:more,title:other.title,contrast:other.contrast,basis:other.basis};
  }
  return {id,title,principle,contrast,basis,anchor:anchorFor(r,id),check};
}
module.exports={learn,learnText,applyLesson};
