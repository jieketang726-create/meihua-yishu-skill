'use strict';
// Separate indexes for the two catalogues, dedicated methods and whole hexagrams.
// None of these tables participates in computing lines, elements or directions.
const fs=require('node:fs');
const path=require('node:path');
const E=require('./engine.cjs');
const S=require('./study.cjs');
const {resolveHex}=require('./existing.cjs');
const trigrams=E.trigrams.map(t=>t.name);
const hexagrams=Object.values(E.hexagrams).sort((a,b)=>a.number-b.number);
const missing=[];
function readRows(name,header,n,validate,unique) {
  try {
    const [head,...lines]=fs.readFileSync(path.join(__dirname,'../references/data',name+'.tsv'),'utf8')
      .replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
    const keys=header.split(' ');
    if (head!==keys.join('\t')||lines.length!==n) throw Error();
    const rows=lines.map((line,i)=>{
      const values=line.split('\t');
      if (values.length!==keys.length || values.some(x=>!x.trim())) throw Error();
      const r=Object.fromEntries(keys.map((key,j)=>[key,values[j]]));
      if (!validate(r,i)) throw Error();
      return r;
    });
    if (unique && new Set(rows.map(unique)).size!==n) throw Error();
    return rows;
  } catch {
    missing.push(name);
    return [];
  }
}
const inLF=(span,low=1,high=323)=>S.validLocation({book:'LF',span}) &&
  span.split(/[,-]/).every(s=>+s>=low && +s<=high);
const img=readRows('lifeng-images','篇 卦 栏 扫描页 取意',412,
  r=>trigrams.includes(r.卦) && (r.篇==='类属'?inLF(r.扫描页,54,64):
    r.篇==='卦应' && inLF(r.扫描页,162,171)),r=>r.篇+r.卦+r.栏);
const main=readRows('lifeng-trigrams','卦 象理 引申 生体 克体 寻物页 寻物 射色页 射色 质用 声音',8,
  (r,i)=>r.卦===trigrams[i] && inLF(r.寻物页,97,98) && r.射色页===(r.卦==='兑'?'171':'152'));
const whole=readRows('hexagram-sense','卦名 要义 取象 辨别 参照',64,
  (r,i)=>r.卦名===hexagrams[i].name && ['148','149','象'].includes(r.参照));
const notes=readRows('lifeng-reading','扫描页 卷 主题 读书笔记',91,r=>inLF(r.扫描页),r=>r.主题);
const guides=readRows('lifeng-guides','编号 篇名 扫描页 专题 读法 辨别',44,
  (r,i)=>r.编号==='J'+String(i+1).padStart(2,'0') && /^[a-z]+(?:,[a-z]+)*$/.test(r.专题)
    && inLF(r.扫描页,25,307)).map(r=>({id:r.编号,title:r.篇名,pages:r.扫描页,topics:r.专题.split(','),
    rule:r.读法,check:r.辨别}));
const methods=readRows('lifeng-methods','扫描页 组 名称 取法 例子 限度',33,r=>inLF(r.扫描页),r=>r.组+r.名称);
const lf=span=>'李峰注解本 · 扫描页 '+span;
const formPages='43-44,162-171';
const trigramIndex=new Map(main.map(r=>[r.卦,r]));
const catalog=new Map(img.map(r=>[r.篇+r.卦+r.栏,r]));
const image=(name,column,section='类属')=>catalog.get(section+name+column);
function sense(h) {
  const r=whole[h.number-1];
  if (!r || r.卦名!==h.name) return null;
  return {number:h.number,name:h.name,theme:r.要义,image:r.取象,contrast:r.辨别,
    source:r.参照==='象'?'梅间引申 · 参《周易》第 '+h.number+' 卦大象':'梅间引申 · 参'+lf(r.参照)};
}
const alias=new Map(Object.entries({'音信':'信音','颜色':'五色','色':'五色','口味':'五味','味道':'五味',
  '数量':'数目','消息':'信音','器具':'器用','材质':'质用','方位':'方道','定位':'寻物','失物':'寻物',
  '射覆颜色':'射色','声调':'声音','声音特点':'声音','回信':'信音','財':'财','卦义':'象理'}));
const folded=s=>S.norm(s).replaceAll('離','离').replaceAll('顏','颜');
const canonical=s=>alias.get(folded(s))||folded(s);
const projected=(trigram,category,cue,pages,section)=>({trigram,section,category,cue,pages,source:lf(pages)});
function specials(r) {
  return [['象理',r.象理,formPages],['引申',r.引申,formPages],['生体',r.生体,'73'],
    ['克体',r.克体,r.卦==='乾'?'73':'74'],['寻物',r.寻物,r.寻物页],['射色',r.射色,r.射色页],
    ['质用',r.质用,'43,145-146,152,162-171']].map(([cat,text,page])=>
      projected(r.卦,cat,text,page,cat==='射色'&&r.卦==='兑'?'卦应补色':'解卦提要'));
}
const manual=[...main.flatMap(specials),...img.map(r=>projected(r.卦,r.栏,r.取意,r.扫描页,r.篇))];
function stats(){
  return {primary:'LF',trigrams:main.length,categories:img.filter(r=>r.篇==='类属').length,
    responses:img.filter(r=>r.篇==='卦应').length,hexagrams:whole.length,sections:notes.length,
    guides:guides.length,appendix:methods.length,missing:[...missing]};
}
function xiang(args) {
  if (args.length>2 || args.some(a=>!a.trim()||a.length>40)) throw Error('用 xiang 加卦名或栏目，如 xiang 乾 射色。');
  const [name='',category='']=args.map(folded);
  const filter=trigrams.includes(name);
  if (!name) return {mode:'index',...stats(),columns:[...new Set(manual.map(x=>x.category))],
    scope:'查单卦与栏目用 xiang 兑 信音，查六十四卦用 xiang 泽水困。生克须核原体，古代身份、病药、数字等仅供查书。'};
  if (!filter && category) throw Error('第一项请用八卦名，如兑。');
  const topic=canonical(filter?category:name);
  const rows=manual.filter(r=>(!filter||r.trigram===name)&&(!topic||canonical(r.category)===topic));
  if (rows.length) return {mode:'trigram',rows,missing:missing.filter(x=>['lifeng-images','lifeng-trigrams'].includes(x)),
    scope:'按所问取一栏。射覆问颜色先用射色。古代身份、病药、方位和数目只供查书，须另核现实条件。'};
  if (filter) return {mode:'trigram',rows:[],missing,scope:'此卦没有对应专栏，勿移用别卦。可查事意或引申。'};
  const record=sense(resolveHex(name));
  if (!record) throw Error('缺少六十四卦取象表，请检查技能包。');
  return {mode:'hexagram',record,scope:'整体卦义帮助辨处境。先核时段与体用，不凭吉凶字面下判断。'};
}
function book(args) {
  if (args.length>1) throw Error('一次查一个扫描页或主题，如 book LF:149。');
  const key=folded(args[0]??'');
  if (key.length>80) throw Error('查阅主题不超过 80 字。');
  const pg=/^(?:lf[:.]?)?(?:第)?(\d+)页?$/.exec(key);
  if (!key) return {mode:'contents',items:notes.map(r=>({pages:r.扫描页,title:r.主题})),missing,
    scope:'李峰本通读笔记，按资料包扫描页定位，主题可跨页。用 book 74 或 book 观物 阅读。字诀仅收在附录。'};
  const appendix=key==='附录'||key==='字诀';
  const items=notes.filter(r=>!appendix && (pg?S.contains(r.扫描页,+pg[1]):
    key==='卷'+r.卷 || folded(r.主题+r.读书笔记).includes(key)))
    .map(r=>({pages:r.扫描页,title:r.主题,note:r.读书笔记,source:lf(r.扫描页)}));
  if(!appendix) for (const g of guides) {
    const hit=pg?S.contains(g.pages,+pg[1]):key==='解卦'||key==='歌诀'||key===g.id.toLowerCase()||
      g.topics.includes(key)||folded(g.title).includes(key);
    if (hit) items.push({id:g.id,pages:g.pages,title:g.id+' · '+g.title,note:g.rule+g.check,source:lf(g.pages)});
  }
  if (appendix || pg && +pg[1]>=173 || key.length>1 && !/^卷/.test(key)) {
    for (const r of methods) {
      if (!(appendix || (pg?S.contains(r.扫描页,+pg[1]):folded(r.组+r.名称).includes(key)))) continue;
      items.push({pages:r.扫描页,title:r.组+' · '+r.名称,note:r.取法+r.例子+r.限度,source:lf(r.扫描页)});
    }
  }
  return {mode:'notes',items,missing,scope:'按所在段落定位，含梅间的应用与辨误。附录不参与日常起卦和解卦。'};
}
function render(r) {
  const lines=[r.scope];
  if (r.columns) lines.push(r.columns.join('、'));
  if (r.record) {
    const x=r.record;
    lines.push(x.name+' · '+x.theme,x.image,x.contrast,x.source);
  }
  for (const x of r.rows||[]) lines.push(x.trigram+' · '+x.section+' · '+x.category+'　'+x.cue+'（'+x.source+'）');
  for (const x of r.items||[]) lines.push(x.pages+'　'+x.title+(x.note?'\n'+x.note:''));
  if (r.items?.length===0) lines.push('未命中，可改用扫描页或书中篇名。');
  if (r.missing?.length) lines.push('缺少或未通过校验　'+r.missing.join('、'));
  return lines.join('\n');
}
function lookup(key) {
  const g=guides.find(x=>x.id===key);
  if (!g) return [];
  return [{id:g.id,title:g.title,layer:'李峰本读法',use:'按题查阅',eligible:false,guide:false,
    summary:g.rule,conditions:[g.check],citation:lf(g.pages)}];
}
function forTopic(topic,transform) {
  // Old alternate casting methods and anecdotal diagnoses stay in the study index.
  const dedicated={person:'J03',attire:'J41',change:'J36',reply:'J41',color:'J38',count:'J35',shape:'J32',function:'J32',
    identify:'J32',material:'J25',system:'J43',cooperation:'J14',seat:'J18',review:'J18',deadline:'J29',verse:'J34'};
  const g=guides.find(x=>dedicated[topic] ? x.id===dedicated[topic] && (x.id!=='J36'||transform)
    : x.topics.includes(topic)&&!['J20','J22','J36','J40'].includes(x.id));
  if (!g) return null;
  return {id:g.id,title:g.title,source:lf(g.pages),rule:g.rule,check:g.check};
}
module.exports={lookup,forTopic,readRows,stats,xiang,book,render,image,sense,tri:name=>trigramIndex.get(name),lf,formPages,missing};
