'use strict';
// Reproducible, user-facing evidence. No scoring, no additional casting.
const {trigrams}=require('./engine.cjs');
const {clockOnlyNote}=require('./existing.cjs');
const study=require('./study.cjs');
const labels={base:'本卦',mutual:'互卦',changed:'变卦'};
const targets={rain:'是否落雨',amount:'雨势大小',duration:'能下多久',stop:'雨会不会停',clear:'能否转晴',other:'所问天象'};
const stateNotes={
  unknown:'未提供实况，不能把问题当作已经下雨或已经放晴的消息。',
  dry:'按已知无雨看，若问后续，还要区分新一场雨和刚停的那一场。',
  ongoing:'已在下雨，持续时间尚不足以按久雨论。',
  prolonged:'已给出久雨背景，才可以进一步参考艮的止意。',
  conditional:'以下假设出现降雨，尚未确认已经落雨。'
};

// This is the presentation requested by the person, independent of data
// compression (--brief/--compact) and of the permission to ask follow-ups.
function presentation(raw='') {
  const q=String(raw).normalize('NFKC').replace(/\s+/g,'');
  // "只押一个" selects a single outcome. "不用解释太多" asks for a
  // shorter explanation. Neither waives the evidence by itself.
  const only=/(?:只|仅)(?:需(?:要)?|想|要)?(?:看|听|说|给我|给|告诉我|报|回答|回复|回|答|输出)?(?:一句话|一句|个|一个|最终|最后|明确|简单|的){0,3}(?:结果|结论|答案|是或否|是与否|是还是否|对或错|能或不能|会还是不会)(?=$|[吧呀啊,。;!、?]|就行|就好|即可|就够|就可以|不用|不要|无需)|(?:结论|答案|结果)(?:即可|就够了|就可以了|就行了)(?=$|[,。;!、?])/g;
  const omit=/(?:不(?:要|必|用|需要|需|关心)|无需|省略|跳过|别|免去)(?:再|给我|写|说|讲|看|提供|给出|展示|显示|任何|推断|推导|推理|解卦|分析|解释|的){0,4}(?:依据|过程|理由|原因|推理|推导|分析|解释|解读|说明)(?:为什么)?(?=$|[吧呀啊了,。;!、?]|就行|即可|就好|不用|不要|无需|只要|只说|只给)/g;
  const negate=/不(?:要|必|用|需要|需|是|能|该|可|许|想|应该)?(?:只|仅)|别(?:只|光|省略|省去|跳过)|不光|不止|并非只|不要(?:省略|跳过)|不许省略/;
  const needsEvidence=/为什么|为何|怎么(?:看|断|推|得出)|凭什么|依据|过程|分析|原因|理由|推断|推导|推理|卦理|取舍|详解|展开|解释|证据|说说|卦义|爻意|每(?:个|一)卦|五卦.{0,6}(?:意思|含义|分别|解读|讲|看)|怎样取象/;
  const rest=q.replace(only,'').replace(omit,'');
  const answerOnly=rest!==q && !negate.test(q) && !needsEvidence.test(rest);
  return answerOnly?{mode:'conclusion-only',instruction:'用户明确要求仅给结论。只答所问的一项或各项结论。'}:
    {mode:'explained',instruction:'首答与追问都展示结论、相关时空、卦象与书中依据、具体应用、相反解释及取舍。结合五卦对读逐一说明卦义与所问的联系，错综只作对照。直断或只选一个结果仍需说明理由。'};
}

function clockNote(chart,clock=chart.clockOnly) {
  if (clock!==undefined) return clockOnlyNote(chart,clock);
  const c=chart.clock;
  if (!c) return '原起卦时间未提供，沿用原盘。';
  return (chart.method==='existing'?'原盘':'起卦')+'北京时间 '+c.beijing.replace('T',' ')+'，'+c.branch+'时。';
}
function scopeOf(r,cast) {
  const {time:t,place}=r.event;
  const asked=t.source==='question'?'原问 '+t.anchor.replace('T',' ')+'。':'';
  let when;
  if (r.weather?.present && t.kind!=='explicit' && !t.at) when='核对提问当下的天气，之后的变化不补算。';
  else if (t.at) when='所问时刻 '+t.at.replace('T',' ')+'。';
  else if (t.kind==='soon') when='只指原问之后不久，不另定起止时间。';
  else if (t.kind==='point' || (t.relative && !t.anchor)) when=t.note;
  else if (t.end) when=(t.start?'所问范围 '+t.start.replace('T',' ')+' 至 ':'截止 ')+t.end.replace('T',' ')+'（不含终点）。';
  else if (t.date||t.part) when='所问时段为'+[t.date,t.part].filter(Boolean).join(' ')+'。'+(t.note||'');
  else if (t.note) when=t.note;
  else if (r.weather?.hasLater) when='核对提问之后的天气，未给出具体截止时刻。';
  else if (r.context?.window && r.context.window!=='unspecified') when=r.context.windowFocus;
  else when='未指定所问时段，不把起卦钟点当作应验时间。';
  if (r.weather?.checkNow && !r.weather.present) when='先核提问当下有没有雨，再看后续变化。'+when;
  if (r.weather?.pastMention) when+='原问提到此前的雨。此前下过、此刻在下和后来才下须分开核实。';
  const local=place?.label?'范围为'+place.label+'。':place?'以原问所指范围为准。':
    r.weather?'未指定具体地点，不代入别处的天气。':'';
  const facts=r.study?.interpretation?.situation?.notes||[];
  return {cast,asked,when,local,facts,...(r.weather?{state:stateNotes[r.weather.state]}:{})};
}
function changeOf(c) {
  const side=c.movingLine<=3?'lower':'upper';
  const fixed=side==='lower'?'upper':'lower';
  const name=(h,s)=>trigrams[h[s]-1].name;
  const symbol=x=>x?'阳':'阴';
  const line=c.movingLine-1;
  const from=name(c.base,side),to=name(c.changed,side),same=name(c.base,fixed);
  const polarity=symbol(c.base.lines[line])+'变'+symbol(c.changed.lines[line]);
  const sideName=s=>s==='lower'?'下卦':'上卦';
  const text=c.movingName+'动，'+polarity+'。'+sideName(side)+'由'+from+'变'+to+'，'+sideName(fixed)+same+'的三条爻没变。';
  const mutual='从'+(c.mutualSource==='changed'?'变卦':'本卦')+'自下往上取二三四爻为下互'+name(c.mutual,'lower')+'，三四五爻为上互'+name(c.mutual,'upper')+'。';
  return {side,line:c.movingName,polarity,from,to,fixed,same,text,mutual};
}
const image={乾:'晴',离:'明',坎:'雨意',艮:'山云',震:'雷动',巽:'风',坤:'阴晦',兑:'阴'};
function pairNote(pair,prolonged) {
  const has=s=>pair.includes(s);
  if (has('坎')) {
    if (has('艮')||has('坤')) {
      const soil=has('艮')?'艮':'坤';
      return soil+'土能牵制坎水，云气与水意同在，仍要分辨云厚和雨真正落地。'+
        (has('艮')?(prolonged?'久雨的前提已给，可兼看艮止。':'未确认久雨，不能用艮直接断停。'):'');
    }
    if (has('离')) return '坎水能牵制离火的明象，见离仍不足以断放晴。';
    if (has('乾')) return '乾主晴，与坎的雨意相反，留意晴雨转换。';
    if (has('震')||has('巽')) return (has('震')?'雷':'风')+'与水相合，有相伴的线索，不能直接换算雨量。';
    if (has('兑')) return '阴象与雨意相合，阴天和地面落雨仍需分辨。';
    return '上下皆坎，水象集中。重复的象没有给出降雨量。';
  }
  if (has('艮')&&prolonged) return '已知久雨，再见艮可取止势，雨停和天晴要分开看。';
  if (has('乾')||has('离')) return /[坤兑]/.test(pair)?'晴明和阴晦同见，需辨云层是否散开。':'有晴明线索，这一卦没有直接的坎水雨象。';
  if (/[震巽]/.test(pair)) return '有风雷线索，但不能把风雷当成降雨。';
  return '云阴之象可以解释天色，单凭这一层还不足以断落雨。';
}
function weatherSections(chart,r,change) {
  const w=r.weather;
  const sections=w.stages.map(({role,upper,lower})=>{
    const pair=upper+lower;
    const name=chart[role].name;
    const read='上'+upper+'取'+image[upper]+'，下'+lower+'取'+image[lower]+'。';
    const reversedPair=role==='changed' && pair[0]!==pair[1] &&
      pair[0]===w.stages[1].lower && pair[1]===w.stages[1].upper;
    const point=reversedPair?'与互卦相比，两象换位，仍要看动爻改变了哪一边。':pairNote(pair,w.state==='prolonged');
    const text=(role==='mutual'?change.mutual:role==='changed'?change.text:'')+read+point;
    const basis=['LF-031'];
    if (pair.includes('艮')) basis.push('LF-032');
    if (r.study.checks.some(x=>x.role===role)) basis.push('LF-058');
    if (pair.includes('坎')) basis.push('LF-034');
    return {role,name,pair,text,basis};
  });
  const [base,middle,end]=sections.map(x=>x.pair);
  const contrast=[];
  contrast.push('本变共用的'+change.same+'不能当作两份独立证据。互卦也从同一盘取爻，不能按出现次数投票。');
  if (middle[0]===end[1] && middle[1]===end[0] && middle!==end) {
    contrast.push('互卦和变卦是同一对卦象交换上下位置。'+
      (middle.includes('离')&&middle.includes('坎')?'晴明和雨意仍然并见，不能凭这次换位断定先雨后晴。':'这不足以排出两个先后时刻。'));
  }
  if (change.same==='坎' && ['艮','坤'].includes(change.from) && change.to==='离') {
    contrast.push('从'+change.from+'变离，原先制水的土象退去，出现了晴明的反证。但坎仍在，又有水制火的一面，所以保留雨意，也保留阴而未雨的可能。');
  } else if (change.to==='坎') contrast.push('动后出现新的坎水，水意更适合放到变化后看，不能倒推原问时已经下雨。');
  else if (change.from==='坎' && !end.includes('坎')) contrast.push('动处的坎水变去，后段水象减弱，能否据此论停要看此前是否真在下雨。');
  else if (!w.rain.length && !['ongoing','prolonged'].includes(w.state)) contrast.push('三段未见坎，单凭风云不足以推出落雨。');
  else if (base.includes('坎') && !w.clear.length) contrast.push('起头有水意，六象中未见乾离明象。是否落地仍要看同段的牵制。');
  return {sections,contrast};
}

function weatherIssues(w) {
  const observed=['ongoing','prolonged'].includes(w.state);
  const hasRain=w.rain.length>0;
  const meaning={
    rain:observed?'已经在下雨是已知条件。只核后续变化，不能把前提算作猜中。':
      w.state==='dry'?'已知当前无雨。只有之后真正落雨，才算新一场雨。':
      w.state==='conditional'?'下雨是给出的假设，不能拿它证明会下雨。':
      (hasRain?'坎给出水意。':'缺直接的坎水线索。')+(w.present||w.checkNow?
        '只核当地提问那一刻有没有雨点落地，云厚、地湿或随后下雨都不能代替。':'以所问地点、时段内实际落雨为准。'),
    amount:'雨势另判。'+(observed?'已有降雨只解决了有无。':'先有实际降雨才谈大小。')+
      '卦中有牵制不等同于雨量小。选小雨也要交代比大雨更贴切的依据和局限。',
    duration:'时长看同一场雨能否延续。互、变不能折成分钟，水象重复也分不出连续和间歇。没有下雨就不评时长。',
    stop:w.state==='prolonged'?(w.stop.length?'久雨见艮才有止意，仍须结合其后有无水象，不能保证该时点就停。':'已有久雨，三卦未见艮止，另看水象是否在后段减弱。'):
      w.state==='dry'?'当前无雨，必须先说明要核对未来哪一场。':'停雨须先有雨。没有久雨这一前提，艮只作山云线索。',
    clear:w.clear.length?'明象支持天色转亮。是否真正放晴还要核实云层和降水，雨停可能仍阴。':'明象不足，不能从雨势减弱直接推出放晴。',
    other:'按原问区分风、云、雷、晴与实际降水，不能把天色当作雨量记录。'
  };
  return w.tasks.map(key=>({key,label:targets[key],text:meaning[key]}));
}
function otherSections(c,r,v,change) {
  const sections=[];
  const issues=[];
  const contrast=[];
  const part=(role,text)=>sections.push({role,name:c[role].name,text});
  if (v.mode==='progress') {
    const [start,body,use,end]=v.path;
    const rel={'生体':'生助原体','克体':'制约原体','体生':'耗用原体','体克':'受原体制约','比和':'与原体同类'};
    const explain=p=>p.role+p.name+p.element+'（'+rel[p.relation]+'）可联系“'+p.cue+'”';
    part('base','以'+c.ti.name+c.ti.element+'为原体。'+explain(start)+'，只看它怎样影响“'+v.target+'”。');
    part('mutual',change.mutual+explain(body)+'，'+explain(use)+'。两互都对原体看，不硬分先后。');
    part('changed',change.text+explain(end)+'。'+(end.inWindow?'还要核实后段是否真的发生。':'这一步不能直接替代所问阶段。'));
    const main=v.path.find(x=>x.key===v.pivot.key);
    contrast.push('本题要辨'+main.role+'的“'+main.cue+'”。'+v.pivot.reason);
    const alternative=v.path.find(x=>x.key===v.contrary);
    if (alternative) contrast.push('相反线索是'+explain(alternative)+'。'+v.contrast);
    else if (v.contrast) contrast.push(v.contrast);
    issues.push({key:v.topic,label:v.target,text:r.ruling.rule});
  } else if (v.mode==='identify'||v.mode==='locate') {
    const locate=v.mode==='locate';
    part('base','上'+trigrams[c.base.upper-1].name+'、下'+trigrams[c.base.lower-1].name+'。'+
      (locate?'起点是最后确实见到物品的范围。':'先看同一对象的整体，按所问属性分别查象。'));
    part('mutual',change.mutual+(locate?'两互用来辨认近旁特征。':'两互可补特征，不能因为有两互就另猜两个人或两件物品。'));
    part('changed',change.text+(locate?'先核对变用所指区域，看物件是否放得下。':'用变化核对原来的判断，保留不一致的细节。'));
    const items=locate?[{kind:'locate',column:'范围'}]:v.aspects;
    for(const x of items){
      const rows=r.study.images.filter(y=>locate||y.aspect===x.kind);
      const marks=rows.map(y=>y.roles.join('、')+y.trigram+'取'+y.cue);
      const sources=rows.filter(y=>y.source).map(({trigram,column,source})=>({trigram,column,source}));
      issues.push({key:x.kind,label:x.parts?.join('、')||x.column,sources,
        text:marks.length?marks.join('，')+'。'+(x.check||''):'所问一栏资料不足，不补造书中依据。'});
    }
    if (v.transform||v.pair) contrast.push((v.transform||v.pair).cue+'。');
    if (items.some(x=>x.kind==='attire')) contrast.push('主色、材质与款式各核一项。即使衣料吻合，也不能替代主色。');
    if (items.some(x=>x.kind==='person')) contrast.push('人物称谓只辨共同特征，不能由此确定身份、年龄或职业。');
    if (locate) contrast.push('方位与附近特征须落在同一个可达区域。只对上一种材料，不能确认具体位置。');
  } else {
    // Even when the question is ambiguous, show what can be checked without
    // inventing an open opportunity, a winner or a correspondence to options.
    part('base','原体'+c.ti.name+c.ti.element+'，本用'+c.yong.name+c.yong.element+'，'+c.relation+'。');
    part('mutual',change.mutual+'两互与原体比较，不按顺序分派选项。');
    part('changed',change.text+'变用'+change.to+'只能作为后续线索，先核对题目的条件。');
    issues.push({key:v.mode,label:'先核条件',text:v.summary});
    contrast.push(v.mode==='closed'?'除非原机会重新开放，否则后续的机会另核。':
      v.mode==='choice'?'先按同一目标比较两个选择，互卦的上下不能替代比较条件。':'核对所问的环节，过程中的进展不能替代结果。');
  }
  return {sections,contrast,issues};
}
function build(chart,r,opts={}) {
  const v=r.study?.interpretation;
  const cast=clockNote(chart,opts.clockOnly);
  if (!v || !r.event || r.topic==='sensitive') return null;
  const scope=scopeOf(r,cast);
  const change=changeOf(chart);
  if (r.sourceStatus==='partial') return {mode:v.mode,scope,change,sections:[],contrast:[],issues:[],
    method:'资料有缺项，只用核实过的部分。'};
  const trace=r.weather?{...weatherSections(chart,r,change),issues:weatherIssues(r.weather),
    method:'问天气，合看本互变的上下六象。体用只标位置，错综只对照，不另作晴雨证据。',source:v.source}
    :otherSections(chart,r,v,change);
  const ids=r.weather ? trace.sections.flatMap(s=>s.basis) : r.study.notes.map(n=>n.id);
  const references=[...new Set(ids)].flatMap(id=>{
    const n=study.entry(id);
    return study.canGuide(n)?[{id,title:n.title,rule:n.summary,limit:n.limit,source:study.cite(n)}]:[];
  });
  for(const s of trace.sections) if (s.basis) s.basis=s.basis.filter(id=>references.some(n=>n.id===id));
  return {mode:v.mode,scope,change,...trace,references};
}
function render(x,steps=[]) {
  if (!x) return [];
  const h=x.scope;
  const out=['所问时空　'+[steps.includes(h.cast)?'':h.cast,h.asked,h.when,h.local,h.state].filter(Boolean).join(''),...h.facts];
  if (x.method) out.push(x.method);
  for(const p of x.sections) out.push(labels[p.role]+' '+(p.pair||'')+' · '+p.name+'　'+p.text+(p.basis?.length?' 〔'+p.basis.join('、')+'〕':''));
  if (x.contrast.length) out.push('取舍　'+x.contrast.join(''));
  for (const a of x.issues) {
    out.push(a.label+'　'+a.text);
    if (a.sources?.length) out.push('查象　'+a.sources.map(s=>s.trigram+' · '+s.column+'（'+s.source+'）').join('，'));
  }
  if (x.references?.length) {
    out.push('随卦参照的知识库摘要');
    for (const n of x.references) out.push(n.id+' · '+n.title+'　'+n.rule+'（'+n.source+'）');
  }
  return out;
}
module.exports={build,render,presentation};
