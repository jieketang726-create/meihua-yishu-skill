'use strict';
// Every rendering reads the locked chart (including an explicitly supplied mutual).
const {lineName,trigrams}=require('./engine.cjs');
const phases={base:'本卦',mutual:'互卦',changed:'变卦',opposite:'错卦',reversed:'综卦'};
const roles=Object.keys(phases);
const sign=n=>trigrams[n-1].name+trigrams[n-1].element;
const bar=yang=>yang?'━━━━━':'━━ ━━';

function visual(chart) {
  const rows=[6,5,4,3,2,1].map(position=>({
    position,baseName:lineName(position-1,chart.base.lines[position-1]),
    moving:position===chart.movingLine,bits:roles.map(key=>chart[key].lines[position-1]).join('')
  }));
  const moving=rows.find(row=>row.moving);
  const change=moving.bits[0]==='1'?'阳变阴':'阴变阳';
  const text=['    本     互     变     错     综',...rows.map(row=>
    row.position+(row.moving?'> ':'  ')+[...row.bits].map(bit=>bar(bit==='1')).join('  '))].join('\n');
  const names=roles.map(key=>phases[key][0]+'·'+chart[key].name);
  const caption=names.slice(0,3).join('  ')+'\n'+[...names.slice(3),moving.baseName+'动，'+change].join('  ');
  return {caption,text,columns:[...roles],rows,change,
    legend:'上为第六爻，下为初爻，> 只标本卦动爻。每行依本互变错综读，1 阳连、0 阴断。'};
}

// Keep the Markdown table for older clients. Labels on the left apply to the base only.
function diagram(c,view=visual(c)) {
  const row=(label,callback)=>'| '+[label,...roles.map(callback)].join(' | ')+' |';
  return [
    row('本卦爻位',r=>phases[r]),
    '|:---:|:---:|:---:|:---:|:---:|:---:|',
    row('卦名',r=>c[r].name),
    row('上卦',r=>sign(c[r].upper)),
    ...view.rows.map(({position,baseName,moving})=>row(baseName,r=>{
      const line = bar(c[r].lines[position-1]).replace(' ','　');
      return r==='base' && moving ? line+' ◀' : line;
    })),
    row('下卦',r=>sign(c[r].lower)),
  ].join('\n');
}

// Inline SVG uses only canonical chart fields. No external assets, raw questions or timestamps.
function svg(c) {
  const v=visual(c);
  const ink='#1b3934',red='#af3b28',subtle='#4f655f',hair='#d6dcd1';
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const label=(x,y,s,size=18,color=ink,weight=500,anchor='middle')=>
    `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
  const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const x=i=>150+i*150;
  const y=i=>170+32*i+(i>2?6:0);
  const desc=roles.map(key=>phases[key]+c[key].name+'，自下'+c[key].lines.map(n=>n?'阳':'阴').join('')).join('。');
  const body=c.tiPosition==='upper'?'上':'下';
  const out=[
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 478" width="840" height="478" style="max-width:100%;height:auto" role="img" aria-labelledby="title desc" lang="zh">',
    '<title id="title">'+esc(v.caption.replace('\n',' '))+'</title>',
    '<desc id="desc">'+esc(desc+'。'+c.movingName+'动，'+v.change)+'。</desc>',
    rect(0,0,840,478,'#faf9f4',20),
    '<g font-family="PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif">',
    label(30,42,'梅间  /  五卦',22,ink,650,'start'),
    label(810,42,`${c.movingName}动  ·  ${v.change}`,22,red,650,'end'),
    rect(30,61,780,1,hair),rect(30,405,780,1,hair),
    rect(81,75,138,317,'#e8eee6',12),rect(381,75,138,317,'#f7ede5',12)
  ];
  for (const [i,key] of roles.entries()) {
    const h=c[key];
    out.push(label(x(i),103,phases[key],21,subtle),label(x(i),140,h.name,27,ink,650),
      label(x(i),377,sign(h.upper)+' / '+sign(h.lower),20,subtle));
  }
  v.rows.forEach(({baseName,bits,moving},i)=>{
    out.push(label(42,y(i)+7,baseName,19,moving?red:subtle,moving?700:500));
    if (moving) out.push(`<path fill="${red}" d="M69 ${y(i)-7}l11 7 -11 7z"/>`);
    [...bits].forEach((bit,j)=>{
      const color=moving&&(j===0||j===2)?red:ink;
      if(bit==='1') out.push(rect(x(j)-51,y(i)-6,102,12,color,1));
      else out.push(rect(x(j)-51,y(i)-6,42,12,color,1),rect(x(j)+9,y(i)-6,42,12,color,1));
    });
  });
  out.push(label(30,448,`体在${body} · ${sign(c.ti.number)}     用在${body==='上'?'下':'上'} · ${sign(c.yong.number)}     ${c.relation}`,21,ink,600,'start'),
    label(810,448,'上卦 / 下卦   ·   '+(c.mutualSource==='changed'?'变卦取互':'本卦取互'),18,subtle,500,'end'),'</g></svg>');
  return out.join('\n');
}
module.exports={visual,svg,diagram,phases,sign};
