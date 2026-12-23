'use strict';

const paths={
  first:'只核首班。换车后坐到不能算首班坐到。',
  onboard:'只看原车。提前离开后，没走完的部分无法验证。',
  next:'只看下一班，保留等车和换车的条件。',
  journey:'整趟途中坐到即可。另核坐到的过程。',
  compare:'比较留在原车和改等下一班的条件。不能直接指定本卦为这班、变卦为下一班。'
};
function routeOfRide(q,requested) {
  if (requested) return requested;
  if (/(?:不算|不等|不会等|不坐|不换|不包括|不含)(?:到|乘)?(?:下|另)一[班趟]|(?:下|另)一[班趟](?:车)?(?:不算|不考虑|除外)/.test(q)) return /第[一1][班趟]|首班/.test(q)?'first':'onboard';
  if (/(?:如果|假如|要是|若).{0,10}(?:第一|这)[班趟].{0,12}(?:下一|另一)[班趟]/.test(q)) return 'next';
  if (/(?:第[一1][班趟]|首班).{0,8}(?:和|或|比).{0,6}下一[班趟]|哪(?:一)?[班趟](?!都)|二选一|还是.{0,9}(?:等|留|换|坐|这班|下一班)|(?:这班|原车|这趟).{0,10}(?:和|或|比).{0,6}下一[班趟]/.test(q)) return 'compare';
  if (/换.{0,4}(?:也算|都算|也行)|(?:整个|整趟|这趟)(?:回程|行程|路程)|不管哪班|哪班都行/.test(q)) return 'journey';
  if (/(?:只算|只看|就问)?(?:第[一1]班|首班|第一趟)|换.{0,4}不算/.test(q)) return 'first';
  if (/下一[班趟]|另[一1][班趟]|换一[班趟]/.test(q)) return 'next';
  if (/原车|同一[班趟]|不换车|这[班趟]车|这班地铁/.test(q)) return 'onboard';
  return null;
}
const lastClause=q=>q.split(/[,，。；;！!？?]/).filter(Boolean).at(-1)||'';
function shipment(q) {
  const target=lastClause(q);
  if (/回信|回复|通知|消息|联系|退款|到账|买到吗|抢到吗|开售|发售/.test(target)) return null;
  if (/发货|揽收|寄出|出库|交运|收货|送达|配送|派送|签收|到货|快递|包裹|物流|邮包|(?:买到|抢到|订单|下单|购买|卖家).{0,20}送到/.test(q)) {
    if (/签收|收货|送达|派送到|收到(?:货|快递|包裹)|到货|送到|(?:快递|包裹|物流|邮包).{0,10}(?:能到|会到|到吗|何时到|到了吗|时候到)|(?:几时|何时|能|会|时候)(?:收)?到(?:[了呢吗呀]?|手)$/.test(target)) return 'delivery';
    if (/(?:发货|揽收|寄出|出库|交运)(?:了|吗|呢|没有|了吗|呀|完成)?$/.test(target)) return 'dispatch';
  }
  return null;
}
const money=/奖学金|报销款|补助|补贴|款项|工资|薪水|奖金|押金|退款|货款|尾款|津贴|助学金|经费|钱/;
function documentTarget(q) {
  const goal=lastClause(q);
  if (/到账|入账|打款|通知|回复|消息|找回|丢了|在哪|发货|签收|包裹|快递|物流|评上|获批|入选/.test(goal)) return null;
  const noun=goal.match(/(?:资格|毕业|学位|获奖|合格|执业|准考)证(?:书)?|证书|签证|护照|文件|资料|材料|证件|批文/);
  if (noun && /发下|下发|发放|领取|领到|拿到|取到|收到|拿证|办下|寄到/.test(goal)
      && !money.test(goal.slice(noun.index+noun[0].length))) {
    return /拿到|取到|收到|领到|拿证|领取|寄到/.test(goal)?'实际取得'+noun[0]:noun[0]+'实际发放';
  }
  if (/拿证|领证/.test(goal) && /考试|考证|资格证|毕业|驾照|获奖|考过/.test(q) && !/结婚|婚姻|对象|伴侣/.test(q)) return '实际取得证件';
  return null;
}
function isPayout(q) {
  const goal=lastClause(q);
  // “已入选…能到账吗” and “已经到账…能收到通知吗” have opposite goals.
  const requested=goal.split(/(?:能否|能不能|会不会|是否|何时|什么时候|会|能)/).at(-1);
  if (/通知|回复|回音|回应|答复|消息|评上|获批|入围|审批|入选|名单/.test(requested) || documentTarget(q)) return false;
  if (/到账|到帐|入账|打款|打到卡|(?:收到|拿到|领到)(?:这笔|那笔|我的)?(?:钱|款)/.test(requested)) return true;
  if (/钱|款项|款子|款额|尾款|工资|报销款/.test(goal) && /收到|领到|拿到/.test(requested)) return true;
  // Prior receipt/approval is background if we are now asking about a different event.
  if (/通知|回复|消息|回信|回音|发货|快递|签收|见面|找回|联系/.test(goal) &&
      !/发下来|收到钱|拿到钱|领到钱|收到款/.test(requested)) return false;
  const selected=/(?:已(?:经)?|确定|刚)(?:评上|获评|入选|获批|通过)|(?:通过|获批|入选|评上|获评|公示结束)(?:了|过了|完了|(?:之|以)?后)/.test(q);
  if (selected && /奖学金|助学金|补助|补贴/.test(q) && /拿到|领到|收到|发放/.test(requested)) return true;
  if (money.test(q) && /发下来|发放|发到卡|下发|发(?:放)?(?:奖学金|补贴|补助|工资|薪水|奖金|津贴|助学金)/.test(requested)) return true;
  if (/报销|退款|退费|退回|薪水|工资|补贴|奖金|押金/.test(q) && /(?:收到|拿到|退回|发放|发下)(?:这笔)?(?:钱|款|报销款|退款|押金)/.test(requested)) return true;
  if (/(?:收到|发到卡|打到卡).{0,10}(?:奖学金|工资|补贴|补助|款项|奖金)/.test(requested) ||
      /(?:奖学金|工资|补贴|补助|款项|奖金).{0,14}(?:收到|入卡|发到卡|打到卡)/.test(goal)) return true;
  if (/通知|消息|评上|获批|入围|审批|入选|名单/.test(goal) && !/到账|入账/.test(goal)) return false;
  const receipt=/到账|到帐|打到卡|入账|打款|钱.{0,8}(?:发下来|能到|会到)|(?:奖学金|工资|款项|补助|补贴).{0,12}(?:发放|发下来|能到)/;
  return receipt.test(goal) || (/^(?:何时|几时|哪天|什么时候|能吗|今晚|本月|今天|明天|这周|这个月)[呢吗]?$/.test(goal) && receipt.test(q));
}
function conditionOf(q,topic) {
  const sale=topic==='transaction';
  // A cancelled flight or unrelated event need not close a later purchase.
  const closure=sale ?
    /(?:抢购|开售|发售|预售|售票|开票|下单|购买)(?:活动|通道|资格)?.{0,8}(?:已(?:经)?|正式|确定|确认|通知|宣布).{0,5}(?:取消|撤销|关闭|作废|停办)|(?:取消|撤销|停办)了(?:这场|这次)?(?:抢购|开售|发售|预售|售票)/ :
    /(?:比赛|赛事|本场|岗位|职位|招聘|名额|通道|资格|航班|活动|项目).{0,12}(?:已(?:经)?|正式|确定|确认|通知|宣布).{0,5}(?:取消|撤销|关闭|作废|停办|撤掉)|(?:取消|撤销|停办)了(?:这场)?(?:比赛|赛事|岗位|活动)/;
  const hypothetical=/如果|假如|万一|假设|要是|倘若|一旦/.test(q);
  const closed=q.split(/[,，。；;！!？?]/).some(clause=>{
    const match=clause.match(closure);
    return match && !/没有|并未|未曾|是否|会不会|可能|未必|并非|不会|不再|有没|尚未|还没|没被|不确定/.test(clause.slice(0,match.index+match[0].length)) &&
      !/^(?:了吗|吗|没有)/.test(clause.slice(match.index+match[0].length));
  });
  const reopen=/恢复|重开|重启|改期|退款|退费|补偿|其他|另一|下一场|新岗位/.test(q);
  const later=sale && /(?:首轮|第一轮|首批).{0,16}(?:取消|关闭).{0,20}(?:第[二三2-9]轮|下一轮|补货|下一批)/.test(q);
  if (!hypothetical && closed && !reopen && !later &&
      (sale || /夺冠|获奖|晋级|录用|入职|取胜|拿冠军|能赢|应聘|参[加赛]|能报名|能起飞/.test(q))) return 'closed';
  return hypothetical?'hypothesis':'open';
}
// The agent may supply a de-identified label for the *target*, never GPS or
// an address from a device. Only infer short, overt geographic phrases.
function placeOf(q,topic,scene,place) {
  if (place!==undefined && (typeof place!=='string'||!/^[\p{L}·-]{1,16}$/u.test(place))) throw new Error('地点请用简短区域代称，如甲区，勿传详细地址。');
  const role=topic==='weather'?'target':scene==='seat'||scene==='travel'?'route':scene==='lost'?'last-seen':'context';
  if (place) return {role,label:place,source:'supplied'};
  if (role==='context') return null;
  if (role==='route' && /(?:始发站|终点站|换乘站|从.{1,10}站|站上[车地]|站坐)/.test(q)) return {role,source:'mentioned'};
  if (role==='last-seen' && /最后.{0,10}(?:在|见到|看到|看见)|上次在/.test(q)) return {role,source:'mentioned'};
  if (role==='target') {
    // An explicit target shadows the questioner's own location.
    const destination=q.replace(/只(?:想问|关心|问|看|想知道)(?=(?:今|明|后|本|下|这))/g,'').split(/(?:想问|请问|问的是|问一下|问)(?!题)/).at(-1) || q;
    const section=destination.split(/[,，;；。]/).filter(Boolean);
    for (let i=section.length-1;i>=0;i--) {
      const clause=section[i].replace(/^(?:我(?:现在|人)?在|现在在|在|请问|我问|这次问)/,'')
        .replace(/^(?:今天|明天|明日|今日|今晚|后天|明晚|上午|下午|白天|周[一二三四五六日])/,'');
      const hit=clause.match(/^([\p{Script=Han}]{1,7}(?:市|区|县|城|镇|校园|校区|公园|车站|附近|小区|门口|山顶|湖边))(?=的|今天|明天|明日|今日|今晚|后天|会|下雨|有雨|雨|能|天气|$)/u);
      if (hit && !/雨|天气|晴|问|学校的|附近的/.test(hit[1])) return {role,label:hit[1],source:'inferred'};
      const simple=clause.match(/^([\p{Script=Han}]{2,4}?)(?=今天|明天|明日|今日|今晚|后天|明晚|会(?:不会)?(?:下雨|停雨|放晴|转晴)|有雨|天气)/u);
      const timeOrQuestion=/今天|明天|明日|可能|我|雨|猜|射覆|当地|现在|已经|一直|持续|请问|出去|如果|这里|外面|那里|那边|这边|是否|早上|上午|下午|晚上|到底|未来|应该|下周|周末|最近|什么时候|[时分点月日后前半会不有能]|开始|接下来|一阵|还要|至少|一定|大概|大约|估计|再过/;
      if (simple && !timeOrQuestion.test(simple[1])) return {role,label:simple[1],source:'inferred'};
      if (/^(?:这里|当地|我这边|学校|校园|家附近)/.test(clause) && i===0) return {role,source:'mentioned'};
    }
  }
  return null;
}
function eventContext(time,q,topic,context,opts) {
  const scene=context?.scene;
  if (opts.path!==undefined && (!Object.hasOwn(paths,opts.path) || scene!=='seat')) throw new Error('班次范围仅适用于找座，请核对 --scene seat 与 --path。');
  const place=placeOf(q,topic,scene,opts.place);
  const path=scene==='seat'?routeOfRide(q,opts.path):null;
  const condition=conditionOf(q,topic);
  const contact=/联系|联络|找我|发消息/.test(q);
  const absence=contact && /(?:不再|再也不|继续不|一直不|停止|不来|不主动|不会再|会不会不).{0,5}(?:联系|联络|找我|发消息)/.test(q);
  const payout=topic!=='weather' && !['locate','identify'].includes(context?.goal) && isPayout(q);
  const notes=[];
  if (path) notes.push(paths[path]);
  if (condition==='closed') notes.push('原通道已关闭。先核实是否恢复，卦象不能推翻现实决定。');
  if (condition==='hypothesis') notes.push('按给定假设推演，不把假设写成已发生的事实。');
  if (absence) notes.push('所问是没有联系。联系得到支持时，对“不再联系”的回答方向相反。');
  if (payout) notes.push('以实际入账为准，通知、入选或审批通过都不能替代到账。');
  if (place) notes.push('只在原问范围内核实。地点名不取五行，也不等于现场外应。');
  const parcel=topic==='general'&&!payout&&!['identify','locate','reply','choice'].includes(context?.goal)?shipment(q):null;
  return {time,place,path,condition,...(parcel?{parcel}:{}),polarity:absence?'absence':'occurrence',payout,notes};
}
function ambiguousAward(q) {
  return /奖学金|补助|补贴/.test(q) && /拿到|领到|得到|获得/.test(q) &&
    !/通知|名单|获评|评上|公示|通过|入选|落选|批准|资格|审核|打款|到账|入账|发放/.test(q) && !isPayout(q);
}
module.exports={eventContext,routeOfRide,isPayout,ambiguousAward,documentTarget,paths,shipment};
