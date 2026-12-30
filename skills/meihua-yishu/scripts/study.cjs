'use strict';
// Independent source layer. Its citations refer to normalized book records, not the older PDF index.
const fs=require('node:fs');
const path=require('node:path');
const E=require('./engine.cjs');
const {existing,resolveHex}=require('./existing.cjs');
const {visual}=require('./diagram.cjs');

function read(name) {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname,'../references/data',name+'.json'),'utf8'))||{}; }
  catch { return {}; }
}
const manifest=read('editions');
const lifeng=read('lifeng');
const data=read('study');
const books=new Map(Object.entries(manifest.sources||{}).filter(([,s])=>s && typeof s.title==='string'
  && ['core','weak','collation'].includes(s.tier) && Number.isInteger(s.records)));
const sourceList=Array.from(books,([id,b])=>({id,...b,coverage:'study',edition:manifest.edition,
  scope:manifest.scope?.[b.tier]}));
const spans=/^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/;
const ranges=s=>s.split(',').map(range=>{
  const [a,b=a]=range.split('-').map(Number);
  return [a,b];
});
const contains=(s,n)=>ranges(s).some(([a,b])=>a<=n && n<=b);
function validLocation(loc) {
  const book=books.get(loc?.book);
  if (!book || typeof loc.span!=='string' || !spans.test(loc.span)) return false;
  if (book.volumes ? !Array.isArray(book.volumes) || !book.volumes.includes(loc.volume) : !!loc.volume) return false;
  const pages=book.unit==='记录'?'1-'+book.records:(book.volumes?book.pages?.[loc.volume]:book.pages);
  if (typeof pages!=='string' || !spans.test(pages)) return false;
  // Some scans have skipped numbers. A recorded span must not silently cover a gap.
  return ranges(loc.span).every(([a,b])=>a>0 && b>=a && ranges(pages).some(([lo,hi])=>lo<=a && b<=hi));
}
function accept(r) {
  return r && [r.id,r.title,r.summary,r.limit,r.layer,r.use].every(v=>typeof v==='string' && v.trim())
    && Array.isArray(r.at) && r.at.length>0 && r.at.every(validLocation)
    && (!r.aliases || (Array.isArray(r.aliases) && r.aliases.every(s=>typeof s==='string')))
    && (!r.related || (Array.isArray(r.related) && r.related.every(id=>typeof id==='string')));
}
const list=xs=>Array.isArray(xs)?xs.filter(accept):[];
const cards=list(data.cards);
const images=list(data.images).filter(r=>r.use==='类象' &&
  ['trigram','direction','shape','place','action'].every(k=>typeof r.features?.[k]==='string' && r.features[k]));
const cases=list(read('examples').cases).filter(r=>r.use==='书例' && typeof r.given?.base==='string' &&
  Array.isArray(r.related) && (r.status!=='single'||(Number.isInteger(r.check?.moving) && r.check.changed)));
const records=[...cards,...images,...cases];
const index=new Map(records.map(r=>[r.id,r]));
const version=data.version;
const entry=id=>index.get(id);
const canGuide=r=>r?.use==='解读' && Array.isArray(r.at) && r.at.some(l=>books.get(l.book)?.tier==='core');
function cite(row) {
  return row.at.map(({book,volume,span})=>{
    const b=books.get(book);
    const tail=b.tier==='weak'?'（仅定位）':b.tier==='collation'?'（校读）':'';
    return [b.title,volume,b.unit+' '+span+tail].filter(Boolean).join(' · ');
  }).join(' / ');
}
const statusText={single:'单动可复核',conflict:'原记有冲突',multiple:'本变相差多爻',
  incomplete:'只存本卦',static:'原记静卦'};
const statuses=new Set(Object.keys(statusText));
const idName=no=>'LF-'+String(no).padStart(3,'0');
const exampleName=no=>'LF-C'+String(no).padStart(2,'0');
const compareName=no=>'HX-'+String(no).padStart(3,'0');
const imgName=no=>'LF-X'+String(no).padStart(2,'0');
const sourceIsLF=record=>record.at.length===1 && record.at[0].book==='LF';
function sectionAt(page) {
  const sections=lifeng.sections;
  if (!Array.isArray(sections)) return null;
  const section=sections.findLast(s=>Array.isArray(s)&&s[0]<=page);
  return section?{from:section[0],volume:section[1],heading:section[2]}:null;
}
function pageInfo(row) {
  const loc=row.at.find(at=>at.book==='LF');
  return loc ? sectionAt(ranges(loc.span)[0][0]) : null;
}
function inVolume(row,volume) {
  return row.at.some(loc=>loc.book==='LF' && ranges(loc.span).some(([a,b])=>{
    for (let i=a;i<=b;i++) if (sectionAt(i)?.volume===volume) return true;
    return false;
  }));
}
function explain(row){
  return {...row,guide:canGuide(row),citation:cite(row),section:pageInfo(row),
    ...(row.status?{caseStatus:statusText[row.status]}:{})};
}
const variants=new Map([
  '體体 變变 歸归 學学 應应 時时 風风 說说 見见 觀观 書书 臨临 尋寻 購购 業业 斷断 兌兑 無无 實实 損损 動动 為为',
  '剝剥 賁贲 過过 隨随 會会 數数 聲声 陰阴 陽阳 復复 間间 記记 問问 類类 額额 墊垫 強强 鄰邻 轉转 門门 濟济 鐵铁',
  '臺台 與与 則则 電电 處处 國国 禮礼 選选 計计 筆笔 總总 斂敛 註注 韓韩 態态 歷历 盤盘 資资 訟讼 賣卖 繫系 簽签',
  '誌志 氣气 賞赏 對对 將将 專专 買买 財财 敗败 寧宁 異异 圖图 釋释 驗验 覺觉 競竞 試试 題题 約约 圓圆 橘桔 扣叩',
  '頁页 遲迟 靈灵 達达 賀贺 莊庄 開开 運运 漢汉 觸触 賜赐 進进 萬万 結结 錯错 綜综 錢钱 獎奖 錄录 遺遗 獲获 傳传',
  '雲云 繼继 濕湿 飲饮 機机 畫画 聯联 遊游 來来 鳥鸟 質质 輸输 許许 婦妇 親亲 貨货 髒脏 靜静 餘余 續续 區区 賓宾',
  '稱称 補补 還还 適适 讓让 號号',
].join(' ').split(' ').map(p=>[...p]));
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/\s+/gu,'')
  .replace(/[\u3400-\u9fff]/gu,c=>variants.get(c)||c);
const searchable=records.map(r=>[r, [r.title,r.summary,r.limit,r.given?.base,r.given?.changed,
  r.basis,r.use,r.layer,statusText[r.status],r.use==='书例'?'卦例':'',...(r.aliases||[]),...r.at.flatMap(l=>[l.book,books.get(l.book).title])].map(norm)]);
function search(term) {
  const q=norm(term);
  if (!q || q.length>80) throw new Error('请输入 1 到 80 字的书例编号、资料代号或关键词。');
  const exact=entry(q.toUpperCase());
  if (exact) return [explain(exact)];
  if (/^(?:lf|hx)-[cx]?\d+$/u.test(q)) return [];
  const key=q.toUpperCase();
  if (books.has(key)) return records.filter(r=>r.at.some(l=>l.book===key)).map(explain);
  const volume=/^(?:lf:)?卷([一二三四五])$/.exec(q);
  if (volume) return records.filter(r=>inVolume(r,volume[1])).map(explain);
  const page=/^([a-z0-9]{2})(?:[.:]|第)(?:(卷[一二三四五六]):)?(\d+)页?$/.exec(q);
  if (page) return records.filter(r=>r.at.some(l=>l.book===page[1].toUpperCase() &&
    l.volume===page[2] && contains(l.span,Number(page[3])))).map(r=>({
      ...explain(r),...(page[1]==='lf'?{section:sectionAt(Number(page[3]))}:{})
    }));
  return searchable.filter(([,hay])=>hay.some(word=>word.includes(q)))
    .sort(([,a],[,b])=>Number(b[0].includes(q))-Number(a[0].includes(q))).map(([r])=>explain(r));
}
// Preserve the existing rule registry and its image-checked whitelist. Study notes use a separate flag.
function lookup(term) {
  return search(term).map(r=>({...r,eligible:false,conditions:[r.limit],
    source_id:[...new Set(r.at.map(l=>l.book))].join('/'),source_layer:r.layer}));
}
// Keep one stable order for the reader. Multiple source locations do not duplicate a lesson.
function recordIds() {
  return records.map(row=>row.id);
}
function stats() {
  const locations=new Map(sourceList.map(b=>[b.id,new Set()]));
  for (const row of records) for (const {book,volume='',span} of row.at) {
    for (const [lo,hi] of ranges(span)) {
      for (let n=lo;n<=hi;n++) locations.get(book).add(volume+'/'+n);
    }
  }
  // Keep records as the original corpus size for earlier integrations.
  return {version,zhiji:require('./zhiji.cjs').stats(),readers:require('./readers.cjs').stats(),atlas:require('./atlas.cjs').stats(),casebook:require('./casebook.cjs').stats(),edition:manifest.edition,records:sourceList.reduce((n,b)=>n+b.records,0),
    collection:{includesSourceTexts:false,entries:records.length,access:'on-demand'},
    locations:[...locations.values()].reduce((n,items)=>n+items.size,0),
    checked:Array.isArray(lifeng.checked)?lifeng.checked:[],
    books:sourceList.map(b=>({...b,locations:locations.get(b.id).size,
      links:records.filter(r=>r.at.some(at=>at.book===b.id)).length})),
    cards:cards.length,bySource:{lifeng:cards.filter(sourceIsLF).length,parallel:cards.filter(r=>!sourceIsLF(r)).length},
    guides:cards.filter(canGuide).length,images:images.length,cases:cases.length,
    caseStatus:Object.fromEntries([...statuses].map(s=>[s,cases.filter(r=>r.status===s).length])),
    sections:Array.isArray(lifeng.sections)?lifeng.sections.length:0};
}
// Never feed a historical count to the fresh casting APIs. Only verify supplied facts.
function verifyCase(r) {
  if (r?.use!=='书例'||!statuses.has(r.status)) throw new Error('请指定书例编号，如 LF-C03。');
  const {base,moving,changed}=r.given;
  const a=resolveHex(base), b=changed?resolveHex(changed):null;
  const differences=b?a.lines.flatMap((v,i)=>v===b.lines[i]?[]:[i+1]):null;
  let status;
  if (moving && b && (differences.length!==1 || moving!==differences[0])) status='conflict';
  else if (b && differences.length>1) status='multiple';
  else if (moving || differences?.length===1) status='single';
  else status=r.basis==='静卦'?'static':'incomplete';
  if (status!==r.status) throw new Error('书例标记与本变不一致，暂停复原。');
  const result={status,label:statusText[status],differences,chart:null,visual:null};
  if (status!=='single') return result;
  const chart=existing(r.given);
  if (r.check?.moving!==chart.movingLine || r.check.changed!==chart.changed.name)
    throw new Error('书例单爻复核不一致，暂停复原。');
  if (r.sums) {
    const [u,d,m]=r.sums;
    if (r.sums.length!==3 || !r.sums.every(n=>Number.isSafeInteger(n)&&n>0) ||
        E.remainder(u,8)!==a.upper || E.remainder(d,8)!==a.lower || E.remainder(m,6)!==chart.movingLine) {
      throw new Error('书例原数与盘面不一致，暂停复原。');
    }
  }
  return {...result,chart,visual:visual(chart)};
}
function getCase(term) {
  const hits=search(term).filter(c=>c.use==='书例');
  // An example mentioned as a counterexample must not mask an unambiguous title.
  const named=hits.filter(r=>norm(r.title).includes(norm(term)));
  const found=named.length?named:hits;
  if (!found.length) throw new Error('未找到这条书例，请用 lookup 查询书例编号。');
  if (found.length>1) throw new Error('匹配多个书例，请指定编号。'+found.slice(0,8).map(c=>c.id+' '+c.title).join('、'));
  const item=found[0];
  return {item,...verifyCase(item)};
}
function caseText({item:r,chart,visual:v,label,differences}) {
  const facts=[r.given.base,r.given.moving?'第'+r.given.moving+'爻动':'',r.given.changed?'变'+r.given.changed:''].filter(Boolean);
  const lines=[r.id+' · '+r.title+' · '+r.layer+' · '+label,r.basis+'　'+facts.join('　')];
  if (r.sums) lines.push('原例上数、下数、取爻总数　'+r.sums.join('、')+'（不再加时）');
  if (chart) {
    lines.push(v.caption,v.text,'体 '+chart.ti.name+chart.ti.element+' · 用 '+chart.yong.name+chart.yong.element+' · '+chart.relation,
      '按梅间单动法核盘，错综为程序补列。'+(chart.mutualSource==='changed'?'纯乾坤从变取互。':''));
    if (chart.verification.inferredMoving) lines.push('动爻由本变唯一差异反推。');
    if (!r.given.changed) lines.push('变卦由本卦与动爻推得。');
  } else lines.push((differences?.length?'本变相差第 '+differences.join('、')+' 爻。':'')+'无可确认的单动盘，保留原记。');
  return [...lines,r.summary,r.limit,r.citation,'相关条目　'+r.related.join(' ')].join('\n');
}

module.exports={entry,sourceList,stats,recordIds,lookup,canGuide,verifyCase,getCase,caseText,
  idName,exampleName,compareName,imgName,version,cite,validLocation,norm,contains};
