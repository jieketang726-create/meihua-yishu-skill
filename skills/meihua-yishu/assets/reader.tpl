<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>梅间 4.1「知几」 · 五卦对读</title>
<style>
:root{--ink:#173d37;--jade:#24594c;--paper:#f8f5ec;--ivory:#fffdf7;--line:#d8d8c8;--rust:#a63c2b;--sage:#526a60;--serif:"Songti SC","Noto Serif SC","STSong",SimSun,serif}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.75 "PingFang SC","Microsoft YaHei",system-ui,sans-serif}
h1,h2,h3,p,blockquote{margin:0}h1,h2,h3,blockquote,.logo{font-family:var(--serif)}h1{font-size:clamp(30px,4vw,45px);letter-spacing:.06em;line-height:1.35}
main,header,footer{width:min(1100px,92%);margin:auto}
header,nav,.bar,.row,.controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header{justify-content:space-between;padding:22px 0 14px;border-bottom:1px solid var(--line)}
.logo{display:flex;align-items:center;gap:12px;font-size:26px;letter-spacing:.15em;font-weight:bold}
.logo i{color:#fff8ec;font:18px/1 var(--serif);display:grid;place-items:center;background:var(--rust);width:37px;height:37px;border-radius:9px 7px 10px 6px;outline:1px solid #fff8ec;outline-offset:-4px}
button,select,input{background:transparent;border:1px solid var(--line);color:var(--ink);border-radius:7px;cursor:pointer;font:inherit;font-size:15px;padding:8px 16px;min-height:43px}
input{cursor:text;min-width:0}button,select{transition:background-color .2s ease,color .2s ease}
button:hover,select:hover{background:#e6ecdf}button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #b86635;outline-offset:3px}
nav button{border:0;font-weight:600}button[aria-pressed=true],button.primary{background:var(--ink);color:white}
.intro{position:relative;isolation:isolate;padding:29px 0 24px;overflow:hidden}.intro svg{pointer-events:none;position:absolute;right:0;top:0;height:100%;max-width:34%;z-index:-1}
.kicker,.meta,small,footer{font-size:13px;color:var(--sage)}.kicker{color:var(--rust);font-weight:600;letter-spacing:.17em;margin-bottom:7px}
.bar{justify-content:space-between;gap:16px;margin-bottom:20px}
.controls{gap:5px}select,input{background:var(--ivory)}.controls button{padding:7px 14px}
.board{background:var(--ink);border-radius:14px;color:var(--paper);padding:20px clamp(12px,3vw,36px)}
.figures{display:grid;grid-template-columns:repeat(5,1fr);align-items:stretch}
.figures button{border:1px solid transparent;color:inherit;position:relative;padding:8px 0;text-align:center;border-radius:9px}
.figures button:hover,.figures button[aria-pressed=true]{background:#285349;border-color:#a6bda073}
.figures button b{font:600 clamp(16px,1.8vw,22px)/1.6 var(--serif)}
.figures small{display:block;color:#d2dccc;letter-spacing:.1em}
.lines{width:clamp(40px,7vw,74px);margin:13px auto 10px;display:grid;gap:clamp(3px,.45vw,6px)}
.lines span{display:block;background:currentColor;height:clamp(4px,.55vw,6px);border-radius:1px}
.lines .yin{background:linear-gradient(to right,currentColor 43%,transparent 43%,transparent 57%,currentColor 57%)}
.lines .move{color:#ffac87;position:relative}.lines .move:after{content:"";width:5px;height:5px;border-radius:50%;position:absolute;right:-10px;top:50%;transform:translateY(-50%);background:currentColor}
.barFoot{border-top:1px solid #ffffff33;margin-top:15px;padding-top:13px;display:flex;justify-content:space-between;gap:4px 15px;flex-wrap:wrap;color:#d8e4d5;font-size:14px}
.reading,.example{display:grid;grid-template-columns:1.25fr 1fr;gap:clamp(18px,4vw,56px);margin:26px 0}
.reading article{padding-top:4px}h2{font-size:28px;line-height:1.45;margin:2px 0 12px}h3{font-size:21px}
blockquote{font-weight:600;font-size:19px;line-height:1.8;padding:0 0 0 16px;margin:15px 0;border-left:3px solid #bd6a54}
aside,.caseCard{border:1px solid var(--line);background:var(--ivory);border-radius:12px;padding:clamp(18px,2.5vw,28px);align-self:start}
p+p,.meta{margin-top:11px}strong{color:var(--rust);font-weight:600}aside hr{border:0;border-bottom:1px solid var(--line);margin:20px 0}
summary{cursor:pointer;font-weight:600;color:var(--jade);padding:12px 0}details{border-top:1px solid var(--line);margin-top:20px}
.reading .row,.caseCard .row{margin-top:16px}.caseCard strong{display:block;margin-bottom:4px}
.example{grid-template-columns:minmax(245px,.58fr) 1.42fr;gap:28px;margin-top:0}
#practice{margin:18px 0 0;border:1px solid var(--line);background:var(--ivory);border-radius:10px;padding:0 clamp(14px,2.4vw,26px)}
#practice summary{padding:13px 0}#practice summary span{font-size:13px;font-weight:400;float:right;color:var(--sage)}
#challenge{margin:15px 0 20px}#challenge h3{margin:10px 0 6px}#challenge p+p{margin-top:8px}
#challenge .row{margin:12px 0}#challenge .meta{margin-top:12px}
#drill{color:var(--rust);font-weight:600}
.list{display:grid;max-height:570px;overflow:auto;align-content:start;gap:3px}
.list button{border:0;text-align:left;padding:13px 14px;line-height:1.55}
.list small{display:block}.list button[aria-pressed=true] small{color:#dde7e0}
#search,#noteQuery{flex:1;min-width:min(100%,220px)}
#stepHint{margin:14px 0 20px;font-size:18px;font-family:var(--serif);font-weight:600}
#noteCount{margin:0 0 6px}
#noteDetail{padding:clamp(20px,3vw,38px)}#noteDetail p+p{margin-top:16px}
#qualities{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px}
#qualities p{margin:0}.list{position:relative}
#zhiji select{max-width:100%}
#listInfo{margin-bottom:6px}#lesson{padding:clamp(20px,3vw,38px)}
#caseNote{margin-top:16px;width:100%;border:1px solid var(--line);border-radius:6px;background:#fbfaf5;color:var(--ink);font:inherit;padding:12px;resize:vertical}
footer{border-top:1px solid var(--line);padding:20px 0 40px;margin-top:30px}footer details{margin:0;border:0}a{color:inherit;text-underline-offset:.25em}
[hidden]{display:none!important}
@media(max-width:740px){
 .reading,.example{grid-template-columns:1fr}.reading{gap:20px}.example{gap:14px}
 .controls{width:100%;display:grid;grid-template-columns:repeat(6,1fr)}.controls button{padding:6px 0}
 .list{max-height:165px;background:#ebece0;border-radius:8px}
 .figures button b{font-size:clamp(12px,3.45vw,19px)}.figures small{font-size:12px}
 header{padding:15px 0}.bar{gap:10px}.barFoot{font-size:13px}.board{padding:12px 5px}.barFoot{margin:10px}
 .intro{padding:20px 0}.intro svg{max-width:31%;opacity:.78}
 .logo{font-size:22px;gap:8px}.logo i{width:32px;height:32px}nav{gap:5px}nav button{padding:6px 10px}
 .row{gap:6px}.lines{width:clamp(33px,10vw,58px)}.lines .move:after{right:-6px;width:4px;height:4px}
 h2{font-size:25px}.example select{max-width:100%}
}
@media(max-width:450px){
 nav{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:0}nav button{padding-inline:0}
 #steps{display:grid;grid-template-columns:repeat(5,1fr)}#steps button{padding-inline:0}
 .intro h1{font-size:clamp(23px,7vw,30px)}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<header>
<div class="logo"><i aria-hidden="true">梅</i>梅间</div>
<nav aria-label="阅读方式"><button id="goChart" aria-pressed="true">五卦对读</button><button id="goNotes" aria-pressed="false">知几选读</button><button id="goCase" aria-pressed="false">卦例练习</button></nav>
</header>
<main>
<div class="intro">
<svg viewBox="0 0 340 140" fill="none" aria-hidden="true">
<defs><g id="flower"><path d="M0 0C-23-15 -5-28 0-12C9-32 25-16 12-6C31-4 23 14 7 9C12 28 -10 27 -8 10C-28 18 -31-7 -11-5Z" fill="#ae4837"/><circle r="4.6" fill="#f7d395"/><path d="M0 1l4-10M-1 0l-6-7m8 8l9-1M0 0l-3 9M0 0l-11 2" stroke="#fff1bc" stroke-width="1.3"/></g></defs>
<circle cx="222" cy="75" r="61" fill="#ede4c9" opacity=".68"/>
<path d="M344 5Q300 12 279 36L252 52 203 64 160 92 96 99 52 127M279 37L249 30 228 10M157 93L131 73 78 74 38 44M105 97L64 85M188 74L165 59 138 24" stroke="#29473f" stroke-width="3.5" stroke-linecap="round"/>
<path d="M304 17L286 65 260 92 253 127M140 71L107 51 66 50M52 126L24 124M201 63L242 73" stroke="#29473f" stroke-width="1.7"/>
<use href="#flower" transform="translate(167 69) scale(.72)"/><use href="#flower" transform="translate(248 38) rotate(20) scale(.59)"/><use href="#flower" transform="translate(86 95) scale(.5)"/><use href="#flower" transform="translate(278 77) scale(.44)"/>
<g fill="#a14333"><circle cx="138" cy="25" r="5"/><circle cx="63" cy="50" r="4"/><circle cx="24" cy="124" r="4"/><circle cx="255" cy="121" r="5"/><circle cx="241" cy="73" r="4"/></g>
</svg>
<div class="kicker" id="eyebrow">六十四卦 · 三百八十四爻</div>
<h1 id="headline">一卦，五种看法</h1>
</div>
<section id="chart">
<div class="bar">
<div class="row"><button id="prev" aria-label="前一卦">‹</button><select id="selectHex" aria-label="选择本卦"></select><button id="next" aria-label="后一卦">›</button></div>
<div id="choose" class="controls" role="group" aria-label="自下向上选择本卦动爻"></div>
</div>
<div class="board">
<div id="five" class="figures" aria-label="选择要细读的卦"></div>
<div id="caption" class="barFoot"></div>
</div>
<details id="practice">
<summary>问心练习 · 同盘换条件 <span>五组对照</span></summary>
<div class="row"><label for="trial">试着改变</label><select id="trial"></select></div>
<div id="challenge">
<p id="drill" class="meta"></p>
<div id="alternatives" class="row" role="group" aria-label="切换对照条件"></div>
<div aria-live="polite"><h3 id="trialQ"></h3><p id="trialNote"></p><p id="trialAsk" class="meta"></p></div>
</div>
</details>
<div id="text" class="reading" aria-live="polite"></div>
</section>
<section id="zhiji" hidden>
<div class="bar">
<input type="search" id="noteQuery" aria-label="检索知几选读" placeholder="搜篇名、词句或编号，如 旬、五贼、ZY-16">
<select id="source" aria-label="知几选读来源"><option value="">两书合读</option><option value="ZY">周易</option><option value="YF">阴符经集释</option></select>
<button id="allNotes">全部选读</button>
</div>
<div id="steps" class="row" role="group" aria-label="循题对读"></div>
<p id="stepHint"></p>
<div class="example">
<div><div id="noteCount" class="meta" aria-live="polite"></div><div id="notes" class="list"></div></div>
<article id="noteDetail" aria-live="polite" class="caseCard"></article>
</div>
<details><summary>八卦之德 · 从物象读作用</summary><div id="qualities"></div><p class="meta">据《周易·说卦》转写稿第 14974、15048–15066 行。各项问题为梅间引申，不能据卦德另判吉凶。</p></details>
</section>
<section id="cases" hidden>
<div class="bar">
<input type="search" id="search" aria-label="检索卦例" placeholder="搜例号、卦名或主题，如 15、迟到、升学">
<select id="method" aria-label="按读法筛选"><option value="">全部读法</option></select>
<button id="random">换一例</button>
</div>
<div class="example">
<div><div id="listInfo" class="meta" aria-live="polite"></div><div id="matches" class="list"></div></div>
<div id="lesson" class="caseCard"></div>
</div>
</section>
<noscript>请在浏览器中启用本地脚本，或直接在技能目录阅读 readers.tsv、examples.tsv 和 zhiji.json。</noscript>
</main>
<footer>
<div>梅间 <span id="version"></span>　·　离线学习读本　·　卦例为书中记载，未独立验证。</div>
<details><summary>底本、页码与使用范围</summary>
<p>《六十四卦经解》与《六爻梅花易卦例精解》的知识由梅间整理，所标页码为对应 PDF 扫描序号。例 69 残，70、71 缺页，六爻及其他取法只供比较。卦例的结果不能直接当成新卦结论。</p>
<p>知几选读依据《周易》（中华书局，2011 年）与《阴符经集释》（中国书店，2013 年）。行号从转写稿第 1 行起算，包含空行，并非书页。短引去注号，转写存疑处请核对原书。卦爻辨读、应用及边界由梅间撰写，未附整本现代译注。</p>
<p>《周易》卦辞、大象、爻辞、小象取自 <a href="https://github.com/kanripo/KR1a0001/tree/8284adbf9e3435d713180e24f05bf75f8b7d1d96" rel="noreferrer">Kanseki Repository / TLS Project（KR1a0001）</a>。梅间去排版标记，按卦爻整理。该独立经传数据按 <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noreferrer">CC BY-SA 4.0</a> 共享。外部链接仅在主动点击后打开。</p>
</details>
</footer>
<script id="model" type="application/json"><!--MODEL--></script>
<script>
'use strict';
const $=id=>document.getElementById(id);
const model=JSON.parse($('model').textContent), hex=model.hexagrams, cases=model.examples;
const roles=['本卦','互卦','变卦','错卦','综卦'];
const lenses=['处境与起点','内在的关联','改变的条件','反面的条件','换个位置看'];
const checks=['此刻问的是谁的哪一步？先分开已知情况与卦中联想。','分别看上下互的作用。两互不天然对应两个日期。','变后的条件能否在所问时限内出现？只用原来的动爻。','六爻阴阳反转。若关键条件恰好相反，判断会改变吗？','把原卦倒过来看。换到另一方的位置，看到的进度有什么不同？'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pressed=(key,value)=>$(key).setAttribute('aria-pressed',String(value));
let current=55, moving=1, role=0, chosen=15, group=[], drafts=new Map();
$('version').textContent=model.version+'「知几」';
$('trial').innerHTML=model.practice.map((v,i)=>'<option value="'+i+'">'+esc(v.title)+'</option>').join('');
function practice(index=0){
  const h=hex[current-1], l=h.lines[moving-1], p=h.panels[moving-1];
  const ex=model.practice[+$('trial').value], chosen=ex.options[index];
  $('drill').textContent=h.name+' '+l.name+'动 · '+p.relation+' · 变'+hex[p.ids[2]-1].name;
  $('alternatives').innerHTML=ex.options.map((v,i)=>'<button data-index="'+i+'" aria-pressed="'+(i===index)+'">'+esc(v.label)+'</button>').join('');
  $('trialQ').textContent=chosen.question;
  $('trialNote').textContent=chosen.note;
  $('trialAsk').textContent='试一试　'+ex.tryIt;
}
$('trial').onchange=()=>practice();
$('alternatives').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const index=+b.dataset.index;practice(index);
  $('alternatives').children[index].focus({preventScroll:true});
};
$('selectHex').innerHTML=hex.map(h=>'<option value="'+h.number+'">'+String(h.number).padStart(2,'0')+'　'+h.name+'</option>').join('');
$('method').innerHTML+=[...new Set(cases.map(c=>c.method))].map(m=>'<option>'+m+'</option>').join('');
const library=model.zhiji;
const screens=[
  ['chart','goChart','六十四卦 · 三百八十四爻','一卦，五种看法'],
  ['zhiji','goNotes','周易 · 阴符经集释','变化从何处起'],
  ['cases','goCase','一百四十二例 · 书中自述','先试断，再对读']
];
function mode(id){
  for (const [key,button,label,title] of screens){
    const active=id===key;
    $(key).hidden=!active;
    pressed(button,active);
    if(active){$('eyebrow').textContent=label;$('headline').textContent=title;}
  }
  if (id==='zhiji') readNote();
  window.scrollTo(0,0);
}
let step=2, selectedNote='ZY-16', results=[];
$('steps').innerHTML=library.steps.map(([title],i)=>'<button data-step="'+i+'">'+esc(title)+'</button>').join('');
$('qualities').innerHTML=library.trigrams.map(t=>'<p><strong>'+t.name+' · '+esc(t.quality)+'</strong>　'+esc(t.act)+'。'+esc(t.check)+'</p>').join('');
const searchKey=s=>s.normalize('NFKC').toUpperCase().replace(/[\s，,。、“”《》·]/gu,'').replace(/./gu,c=>library.variants[c]||c);
function filterNotes(){
  const q=searchKey($('noteQuery').value),s=$('source').value;
  const choice=library.steps[step];
  $('stepHint').textContent=choice?choice[1]:'先读出处与语境，再问这条读法适用到哪一步。';
  for(const b of $('steps').children)b.setAttribute('aria-pressed',String(+b.dataset.step===step));
  pressed('allNotes',!choice&&!q&&!s);
  results=library.notes.filter(n=>(!choice||choice.slice(2).includes(n.id))&&(!s||n.id.startsWith(s))&&
    (!q||[n.id,n.title,n.phrase,n.kind,n.context,n.apply,n.limit,n.citation,...n.tags].some(x=>searchKey(x).includes(q))));
  if(!results.some(n=>n.id===selectedNote))selectedNote=results[0]?.id;
  $('noteCount').textContent='当前 '+results.length+' 条 · 共 '+library.notes.length+' 条';
  $('notes').innerHTML=results.map(n=>'<button data-note="'+n.id+'"><small>'+n.id+'　'+(n.id.startsWith('ZY')?'周易':'阴符经集释')+'</small>'+esc(n.title)+'</button>').join('');
  readNote();
}
function readNote(){
  const n=results.find(n=>n.id===selectedNote);
  const el=$('noteDetail');
  if(!n){
    el.innerHTML='<h2>没有匹配的条目</h2><p>清空筛选，或试试“知几”“无咎”“外应”。</p><div class="row"><button id="clearNotes">查看全部</button></div>';
    $('clearNotes').onclick=()=>showNotes();
    return;
  }
  for(const b of $('notes').children)b.setAttribute('aria-pressed',String(b.dataset.note===selectedNote));
  const active=$('notes').querySelector('[aria-pressed=true]');
  if(active)$('notes').scrollTop=Math.max(0,active.offsetTop-$('notes').firstElementChild.offsetTop-45);
  el.innerHTML='<div class="kicker">'+n.id+'　·　'+esc(n.kind)+'</div><h2>'+esc(n.title)+'</h2>'+
    '<blockquote>'+esc(n.phrase)+'</blockquote><p class="meta">'+esc(n.citation)+'</p>'+
    '<p>'+esc(n.context)+'</p><p><strong>放回眼前的事</strong>'+esc(n.apply)+'</p>'+
    '<p><strong>用到哪里为止</strong>'+esc(n.limit)+'</p>';
  const related=hex.flatMap(h=>h.zhiji.notes.some(v=>v.id===n.id)?[h]:[]);
  if (related.length){
    const row=document.createElement('div');row.className='row';
    for(const h of related){
      for(const l of h.zhiji.lines.filter(x=>x.noteId===n.id)){
        const btn=document.createElement('button');
        btn.textContent='对读 '+h.name+' · '+l.name+'　看盘 ↗';
        btn.onclick=()=>{loadChart(h.number,l.position);mode('chart');$('goChart').focus({preventScroll:true});};
        row.append(btn);
      }
    }
    el.append(row);
  }
}
function showNotes(index=-1,id){
  step=index;selectedNote=id;$('noteQuery').value='';$('source').value='';
  filterNotes();mode('zhiji');
}
$('steps').onclick=e=>{
  const b=e.target.closest('button');
  if(b)showNotes(+b.dataset.step);
};
$('notes').onclick=e=>{
  const b=e.target.closest('button');
  if(b){selectedNote=b.dataset.note;readNote();}
};
$('allNotes').onclick=()=>showNotes();
$('noteQuery').oninput=$('source').onchange=()=>{step=-1;selectedNote=null;filterNotes();};
function panel(x){
  const z=x.zhiji, line=z.lines[moving-1];
  if(role!==0)return '<hr><strong>对读 · '+roles[role]+'</strong><p>'+esc(z.focus)+'</p>';
  const id=line.noteId||'ZY-16';
  const target=library.notes.find(n=>n.id===id);
  return '<hr><strong>知几 · '+line.name+'辨读</strong><p>'+esc(z.focus)+'</p><p>'+esc(line.check)+'</p>'+
    '<p class="meta">'+esc(line.citation)+(line.anchor?'<br>'+esc(line.anchor):'')+' · 梅间引申</p>'+
    '<div class="row"><button id="readMore" data-note="'+id+'">读「'+esc(target.title)+'」 ↗</button></div>';
}
function loadChart(n,l=1){
  current=n;moving=l;role=0;
  const h=hex[current-1], line=h.lines[moving-1], p=h.panels[moving-1];
  $('selectHex').value=current;
  $('choose').innerHTML=h.lines.map((v,i)=>'<button data-pos="'+(i+1)+'" aria-pressed="'+(moving===i+1)+'">'+v.name+'</button>').join('');
  $('five').innerHTML=p.ids.map((id,i)=>{
    const x=hex[id-1];
    const drawing=x.draw.slice().reverse().map((bit,t)=>'<span class="'+(bit?'yang':'yin')+(i===0&&t===6-moving?' move':'')+'"></span>').join('');
    return '<button data-role="'+i+'" aria-pressed="'+(role===i)+'"><small>'+roles[i]+'</small><span class="lines" aria-hidden="true">'+drawing+'</span><b>'+x.name+'</b></button>';
  }).join('');
  $('caption').innerHTML='<span>'+line.name+'动 · '+p.side+'卦变　体 '+p.body+'　用 '+p.use+'　'+p.relation+'</span><span>点卦看释义 · 朱色标本卦动爻</span>';
  practice(+($('alternatives').querySelector('[aria-pressed=true]')?.dataset.index||0));
  explain();
}
function explain(){
  const h=hex[current-1], p=h.panels[moving-1], x=hex[p.ids[role]-1], l=h.lines[moving-1];
  const same=p.ids.indexOf(x.number);
  const available=cases.filter(c=>c.chart?.base===h.name&&c.chart.movingLine===moving);
  const more=cases.filter(c=>c.chart?.base===x.name || c.chart?.changed===x.name);
  const ref=role===0?'<strong>本卦 · '+l.name+'</strong><blockquote>'+esc(l.classic.text)+'</blockquote><p>'+l.cue+'。</p><p class="meta">小象　'+esc(l.classic.image)+'<br>《六十四卦经解》PDF '+l.page+'</p>':
    '<strong>'+roles[role]+' · '+lenses[role]+'</strong><p>'+checks[role]+'</p><p class="meta">'+(same!==role?'与'+roles[same]+'同象，换角度观察，不重复计证。':role===1&&p.mutualSource==='changed'?'纯乾坤从变卦取互。':'仍以'+h.name+l.name+'为唯一动爻。')+'</p>';
  $('text').innerHTML='<article><div class="kicker">'+roles[role]+'　·　'+lenses[role]+'</div><h2>'+x.name+'　<small>'+x.structure+'</small></h2><p>'+x.meaning+'</p><blockquote>'+esc(x.classic.statement)+'</blockquote><p>大象　'+esc(x.classic.image)+'</p><p class="meta">《六十四卦经解》卦辞位于 PDF '+x.page+'，大象见 '+x.imagePage+' 附近。</p><details><summary>再从日常事物取一个象</summary><p>'+x.analogy+'</p><p class="meta">据《六爻梅花易卦例精解》PDF '+x.analogyPage+' 延伸练习，勿当成事实。</p></details></article><aside>'+ref+panel(x)+'<hr><strong>回到所问</strong><p>'+x.distinguish+'</p><div class="row">'+(role===0&&available.length?'<button class="primary" id="pair">查同盘例 · '+available.length+'</button>':'')+(more.length?'<button id="related">关联卦例 · '+more.length+'</button>':'')+'</div></aside>';
  if ($('readMore')) $('readMore').onclick=e=>{showNotes(-1,e.currentTarget.dataset.note);$('goNotes').focus({preventScroll:true});};
  if ($('pair')) $('pair').onclick=()=>showExamples(h.name+'之'+hex[p.ids[2]-1].name);
  if ($('related')) $('related').onclick=()=>showExamples(x.name);
}
$('prev').onclick=()=>loadChart((current+62)%64+1,moving);
$('next').onclick=()=>loadChart(current%64+1,moving);
$('selectHex').onchange=e=>loadChart(+e.target.value,moving);
$('choose').onclick=e=>{const b=e.target.closest('button');if(b){const pos=+b.dataset.pos;loadChart(current,pos);$('choose').children[pos-1].focus({preventScroll:true});}};
$('five').onclick=e=>{const b=e.target.closest('button');if(b){role=+b.dataset.role;for(const el of $('five').children)el.setAttribute('aria-pressed',String(el===b));explain();}};
function showExamples(q){
  $('method').value='';$('search').value=q;
  filterExamples();mode('cases');
}
function filterExamples(){
  const q=$('search').value.trim().normalize('NFKC'),m=$('method').value;
  const number=q.match(/^(?:例|GL-)?(\d+)$/i);
  group=cases.filter(e=>{
    if(m && e.method!==m)return false;
    if(number)return e.number===+number[1];
    const pair=e.chart?e.chart.base+'之'+e.chart.changed:'';
    return !q||[e.title,e.method,e.approach,e.lesson,pair].some(s=>s.includes(q));
  });
  if (!group.some(e=>e.number===chosen)) chosen=group[0]?.number||0;
  $('listInfo').textContent='当前 '+group.length+' 项 · 含残缺说明';
  $('matches').innerHTML=group.map(e=>'<button data-id="'+e.number+'" aria-pressed="'+(chosen===e.number)+'"><small>例 '+e.number+'　'+e.method+'</small>'+esc(e.title)+'</button>').join('');
  $('random').disabled=!group.some(e=>e.status==='study'&&e.number!==chosen);
  lesson();
}
function lesson(){
  const e=cases[chosen-1];
  if (!e){ $('lesson').innerHTML='<h3>没有符合条件的例子</h3><p>试试清空读法，或换成例号。</p><button id="reset">查看全部</button>';$('reset').onclick=()=>showExamples('');return;}
  for(const btn of $('matches').children)btn.setAttribute('aria-pressed',String(+btn.dataset.id===chosen));
  const active=$('matches').querySelector('[aria-pressed=true]');
  if(active) $('matches').scrollTop=Math.max(0,active.offsetTop-$('matches').firstElementChild.offsetTop-56);
  const top='<div class="kicker">例 '+e.number+'　·　'+e.method+'</div><h2>'+esc(e.title)+'</h2><p class="meta">'+esc(e.citation)+'</p>';
  if(e.status!=='study'){ $('lesson').innerHTML=top+'<p>'+esc(e.approach)+'</p><p>'+esc(e.lesson)+'</p>';return; }
  $('lesson').innerHTML=top+(e.chart?'<div class="row"><button id="showCaseChart">'+e.chart.base+' · '+e.chart.movingName+'动　→　'+e.chart.changed+'　看盘 ↗</button></div>':'<p>本例只读叙事与方法，不推补单动盘。</p>')+
    '<p class="meta">先写下能从题目或卦形知道什么，哪些条件还得问。草稿只在此页保留，刷新后清空。</p>'+
    '<textarea id="caseNote" aria-label="我的试断" rows="3" placeholder="我会怎样问，怎样验证？"></textarea>'+
    '<details><summary>查看书中读法</summary><p>'+esc(e.approach)+'</p></details>'+
    '<details><summary>揭晓反馈与复盘</summary><strong>书中记载</strong><p>'+esc(e.feedback)+'</p><p><strong>换题怎样用</strong>'+esc(e.lesson)+'</p></details>'+
    (e.sameChart.length?'<div class="row">同盘对读 '+e.sameChart.map(id=>'<button data-other="'+id+'">例 '+Number(id.slice(3))+' ↗</button>').join('')+'</div>':'');
  $('caseNote').value=drafts.get(chosen)||'';
  $('caseNote').oninput=ev=>drafts.set(chosen,ev.target.value);
  if($('showCaseChart'))$('showCaseChart').onclick=()=>{loadChart(hex.find(x=>x.name===e.chart.base).number,e.chart.movingLine);mode('chart');};
  for(const b of $('lesson').querySelectorAll('[data-other]'))b.onclick=()=>{chosen=+b.dataset.other.slice(3);showExamples(e.chart.base+'之'+e.chart.changed);};
}
$('matches').onclick=ev=>{const b=ev.target.closest('button');if(b){chosen=+b.dataset.id;lesson();}};
$('random').onclick=()=>{
  const options=group.filter(e=>e.status==='study'&&e.number!==chosen);
  if(options.length){chosen=options[Math.floor(Math.random()*options.length)].number;lesson();}
};
$('goChart').onclick=()=>mode('chart');
$('goNotes').onclick=()=>mode('zhiji');
$('goCase').onclick=()=>mode('cases');
$('search').oninput=$('method').onchange=filterExamples;
filterNotes();filterExamples();loadChart(current,moving);
</script>
</body>
</html>
