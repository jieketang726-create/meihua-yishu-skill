'use strict';
// Portable, editorial learning notes. No private library access and no scoring.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {resolveHex} = require('./existing.cjs');
const E = require('./engine.cjs');
const {verse} = require('./classic.cjs');
const zhiji=require('./zhiji.cjs');
const codes = {JJ:'《六十四卦经解》', GL:'《六爻梅花易卦例精解》'};
const manifests = {
  readers: [64,15,'5389469c5f7788bc38f7fe25a185b5da24135ff58f9a9fb73ac32cdda308a349'],
  examples:[145,8,'d276f7ff4c3c482698a26cb31872dbf8af6ebb7ce3030655402fd34974b5c22c']
};
const pad = (n,w=2) => String(n).padStart(w,'0');
const lineNames = h => h.lines.map((bit,i)=>E.lineName(i,bit));
const number = s => resolveHex(String(s).replace(/^0+(?=\d)/,''),'卦名').number;
const normal = s => String(s??'').normalize('NFKC').trim().toUpperCase();
function table(key, parse) {
  const [count,width,checksum] = manifests[key];
  try {
    const buf = fs.readFileSync(path.join(__dirname,'..','references','data',key+'.tsv'),'utf8').replace(/\r\n/g,'\n');
    if (createHash('sha256').update(buf).digest('hex')!==checksum) return null;
    const rows = buf.trimEnd().split('\n').slice(1).map(row=>row.split('\t'));
    if (rows.length!==count || rows.some((row,i)=>row.length!==width || +row[0]!==i+1 || row.some(cell=>!cell))) return null;
    return rows.map(parse);
  } catch {
    return null;
  }
}
function card([seq,name,p,x,starts,leaf,meaning,distinguish,analogy,...lines]) {
  const n=+seq, h=resolveHex(n), pp=starts.split(',').map(Number);
  if (h.name!==name || pp.length!==6 || !/^\d+[左右]$/.test(leaf)) throw Error('卦名或页码有误。');
  return {
    id:'JJ-'+pad(n), number:n, name, symbol:String.fromCodePoint(0x4dbf+n),
    structure:E.trigrams[h.upper-1].name+'上'+E.trigrams[h.lower-1].name+'下',
    meaning, distinguish, analogy, imageId:'GL-H'+pad(n), page:+p, imagePage:+x, analogyPage:leaf,
    lines:lineNames(h).map((name,i)=>({id:'JJ-'+pad(n)+'-'+(i+1), position:i+1, name, page:pp[i], cue:lines[i]}))
  };
}
function example([seq,p,method,pair,title,approach,feedback,lesson]) {
  const n=+seq;
  let chart=null;
  if (pair!=='-') {
    const [a,b]=pair.split('-').map(x=>resolveHex(+x));
    const diff=a.lines.flatMap((bit,i)=>bit!==b.lines[i]?[i]:[]);
    if (diff.length!==1 || n>=114) throw Error('例盘有歧义。');
    chart={base:a.name,changed:b.name,movingLine:diff[0]+1,movingName:lineNames(a)[diff[0]]};
  }
  const status=n===69?'fragment':n===70||n===71?'missing':'study';
  return {id:'GL-'+pad(n,3), number:n, method, page:p==='-'?null:p, status, title, chart,
    approach, feedback, lesson, use:'仅供对读，不参与定断'};
}
const cards=table('readers',card);
const examples=table('examples',example);
const missing=[...(!cards?['readers']:[]),...(!examples?['examples.tsv']:[])];
const count=pred=>examples?.filter(pred).length||0;
function stats() {
  return {books:[{id:'JJ',title:codes.JJ},{id:'GL',title:codes.GL}],
    hexagrams:cards?.length||0, lines:cards?.reduce((s,c)=>s+c.lines.length,0)||0,
    analogies:cards?.length||0, examples:count(e=>e.status==='study'), pairs:count(e=>e.chart),
    comparison:count(e=>e.method.startsWith('六爻')), fragment:[69], gaps:[70,71],
    includesSourceTexts:false, missing:[...missing]};
}
function need(v) {
  if (!v) throw Error('这部分随包学习资料缺失或校验不符，请恢复同版文件。');
  return v;
}
const cite=c=>codes.JJ+' PDF '+c.page+'（卦辞）、'+c.imagePage+'（大象附近） · '+codes.GL+' PDF '+c.analogyPage+'（意象）';
const caseCite=e=>codes.GL+' 例'+e.number+(e.page?' · PDF '+e.page:' · 原书印刷页 85–88 缺失');
const caseChart=e=>e.chart?[e.chart.base,e.chart.movingName+'动','之',e.chart.changed].join(' '):'';
const pairsFor=e=>e.chart?examples.filter(x=>x.chart?.base===e.chart.base&&x.chart?.changed===e.chart.changed&&x!==e).map(x=>x.id):[];
function material(e) {
  return {...e, chart:e.chart&&{...e.chart}, sameChart:pairsFor(e), citation:caseCite(e)};
}
function exampleText(e) {
  if (e.status!=='study') return [e.id+' · '+e.title+' · '+e.method,e.citation,e.approach,e.lesson].join('\n');
  return [e.id+' · '+e.title+' · '+e.method,caseChart(e), '书中读法　'+e.approach,'记载与反馈　'+e.feedback,
    '换题怎样用　'+e.lesson,e.citation,e.sameChart.length?'同盘对读　'+e.sameChart.join('、'):''].filter(Boolean).join('\n');
}
function find(term) {
  const all=need(examples), q=normal(term);
  const id=/^(?:GL-|例)?(\d{1,3})$/.exec(q);
  if (id) {
    const e=all[Number(id[1])-1];
    if (!e) throw Error('例号范围为 1 至 145。');
    return [material(e)];
  }
  if (!q) return all.map(material);
  const exact=/^(.+?)(?:之|变|→)(.+)$/u.exec(q);
  let hit;
  if (exact) {
    let names;
    try { names=exact.slice(1).map(s=>resolveHex(s).name); } catch { /* Also search ordinary words containing 变. */ }
    if (names) hit=all.filter(e=>e.chart?.base===names[0]&&e.chart.changed===names[1]);
  }
  if (!hit) {
    const m=/^GL:(\d+)([左右]?)$/.exec(q);
    let name;
    try {name=resolveHex(q).name;} catch { /* topic */ }
    hit=all.filter(e=>m?new RegExp('^'+m[1]+(m[2]||'[左右]')+'$').test(e.page):
      name?[e.chart?.base,e.chart?.changed].includes(name):
        [e.method,e.title,e.approach,e.feedback,e.lesson].some(t=>t.includes(q)));
  }
  return hit.map(material);
}
function examplesText(rows,details) {
  if (!rows.length) return '未找到匹配的学习例。可用例号、主题或本卦之变卦检索。';
  const intro='卦例对读 · '+rows.length+' 项　书中自述，未独立验证。单动只按本变差异复核，不套用他法。';
  return [intro,...rows.map(e=>details||rows.length<=4?exampleText(e):
    [e.id,e.method,e.title,caseChart(e),e.page?'PDF '+e.page:'缺页'].filter(Boolean).join(' · '))].join(details||rows.length<=4?'\n\n':'\n');
}
function guide(key,line) {
  const c=need(cards)[number(key)-1];
  const fn=normal(line).replace(/[动動]$/u,'');
  const selected=fn?c.lines.filter(l=>[l.name,String(l.position),'一二三四五六'[l.position-1]].includes(fn)):c.lines;
  if (!selected.length || (line!==undefined && !fn)) throw Error('请核对该卦的爻名或输入自下而上 1–6。');
  const related=examples?.filter(e=>e.chart?.base===c.name && (!fn||e.chart.movingLine===selected[0].position))||[];
  const out={...c,lines:selected.map(l=>({...l})),citation: cite(c),
    examples:related.map(e=>({id:e.id,title:e.title,method:e.method})),missing:[...missing]};
  try {
    const h=verse(c.number,selected[0].position);
    const combined=selected.map(l=>({...l,classic:verse(c.number,l.position).line}));
    if (combined.some(l=>l.name!==l.classic.name)) throw Error('爻序不符。');
    out.lines=combined;
    out.classic={statement:h.statement,image:h.image,tuan:h.tuan,source:h.source,url:h.url,licenseUrl:h.licenseUrl};
  } catch { out.missing.push('zhouyi'); }
  if (zhiji.missing.length) out.missing.push(...zhiji.missing);
  else out.zhiji=zhiji.guide(c.number,selected.map(l=>l.position));
  return out;
}
function guideText(c,details=false) {
  return [c.symbol+' '+c.name+' · '+c.structure+' · 文王卦序 '+c.number,
    ...(c.classic?['卦辞　'+c.classic.statement,'大象　'+c.classic.image,...(details?['彖　'+c.classic.tuan]:[])]:[]),
    '经解读法　'+c.meaning,'分辨　'+c.distinguish,'意象练习　'+c.analogy,
    c.citation,'爻意按初至上排列，查爻不另定动爻。',
    ...c.lines.flatMap(l=>[[l.name,l.classic?.text,l.cue,'经解 PDF '+l.page].filter(Boolean).join('　'),
      ...(details&&l.classic?['小象　'+l.classic.image]:[])]),
    ...zhiji.guideText(c.zhiji),
    ...(c.examples.length?['同本卦书例　'+c.examples.map(e=>e.id+' '+e.title+'（'+e.method+'）').join('、')]:[]),
    ...(c.classic?['经文底本　'+c.classic.source+' '+c.classic.url+' '+c.classic.licenseUrl]:[]),
    ...(c.missing.length?['资料缺项　'+c.missing.join('、')]:[])].join('\n');
}

function lookup(term) {
  const q=normal(term);
  if (!q) return [];
  const out=[];
  if (/^JJ:\d+[左右]$/.test(q)) throw Error('经解为单页排版，请只输入 PDF 页码。');
  const zero=/^JJ-(\d{1,2})(?:-([1-6X]))?$/.exec(q);
  const image=/^GL-H(\d{1,2})$/.exec(q);
  const page=/^(JJ|GL):(\d+)([左右]?)$/.exec(q);
  const named=/^GL-\d+$/.test(q);
  if (zero||image||named||page||Object.hasOwn(codes,q)) {
    if (zero || image || q==='JJ' || page?.[1]==='JJ') need(cards);
    if (named || q==='GL' || page?.[1]==='GL') need(examples);
  }
  let name;
  try { name=resolveHex(q).name; } catch { /* free text */ }
  for (const c of cards||[]) {
    const all=!page && !zero && !image && !named;
    const p=page?.[1]==='JJ'?+page[2]:-1;
    const jj=(zero && +zero[1]===c.number && !zero[2]) || (all && (q==='JJ'||name===c.name||
      [c.name,c.meaning,c.distinguish,codes.JJ].some(t=>t.includes(q)))) || c.page===p;
    const gl=(image && +image[1]===c.number) || (all&&(q==='GL'||name===c.name||
      [c.analogy,codes.GL].some(t=>t.includes(q)))) ||
      (page?.[1]==='GL'&&c.analogyPage.startsWith(page[2])&&parseInt(c.analogyPage)===+page[2]&&c.analogyPage.endsWith(page[3]));
    if (jj || (zero && +zero[1]===c.number && zero[2]==='X') || c.imagePage===p) {
      out.push({id:zero?.[2]==='X'?c.id+'-X':c.id,source_id:'JJ',title:c.name+' · '+c.structure,
        summary:c.meaning,conditions:[c.distinguish],citation:codes.JJ+' PDF '+c.page+'（卦辞）、'+c.imagePage+'（大象附近）',
        related:c.lines.map(l=>l.id)});
    }
    for (const l of c.lines) {
      if (p===l.page || (zero && +zero[1]===c.number && +zero[2]===l.position) || (all&&l.cue.includes(q))) {
        out.push({id:l.id,source_id:'JJ',title:c.name+' · '+l.name,summary:l.cue,conditions:['按本卦实际动爻取用。'],
          citation:codes.JJ+' PDF '+l.page+'（爻辞起页）',related:[c.id]});
      }
    }
    if (gl) out.push({id:c.imageId,source_id:'GL',title:c.name+' · 意象练习',summary:c.analogy,
      conditions:['引申示例需与所问场景相合。'],citation:codes.GL+' PDF '+c.analogyPage,related:[c.id]});
  }
  if (examples && !zero && !image && (!page||page[1]==='GL')) {
    const hits=q==='GL'?examples.map(material):/^\d+$/.test(q)?[]:find(q);
    for (const e of hits) out.push({id:e.id,source_id:'GL',title:e.title+' · '+e.method,summary:e.approach,
      conditions:[caseChart(e),e.feedback,e.lesson].filter(Boolean),citation:e.citation,related:e.sameChart});
  }
  return out.map(e=>({...e,eligible:false,use:'学习',layer:'梅间整理'}));
}
const roles = [
  ['base','本卦','所问的处境'], ['mutual','互卦','内在关系与阻力'], ['changed','变卦','动处改变后的条件'],
  ['opposite','错卦','阴阳反转的对照'], ['reversed','综卦','倒转次序换角度看']
];
const uses = {
  general:'先核对时段、场所和人做了什么。选一条最贴题的异读，指出哪些事实能把它与主断分开。',
  imagery:'辨物只比较题目所问的形态、位置或用途。五卦不排成时间线。',
  weather:'天气只以本、互、变的六个经卦取象。五卦释义供学习，错综和爻辞不据以定晴雨。',
  structure:'只作传统文化与卦形说明，不据卦判断健康、安全、法律或投资决定。'
};
function comparisons(r,question) {
  if (!examples || r.topic==='sensitive' || r.scope==='imagery' || r.weather) return [];
  const q=String(question||'');
  const groups=[
    [/第二志愿|二志愿|递补志愿|志愿录取/u,9],
    [/竞聘|补位|岗位空缺/u,7],
    [/支票|补发|补办证件/u,43],
    [/找回|丢失|弄丢|遗失|找不到/u,38],
    [/迟到|晚点|堵车|还没到|没来赴约/u,111],
    [/决胜|比分|第几局|夺冠/u,5],
    [/等.*电话|回电话|回电/u,63],
    [/宴请|来几个人|备餐/u,58]
  ];
  const id=r.event?.payout?15:groups.find(([pattern])=>pattern.test(q))?.[1];
  const e=examples[id-1];
  // A case illustrates a distinction. No original outcome, matching score or divination by analogy.
  if (!e || !['象数','复盘','数例'].includes(e.method)) return [];
  return [{id:e.id,title:e.title,lesson:e.lesson,citation:caseCite(e),use:'仅借核验方法，不借结论'}];
}
function five(chart,r,question) {
  if (!cards) return null;
  const scope=r.topic==='sensitive'?'structure':r.weather?'weather':r.scope==='imagery'?'imagery':'general';
  const seen=new Map();
  const items=roles.map(([key,role,focus])=>{
    const h=chart[key], c=cards[h.number-1];
    if (!c || h.name!==c.name) throw Error('学习条目与排盘不符。');
    const {id,number,name,symbol,structure,meaning,distinguish,analogy,page,imagePage,analogyPage,imageId}=c;
    const duplicateOf=seen.get(number);
    if (!duplicateOf) seen.set(number,role);
    const item={key,role,focus,number,name,symbol,structure,id,page,imagePage,meaning,
      ...(duplicateOf&&{duplicateOf}),use:key==='opposite'||key==='reversed'?'对照，不能另算一次':'释义'};
    if (scope==='general'||scope==='imagery') Object.assign(item,{distinguish,analogy,analogyPage,imageId});
    if (key==='base' && (scope==='general'||scope==='imagery')) {
      const l=c.lines[chart.movingLine-1];
      if (l.name!==chart.movingName) throw Error('本卦动爻与学习条目不符。');
      item.moving={...l};
    }
    if (key==='mutual' && chart.mutualSource==='changed') item.focus='纯乾坤从变卦取互，看内在关系';
    return item;
  });
  return {scope,books:codes,items,examples:comparisons(r,question),
    use:uses[scope]+' 各卦按角色解释，同名不重复计证。类比和书例不是事实。'};
}
function display(learning,details=false) {
  if (!learning) return [];
  const lines=['','五卦对读 · 《六十四卦经解》与卦例意象',learning.use];
  for (const c of learning.items) {
    const label=c.role+' '+c.symbol+' '+c.name+'（'+c.structure+'）· '+c.focus;
    lines.push(label+(c.duplicateOf?'　与'+c.duplicateOf+'同象，换角度看。':'　'+c.meaning+'〔经解 PDF '+c.imagePage+' 附近〕'));
    if (c.moving) lines.push('本卦'+c.moving.name+'　'+c.moving.cue+'〔经解 PDF '+c.moving.page+'〕');
    if (details && c.distinguish && !c.duplicateOf) lines.push('辨别　'+c.distinguish,'意象练习　'+c.analogy+'〔卦例 PDF '+c.analogyPage+'〕');
  }
  for (const ex of learning.examples) lines.push('相关练习　'+ex.title+'　'+ex.lesson+'〔'+ex.citation+'〕');
  return lines;
}
module.exports={stats,lookup,find,examplesText,guide,guideText,five,display,missing};
