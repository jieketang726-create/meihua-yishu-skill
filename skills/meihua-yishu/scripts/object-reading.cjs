'use strict';
const A=require('./atlas.cjs');
const S=require('./study.cjs');
const {appearance}=require('./imagery.cjs');
const roles={upper:'上互',lower:'下互',body:'原体',use:'本用',end:'变用'};

const features=[
  ['color',/颜色|顏色|什么色|哪种色|色泽|色調|色调/,'射色','分清外面遮盖的颜色与物件本色。互与变供辨色，外层与内层不能混合凑色。'],
  ['taste',/味道|口味|五味|味儿|咸甜|酸甜|什么味/,'五味','味道只作候选。可用食材和烹调方式进一步排除。'],
  ['sound',/什么声|声音|声响|音色|响声|怎么响|聲音/,'声音','辨声源、声调和使用的动作。声音还不能证明发声者或传来的消息。'],
  ['count',/几个|几件|多少|数量|枚数|层数|几层|几枚|几只|几颗|几张|几本|几支|几块/,'数目','先定单位，看两互是否重复，结合能容纳多少来选。类数不可相加或逐个当件数。'],
  ['material',/材质|材料|金属|木头|加工|质地|什么做的|什么制成/,'质用','先问刚柔、内外和受力方式，再辨材料或加工。形似金属未必能切削。'],
  ['shape',/朝向|开口|仰|倒扣|形状|外形|形态|轮廓|长什么样/,'静物','看上下、内外、开合，分原有开口、使用动作和断损。'],
  ['food',/食物|饭|餐|吃|菜|食材|饮料|喝|点心/,'饮食','主料、烹调、盛器分别核实，不能把容器当作所食之物。'],
  ['function',/器用|什么器|用来|用处|用途|干什么|干嘛|如何用/,'器用','用形状与实际操作互证，分开容器、里面的物件和遮盖物。']
];
function aspect(q) {
  const seen=appearance(q);
  const list=[];
  if (seen?.person) list.push({kind:'person',column:'人物',check:'本卦看先见的人物象，再用两互和变用核对。亲属称谓只取象，不推年龄、职业或真实身份。'});
  if (seen?.attire) list.push({kind:'attire',column:'衣物',parts:seen.parts,color:seen.color,
    check:'先查衣物栏。只见衣料就不能据此定色。上下装分开核验，卦位不能直接指定哪件衣服。'});
  for (const [kind,re,column,check] of features) {
    if (seen?.attire && kind==='color') continue;
    if (re.test(q)) list.push({kind,column,check});
  }
  const [main={kind:'identify',column:'静物',check:'把形、质、动作组合成一件实际放得下、用得通的物件。'},...others]=list;
  return {...main,others};
}
function hint(view,f,role,question) {
  const name=f.trigram;
  const t=A.tri(name);
  if (!t) return null;
  const get=(key,section)=>A.image(name,key,section);
  const {kind,column}=question||{};
  if (view.mode==='locate') {
    if (role==='end') return {cue:t.寻物,column:'寻物',source:A.lf(t.寻物页)};
    const c=get('器用','卦应');
    if (!c) return null;
    return {cue:f.place+'，可核附近的'+c.取意,column:'器用',source:A.lf(c.扫描页)};
  }
  if (kind==='attire') {
    // The attire entries may describe a fabric or an object, without a colour.
    const item=get('衣物','卦应')||get('衣服','卦应');
    const dyes=get('五色','类属');
    if (!item && !dyes) return null;
    const direct=item && /红|赤|玄|黄|黑|青|紫|白/.test(item.取意);
    if (!item) return {column:'五色',cue:dyes.取意,source:A.lf(dyes.扫描页),level:'indirect',
      supplement:'未见衣物专栏。五色仅供比照，不能指定衣服的部位。'};
    return {column:item.栏,cue:item.取意,source:A.lf(item.扫描页),level:direct?'garment-color':'garment',
      ...(!direct && question.color?{supplement:'本栏没有给出衣色。'}:{})};
  }
  if (kind==='color') return {cue:t.射色,column,source:A.lf(t.射色页),...(name==='兑'?{supplement:'手中物专篇未单列兑色，借《卦应》补看。'}:{})};
  if (kind==='material') return {cue:t.质用+'。'+f.shape,column,source:A.lf('43,145-146,152,162-171')};
  if (kind==='sound') {
    const row=get(column,'卦应');
    return {cue:t.声音,column,source:row?A.lf(row.扫描页):A.lf('168-169')};
  }
  const c=get(column,kind==='function'?'卦应':'类属');
  if (!c) return null;
  const cue=kind==='identify'?f.shape+'。'+f.action:kind==='shape'?f.shape:c.取意;
  return {cue,column,source:A.lf(c.扫描页)};
}
function shapeHints(view,question,missing) {
  if (view.mode==='locate') return columnHints(view,null,missing);
  return [question,...(question.others||[])].flatMap(field=>
    columnHints(view,field,missing).map(x=>({...x,aspect:field.kind})));
}
function columnHints(view,question,missing) {
  const locate=view.mode==='locate';
  const seen=new Map();
  const order=locate?['end','upper','lower']:question.kind==='count'?['upper','lower']:
    question.kind==='color'?['upper','lower','end','body','use']:['body','use','upper','lower','end'];
  for (const role of order) {
    const part=view.parts.find(p=>p.key===role);
    if (!part) continue;
    const id=S.imgName(part.number),r=S.entry(id);
    if (!r?.features || r.features.trigram!==part.name) { missing.add(id);continue; }
    if (seen.has(id)) {seen.get(id).roles.push(roles[role]);continue;}
    const selected=hint(view,r.features,role,question);
    if (!selected) {missing.add(A.tri(part.name)?'lifeng-images':'lifeng-trigrams');continue;}
    const also=[];
    if (locate || ['identify','material','shape','function'].includes(question.kind)) {
      for (const k of r.related||[]) {
        const item=S.entry(k);
        if (S.canGuide(item)&&item.imageHints?.[view.mode]) also.push({id:k,cue:item.imageHints[view.mode]});
        else missing.add(k);
      }
    }
    seen.set(id,{id,roles:[roles[role]],trigram:part.name,...selected,also});
  }
  return [...seen.values()];
}
// A moving 乾 has three different transformations. A stationary 乾 anywhere
// else in the chart is insufficient. The book illustrates the lower position.
function transform(view,question) {
  if (!['shape','identify','material','function'].includes(question.kind)) return null;
  if (view.parts.find(p=>p.key==='use').name!=='乾') return null;
  const to=view.parts.find(p=>p.key==='end').name;
  const cue={巽:'看木料是否有金属切削的痕迹',离:'看硬料是否经热加工',兑:'辨圆件开口、折损与原有缺边'}[to];
  return cue?{change:'乾变'+to,cue,source:A.lf('151')}:null;
}
function combine(view,question) {
  if (!['identify','material','function','shape'].includes(question.kind)) return null;
  const pairs=[
    ['乾离','硬材与热源能否连成一次锻制或加热'],
    ['乾巽','长木与刚刃能否解释削制痕迹'],
    ['兑巽','细长材料是否经过裁切或剥削'],
    ['兑坎','开口与水能否组成盛液或出水的器具'],
    ['乾兑','圆整处与开口是否同属一件物品'],
    ['震巽','枝干和细长部分能否相接或一起活动'],
    ['坤离','承载面与可见纹样能否合成一件带字的物件']
  ];
  for (const stage of ['base','mutual','changed']) {
    const {upper:a,lower:b}=view[stage];
    const match=pairs.find(([pair])=>pair===a+b||pair===b+a);
    if (match) return {stage,pair:a+b,cue:match[1],source:A.lf('145-146')};
  }
  return null;
}
function describe(v,images) {
  const {line,side,from,to,unchanged}=v.movement;
  const lines=[line+'动，'+(side==='upper'?'上':'下')+'卦从'+from+'变为'+to+'，'+(side==='upper'?'下':'上')+'卦仍为'+unchanged+'。'];
  for (const attr of v.aspects) {
    const matches=images.filter(x=>x.aspect===attr.kind);
    if (!matches.length) continue;
    const label=attr.parts?.join('、')||attr.column;
    const hints=matches.map(x=>x.roles.join('、')+x.trigram+'取'+x.cue+(x.supplement?'（'+x.supplement+'）':''));
    lines.push(label+'　'+hints.join(' / '));
  }
  return lines;
}
module.exports={aspect,shapeHints,transform,combine,describe};
