'use strict';
// Edition-specific notes and editorial questions. No casting, re-ranking or private file access.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {lineName}=require('./engine.cjs');
const digest='2437c81617c8c133fe4b89377dd75da8fb9530875458843708643be40dc30bcb';
function load(){
  try {
    const raw=fs.readFileSync(path.join(__dirname,'../references/data/zhiji.json'),'utf8').replace(/\r\n/g,'\n');
    return createHash('sha256').update(raw).digest('hex')===digest ? JSON.parse(raw) : null;
  } catch {return null;}
}
const data=load();
const missing=data?[]:['zhiji'];
function checked(){
  if (!data) throw Error('知几选读缺失或校验不符，请恢复同版 zhiji.json。');
  return data;
}
const books=new Map(data?.sources.map(b=>[b.id,b])||[]);
const titles=id=>books.get(id.slice(0,2)).title;
function stats(){
  const count=id=>data?.notes.filter(x=>x.id.startsWith(id+'-')).length||0;
  return {books:data?.sources.map(b=>({...b}))||[],zhouyi:count('ZY'),yinfu:count('YF'),
    trigrams:data?.trigrams.length||0,hexagrams:data?.hexagrams.length||0,
    checks:data?.hexagrams.reduce((s,h)=>s+h.lines.length,0)||0,includesSourceTexts:false,missing:[...missing]};
}
const locate=(section,lines)=>'转写稿 sec-'+section+' 第 '+[...new Set(lines)].join('–')+' 行';
function note(row){
  const {tags,lines,...fields}=row;
  return {...fields,lines:[...lines],citation:titles(row.id)+' · '+row.part+' · '+locate(row.section,lines)};
}
const byId=new Map(data?.notes.map(n=>[n.id,n])||[]);
const select=ids=>[...new Set(ids)].map(id=>note(byId.get(id)));
function guide(number,positions){
  const h=checked().hexagrams[number-1];
  if (!h||h.number!==number) throw RangeError('请核对文王卦序。');
  const ids=[];
  const lines=positions.map(position=>{
    const line=h.lines[position-1];
    if (!Number.isInteger(position)||!line) throw RangeError('请核对爻位。');
    if (line.noteId) ids.push(line.noteId);
    return {...line,position,citation:'《周易》'+h.name+'·'+line.name+' · '+locate(h.section,[line.at])+'附近'};
  });
  return {number,name:h.name,focus:h.focus,lines,notes:select(ids),
    use:'逐爻辨读为梅间所拟。按章查考，行号含空行，不是印刷页码。'};
}
const renderNote=n=>[n.id+' · '+n.title+'　'+n.kind+'“'+n.phrase+'”',n.context,'梅间应用　'+n.apply,'边界　'+n.limit,n.citation].join('\n');
function guideText(g){
  if (!g) return [];
  return ['知几 · '+g.focus,...g.lines.map(l=>l.name+'辨读　'+l.check+'〔'+l.citation+(l.anchor?'，'+l.anchor:'')+'〕'),
    ...g.notes.map(renderNote)];
}
// Normalize for search only. Originals and quotations always keep their own wording.
const variants=Object.fromEntries('幾几機机陰阴經经豐丰雖虽無无動动於于會会應应觀观變变時时異异傳传書书釋释學学義义讀读處处賊贼餘余險险臨临為为終终與与澤泽風风愛爱來来萬万歸归發发懷怀門门辭辞繫系雲云數数轉转達达遷迁離离濟济節节兌兑貞贞過过恆恒進进實实專专損损謙谦閒闲賁贲從从復复窮穷賢贤況况體体審审類类驗验當当陽阳張张龍龙貴贵聖圣靜静綸纶隨随執执盡尽鮮鲜兩两見见極极識识詩诗補补選选隱隐設设諸诸遠远彙汇漸渐難难衝冲晉晋將将間间啟启斷断徵征搖摇誤误論论樣样'.match(/../gu).map(pair=>[...pair]));
function searchKey(s){
  return s.normalize('NFKC').toUpperCase().replace(/[\s，,。、“”《》·]/gu,'').replace(/./gu,c=>variants[c]||c);
}
function lookup(term){
  const q=String(term||'').normalize('NFKC').trim().toUpperCase();
  if (!q) return [];
  const text=searchKey(q);
  if (!text) return [];
  const direct=/^(ZY|YF)(?:$|[-:])/.test(q);
  if (!data&&!direct) return [];
  const {notes}=checked();
  const page=/^(ZY|YF):(\d+)$/.exec(q);
  return notes.filter(n=>page ? n.id.startsWith(page[1]) && n.lines[0]<=+page[2] && +page[2]<=n.lines[1] :
    direct ? n.id===q || n.id.slice(0,2)===q :
    [titles(n.id),n.part,n.title,n.phrase,n.context,n.apply,n.limit,...n.tags].some(x=>searchKey(x).includes(text)))
    .map(row=>{
      const n=note(row);
      return {...n,source_id:n.id.slice(0,2),eligible:false,layer:n.kind,use:'知几选读',
        summary:n.kind+'“'+n.phrase+'”　'+n.context,conditions:['梅间应用　'+n.apply,'边界　'+n.limit]};
    });
}
const steps=[
  ['观理','哪些现象看起来相像，实际作用却不同？','ZY-09','YF-14'],
  ['察时','事情走到哪一步，同样的选择为何有时合适、有时太迟？','ZY-32','YF-07'],
  ['知几','若还不知道答案，哪一个细小变化会先把两种走向区分开？','ZY-16','YF-13'],
  ['观心','我为何认定这个形象代表这一方，交换角色会怎样？','ZY-08','YF-08'],
  ['应变','如果选择改变，它通过什么条件影响哪一项结果？','ZY-14','YF-15']
];
function lesson(q='zhiji'){
  const {notes,scope,locator,trigrams}=checked();
  if (q==='zhiji'||searchKey(q)==='知几') return {mode:'zhiji',scope,locator,
    title:'知几 · 先遮住结果，再看事情会在哪里转向',
    steps:steps.map(([title,question,...ids])=>({title,question,notes:select(ids)})),
    trigrams:trigrams.map(x=>({...x})),next:'ZY1'};
  const code=/^(ZY|YF)(\d+)$/i.exec(q);
  if (!code) throw Error('用 learn zhiji 或按 ZY1、YF1 分批读。');
  const series=code[1].toUpperCase(), page=Number(code[2]);
  const all=notes.filter(n=>n.id.startsWith(series+'-')),size=5,pages=Math.ceil(all.length/size);
  if (!page||page>pages) throw Error('请用 learn '+series+'1 至 '+series+pages+' 选择批次。');
  return {mode:'zhiji-batch',series,page,pages,scope,locator,
    entries:all.slice((page-1)*size,page*size).map(note),next:page<pages?series+(page+1):null};
}
function lessonText(r){
  if (r.mode==='zhiji-batch') return [titles(r.series)+'知几选读 · '+r.page+' / '+r.pages,r.scope,r.locator,
    ...r.entries.map(renderNote),r.next?'下一批用 learn '+r.next:'本系列已到最后一批。'].join('\n\n');
  return [r.title,r.scope,r.locator,...r.steps.flatMap(s=>['',s.title+'　'+s.question,...s.notes.map(renderNote)]),
    '', '卦德对读 · 《周易·说卦》转写稿 sec-80，第 15048–15066 行',
    ...r.trigrams.map(t=>t.name+' · '+t.quality+'　'+t.act+'。'+t.check),
    '逐篇通读用 learn ZY1 至 ZY7、learn YF1 至 YF4。逐爻辨读用 guide 丰 初九。'].join('\n');
}

// Keep these comparisons conditional. Only wenxin/event describes what was reported.
function comparison(r){
  const {wenxin:w,context:c,event:e}=r;
  const choose=(key,source,signal,effect)=>({key,source,signal,effect});
  if (e?.condition==='closed') return choose('closed','ZY-20',
    '原时限内是否曾有仍可利用的机会，后来有没有另开窗口。',
    '已结束的机会按当时记录核对。后来重新开放只影响新窗口。');
  if (e?.ride){
    const {wait,observations,coverage}=e.ride;
    const current=observations.filter(x=>x.basis==='reported'&&x.leg===coverage);
    if (['allowed','compare','next'].includes(wait)) return choose('requeue','ZY-14',
      '若换班，比较两次上下客之后可及的空位和本人前面的候座人数。',
      '重新排队若使轮到本人时还有空位，才有利于上车即坐。只多等一段时间不能推出有座。');
    if (current.some(x=>x.key==='empty')) return choose('no-seat','ZY-18',
      '核对无空位说的是开门前，还是上下客结束之后。',
      '上下客后仍满，只影响上车这一刻。中途是否有人让出座位要另看。');
    return choose('seat','ZY-05','开门后先看本人够得着的空位会不会在轮到自己之前被坐完。',
      '下客腾位与上客竞争可同时增加。人多本身分不出哪种结果。'+
      (c?.window==='opening'?'中途再坐到不计入这一问。':'每段只按实际搭乘和所问时点核对。'));
  }
  if (e?.payout){
    if (w?.partial||e.payoutTarget==='剩余款项实际到账') return choose('balance','ZY-20',
      '只看余款是否进入本次支付批次，以及剩余的清算时间。',
      '若仅首笔已入账，不能据此推出余款也会按时到账。排期与实收分开核对。');
    return choose('payment','ZY-18','先核对本批支付范围与划款状态，再看所问期限内的入账记录。',
      '资格已定仍可能等候划款。分批若只是一种可能，不据此断定会分批、分几次或每次金额。');
  }
  switch(w?.kind){
    case 'trade':return choose('trade','ZY-12','轮到本人时，库存能否为当前订单保留到付款完成。','进入队列与锁定库存有别，锁单还须在有效期内确认。');
    case 'shipment':return choose('shipment','ZY-18','对照承运方揽收记录或抵达当地的扫描时间。','发货与送达分别核对。生成单号不能证明已经交给承运方。');
    case 'relationship':case 'reply':return choose(w.kind,'ZY-10','辨明回应来自本人、自动通知还是转述，是否涉及所问事项。','只问回复就按收到该回复核对。若问是否履约，仍看对方是否落实。');
    case 'exam':return choose('exam','ZY-05','先核正式规则究竟逐项设线还是只看总评。','若每项都必须过线，总分高也不能弥补一项未达标。若尚无信息，不能凭外物断出分数。');
    case 'selection':return choose('selection','ZY-18','看名单是否还需审核，所问资格有没有进一步限制。','候选名单可以确认入围。正式获选和之后兑现的待遇要各自核实。');
    case 'travel':return choose('travel','ZY-12','看通道尚未关闭的时间是否足够完成剩余路程。','抵达入口和完成通行可能在不同时间，按所问节点核验。');
  }
  if (c?.goal==='choice') return choose('choice','ZY-14','比较两个选项真正不同的一项条件，保留相同的其他条件。',
    '若两条路仍受同一限制，不能只凭换了做法就说更有利。');
  if (c?.window==='deadline') return choose('deadline','ZY-12','核对必经环节最早何时能完成，之后还有多少时间。',
    '出现进展可以支持事情在推进，仍需辨清能否赶上时限。');
  return choose('open','ZY-16','从原问找一项在结果揭晓前能看见、而两种解释预期不同的变化。',
    '先说哪一项判断会因此改变。若没有这样的线索，说明暂时分不出的部分，不补造征兆。');
}
function movement(chart){
  const side=chart.movingLine<=3?'lower':'upper';
  const part=h=>data.trigrams[h[side]-1];
  const a=part(chart.base),b=part(chart.changed),other=chart.ti.name;
  return {side:side==='lower'?'下':'上',fixed:other,from:a.name,to:b.name,
    action:a.act+' → '+b.act,check:b.check,citation:'《周易·说卦》'+locate(80,[15048,15066])};
}
// Relationships are for reading the text. They never provide a second moving line.
function position(chart){
  const i=chart.movingLine-1, bits=chart.base.lines, j=(i+3)%6;
  return {central:i===1||i===4,correct:bits[i]===(1-i%2),
    neighbors:[i-1,i+1].filter(n=>n>=0&&n<6).map(n=>lineName(n,bits[n])),
    counterpart:lineName(j,bits[j]),complementary:bits[i]!==bits[j],source:'ZY-26'};
}
function build(chart,r,options={}){
  if (!data || r.topic==='sensitive' || r.scope==='structure') return null;
  if (r.weather){
    const [n]=select(['YF-14']);
    n.apply='把迹象和实际落雨分开。若有实况，只用它说明已知时地，换到另一时段须另看。';
    return {scope:'weather',notes:[n],caution:'只核所问时地的本互变六象，不用爻辞定晴雨，不向用户索取答案。'};
  }
  if (r.scope==='imagery') return {scope:'imagery',notes:select(['ZY-09']),
    caution:'只比较形态、功能、位置等所问特征。相似处不足以区分时保留不确定性，不问谜底。'};
  const g=guide(chart.base.number,[chart.movingLine]);
  const line=g.lines[0];
  if (line.name!==chart.movingName) throw Error('知几爻位与本卦不符。');
  const turn=movement(chart);
  const {source,...contrast}=comparison(r);
  const external=options.observation||'none';
  const outside=['seen','heard','mixed'].includes(external);
  const references=[g.notes[0]?.id,turn.to==='艮'?'ZY-21':source].filter(Boolean);
  const second=outside?'YF-08':external==='thought'?'YF-04':
    ({requeue:'YF-15',seat:'YF-14',payment:'YF-07',balance:'YF-07',choice:'YF-12',
      exam:'YF-14',travel:'YF-05',deadline:'YF-06',closed:'YF-13'})[contrast.key]||'YF-13';
  return {scope:'general',focus:g.focus,moving:line,position:position(chart),turn,contrast,
    notes:select([...references,second]),
    observation:outside?'只据用户报告的当时见闻。若交换主客就能反断，外应不足以单独取舍。':
      external==='thought'?'心中念头只表明关注点，不能当成已经发生的外应。':null,
    use:'这是选读和条件比较。按实际情形取舍，不能计票、改盘或当作必须发给用户的问题。'};
}
function display(z,details=false){
  if (!z) return [];
  const parts=[];
  if (z.moving){
    const t=z.turn,l=z.moving;
    parts.push('知几 · '+l.name+'辨读　'+l.check+'〔'+l.citation+(l.anchor?'，'+l.anchor:'')+'〕',
      t.side+'卦'+t.from+'变'+t.to+'，'+t.fixed+'不变。可比较　'+t.action+'。'+t.check,
      '核对条件　'+z.contrast.signal+z.contrast.effect);
    if (z.observation) parts.push(z.observation);
  } else parts.push('知几 · '+z.caution);
  if (details) parts.push(...z.notes.map(renderNote));
  else parts.push('选读　'+z.notes.map(n=>n.id+' '+n.title+'（'+titles(n.id)+' · '+n.part+'）').join('　'));
  return parts;
}
function library(){
  const {scope,locator,trigrams,notes}=checked();
  return {scope,locator,trigrams,variants,notes:notes.map(n=>({...note(n),tags:n.tags})),steps};
}
module.exports={missing,stats,guide,guideText,lookup,lesson,lessonText,build,display,library};
