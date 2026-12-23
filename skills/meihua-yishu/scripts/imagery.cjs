'use strict';
// Only describe the geometry. Connecting an image with a real object is a separate judgment.
const {trigrams}=require('./engine.cjs');
const {positions}=require('./dynamics.cjs');

const structural=goal=>goal==='identify'||goal==='locate';
const lostItem=/(?:钥匙|鑰匙|证件|钱包|身份证|眼镜|耳机|学生证|门卡|公交卡|银行卡|充电器|手表|戒指|雨伞|背包|项链|书包|水杯)(?:现在|到底|可能|一般)?(?:还|都|会|是|能)?(?:放|掉|落|忘|跑)?在(?:哪[儿里边处]?|何处)(?:[啊呢呀吗么?？。!！\s]|$)|丢失|丢了|丢的.{0,12}(?:在哪|去哪里|找回|找到)|掉了.{0,10}(?:哪|何处|找到)|弄丢|遗失|失物|不见了|找不到(?!工作|岗位|对象|原因|办法|方向|机会|答案|座|位子|空位)|忘在|落在哪|放哪[儿里]?了|放到哪|放在了?哪|藏在哪|掉在哪/;
const location=/哪[里儿边处]|在[哪何]|何处|位置(?:呢|[?。]|$)|什么(?:位置|地方|方向)|哪个(?:地方|方向|位置)|方位|怎么找|往哪|去哪找|从哪找|放哪|哪找/;
// A question about someone's appearance may mention meeting or leaving home.
// Keep the concrete attributes separate from a prediction about meeting them.
const styling=/适合|应该|推荐|该穿|穿搭建议|要不要|选哪|(?:该|要)选|买什么|买哪|能买到|抢到|合适|搭配|优惠|比较好|穿什么.{0,5}好[呢吗?？]?$|建议|我(?:要|该)穿/;
const palette='[红赤白黑蓝青灰绿黄紫粉]';
const colourChoice=new RegExp(palette+'色?(?:还是|或是|或)'+palette+'|(?:穿|上衣|外套|裤子|衣服|裙子).{0,4}'+palette+'色?.{0,6}(?:吗|么|[?？])$');
function appearance(q='') {
  if (styling.test(q) || /(?:能不能|可不可以|是否可以|能否|允许|禁止|可以)穿|穿.{0,12}(?:会冷|冷不冷|冷吗|热吗|热不热|会热|行吗|好不好|能否进|能不能进|能进场|方便吗)/.test(q)) return null;
  const person=/性别|性別|男(?:人|生|的|性)?(?:还是|或是|或|是|[、/])女|女(?:人|生|的|性)?(?:还是|或是|或|是|[、/])男|男女(?:性别|之分|[?？]|$)|(?:猜|射覆).{0,8}男女|是男(?:的|人|生)?女(?:的|人|生)|是女(?:的|人|生)?男(?:的|人|生)/.test(q);
  const clothing=/衣(?:服|物|裳|着|色)|着装|上衣|上装|上身|下装|下身|外套|裤|裙|短袖|长袖|衬衫|羽绒服|棉袄|卫衣|毛衣|夹克|穿(?:着|的|什么|啥|哪|[红白黑青蓝黄绿紫灰])/.test(q);
  const color=/颜色|顏色|何色|什么色|啥色|哪种色|色[彩调系]|衣色/.test(q) || colourChoice.test(q);
  const hidden=!person && /手(?:里|心|上|中)|盒(?:里|内|子)|袋(?:里|内|子)|箱(?:里|内|子)/.test(q) && !/穿|身上/.test(q);
  const attire=clothing && !hidden && (color || /穿(?:着|的)?(?:什么|啥|哪种|哪类|怎样|怎么样)|衣着|着装|短袖|长袖|厚不厚|厚薄|穿得.{0,3}[厚薄]|(?:衣服|上衣|外套|裤子).{0,5}(?:款式|什么样|怎样)|穿.{0,10}(?:还是|或是)/.test(q));
  if (!person && !attire) return null;
  const parts=[];
  if (attire) {
    if (/上衣|上装|上身|外套|衬衫/.test(q)) parts.push('上装');
    if (/裤|下身|下装|半身裙/.test(q)) parts.push('下装');
    if (!parts.length) parts.push('衣着');
  }
  return {person,attire,parts,color:attire && color};
}
function objectGoal(q,topic) {
  if (topic==='lost') {
    if (location.test(q) && !/什么时候|哪天|几点|多久|何时|找回的时间/.test(q)) return 'locate';
    return null;
  }
  if (topic!=='general') return null;
  if (appearance(q)) return 'identify';
  if (styling.test(q) && /衣|裤|裙|穿|外套/.test(q)) return null;
  if (/射覆|猜(?:一猜|猜|一下)?(?:物|东西|谜底)|辨物|何物|什么物件/.test(q)) return 'identify';
  const asks=/什么|啥|哪种|哪样|哪个|何种|何样|什么样|长[啥怎]样|形状|颜色|材质|构造|结构|用途|干[什啥嘛]|里面有什么|像什么/;
  if (/什么颜色|什么材质|哪种材质|什么形状|什么构造|什么形态|什么饮料/.test(q) &&
      !/该|适合|推荐|应该|选哪|买什么/.test(q)) return 'identify';
  const thing=/物品|物件|东西|手[上里中]|盒|箱|袋|包里|桌上|藏着|盖着|扣着|装着|拿着|吃|喝|[早午晚夜]餐|[早午晚]饭|菜品|点心/;
  if (asks.test(q) && thing.test(q) &&
      !/什么(?:时候|时间|原因|办法|影响|结果|地方)|为什么|怎么回事|能不能|能否|能吃|吃到|买到|赶上|建议|推荐|该吃|适合/.test(q)) return 'identify';
  return null;
}

function shape(hex) {
  const topDown=[...hex.lines].reverse().map(v=>v?'连':'断').join('');
  const upper=trigrams[hex.upper-1].name,lower=trigrams[hex.lower-1].name;
  // Positions are always counted from the bottom, even when read in visual order.
  return {upper,lower,topDown};
}
const focus={
  identify:'先看六爻轮廓与上下开合。分别看上下互可否解释内部、材质或用途，用变化辨动作与功能。',
  locate:'先看失物最后确知的范围。用上下互找遮挡、夹层、近旁物等可检查的特征，给出优先搜寻处。',
  progress:'全形可提示动作或处境。上下互分看过程，按所问环节核对变用，错综只供对照。',
  weather:'本互变六个单卦按天时看。图形只作联想，不能独立定雨量、时长或增减票数。'
};
function imagery(chart,goal,topic) {
  if (topic==='sensitive') return null;
  const mode=topic==='weather'?'weather':structural(goal)?goal:'progress';
  const base=shape(chart.base),mutual=shape(chart.mutual),changed=shape(chart.changed);
  const moving=chart.movingLine, line=chart.movingName;
  const side=moving>3?'上':'下';
  const from=chart.yong.name,to=moving>3?changed.upper:changed.lower;
  const change=chart.base.lines[moving-1]?'由连变断':'由断变连';
  const view=`本卦自上而下 ${base.topDown.slice(0,3)} / ${base.topDown.slice(3)}。${line}${change}，${side}卦${from}变${to}。上互${mutual.upper}，下互${mutual.lower}。`;
  return {mode,base,mutual,changed,view,focus:focus[mode],
    ...(structural(mode)?{parts:positions(chart),
      compare:'找能区分相近解释的一条线索。先报首选，具体猜测可另验。不可用猜出的细节来证明自己。'}:{})};
}
function structureAnalysis(view,place) {
  return {signals:[view.view,view.compare],contextPrompts:[],
    clarifier:view.mode==='locate'&&!place?'最后一次确定见到它，是在什么范围？':null};
}
module.exports={structural,lostItem,objectGoal,appearance,imagery,structureAnalysis};
