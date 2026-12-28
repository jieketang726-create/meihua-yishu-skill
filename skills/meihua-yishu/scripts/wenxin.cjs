'use strict';
// Practical reasoning is a second lens on an existing chart. It never casts,
// changes the traditional orientation or makes a numeric probability.
function direct(q) {
  const text=q.replace(/(?:不要|不想|不用|别|无需|不必)(?:你)?(?:直接断|直断|盲猜)/g,'');
  return /直断|直接断|盲猜|不要(?:再)?(?:补问|追问|问我)|不(?:用|必|需要|要)补问|别(?:追问|再问|问我)|不补问|跳过补问|无需补问/.test(text);
}
function seat(r) {
  const {ride}=r.event;
  const {coverage,observations,wait}=ride;
  const window=r.context.window;
  const checks=[...ride.notes];
  const legs=coverage==='single'?['single']:['first','second','unspecified'];
  const labels={first:'第一段，',second:'第二段，',unspecified:'未指明哪段，',single:''};
  for (const leg of legs) {
    if (['first','second'].includes(coverage) && leg!==coverage) continue;
    const items=observations.filter(x=>x.leg===leg);
    const has=key=>items.some(x=>x.key===key);
    const prefix=labels[leg]+(items.some(x=>x.basis==='conditional')?'若假设成立，':'');
    if (has('empty')) checks.push(prefix+'若上下客结束后仍无空位，排在前面也坐不下。途中再有空位另计。');
    else if (has('front')&&has('back')) checks.push(prefix+'有两个排位，先辨各指何时、哪班和哪条队。');
    else if (has('front')) checks.push(prefix+(has('few')?'有少量座位且排得靠前，':'若有空位，排得靠前')+'比队尾更有机会先坐下。仍要看其他车门的乘客和实际空位。');
    else if (has('back')) checks.push(prefix+'队尾前面的人有机会先坐。上车即坐的条件较弱，途中有人下车才有新机会。');
    else if (has('crowded')||has('few')) checks.push(prefix+'人数多寡不能决定个人有没有座，先比较本车门可及的空位和前面等座的人。');
    if (has('firstCar')||has('less')) checks.push(prefix+'选首节车厢会改变排队位置。平时人少不保证本次空座更多。');
    if (has('skip')) checks.push(prefix+'按实际搭乘的车核验。没有赶上的那班车有无座位，不能凭后来结果倒推。');
  }
  if (observations.length===0) checks.push('先比较能坐到的空位和排在前面的人。缺少现场信息，不能用高峰时段推定一定没座。');
  const boundary=ride.windows?'两段的核验时点不同，分别比较上车与途中。不能用同一个阶段结论覆盖两段。':{
    opening:'只核上车当时。途中才坐到不能补算。',
    continuous:'每次上车后都要持续有座。换乘步行不算在车上站立。',
    during:'途中坐到可满足要求，仍分开记录上车时和中途。',
    final:'到下车前是否坐到，以实际搭乘的车为准。'
  }[window]||'说明是否把途中才坐到算在内。';
  const different=wait==='allowed'||wait==='compare'?
    '若多等一班能排到更前面，机会可能改善。排位和空位相同，仅靠等得久无法推出更容易坐到。':
    '同样拥挤，若排位从靠前换到队尾，改变的是上车即坐的机会。途中还要看乘客何时下车。';
  return {kind:'seat',stages:['排队与下客','上车时','车行途中',...(coverage==='single'?[]:['换乘后重新核对'])],
    known:observations.map(x=>x.text),checks,boundary,different,
    needs:coverage==='unspecified'?'legs':null};
}
function payment(q,r) {
  const target=r.event.payoutTarget;
  const split=/分(?:为|成)?(?:几|两|多|[2-9])?(?:次|批|笔)|分期|分开(?:打|发)|一半|两笔|两批|首笔|第一笔|第二笔|另一半|尾款/.test(q) &&
    !/(?:不会|没有|并不|无需|不再|不|没)(?:再)?分(?:批|笔|两次|两笔|期)/.test(q);
  const partial=q.split(/[,，。;；?？!！]/).some(part=>
    /(?:到账|收到|发|到手|到卡|到|入账)了(?:一半|半数|第一笔|首笔|一部分)|(?:第一笔|首笔|一半)(?:已经|已|刚)(?:到账|入账|到卡|到|发)|(?:已经|已|刚|目前只)(?:到账|收到|到手|到卡|到|入账)(?:一半|第一笔|首笔|一部分)/.test(part)
    && !/疑问|是否|会不会|能不能|能否|如果|要是|没|未|可能|[吗呢]/.test(part));
  const known=[];
  const checks=[];
  if (split) checks.push('分批只是要核实的条件，不能从卦象推定分几次、每笔金额或日期。');
  if (partial) known.push('已提到部分发放或到账，核实是否真的入账以及所属时段。');
  if (/已(?:经)?(?:评上|入选|获评|通过审核)|公示结束/.test(q)) known.push('提到获评或公示进度，发放进度另核。');
  if (/(?:已(?:经)?|正在|刚)(?:交给财务|打款|进入打款|提交财务|汇款|转账)/.test(q)) known.push('提到财务处理进度，仍须区分划出与入账。');
  if (target==='部分与全额分别核对') checks.push('分开回答两项。核对截止前有无入账，再核累计金额是否已足额。');
  else if (target==='全额实际到账') checks.push('核对截止前累计入账是否达到应发总额。只到一部分，全额这一项仍未达成。');
  else if (target==='剩余款项实际到账') checks.push('只核尚欠部分是否补齐，已入账的一笔不再算。');
  else if (target==='半数款项实际到账') checks.push('核对到账比例，分两笔未必各占一半。');
  else if (target==='首笔实际到账'||target==='至少一笔实际到账') checks.push('只查指定时段内符合要求的入账。不能由部分到账推出余款也会同时收到。');
  else checks.push('以实际入账为准。若有分批，分别说明先到一笔和全额收齐。');
  return {kind:'payment',split,known,checks,stages:['资格或审批','财务处理','账户入账','核对金额与期限'],
    boundary:'名单、公示和支付通知都不等于账户余额已经改变。实际时间以可核实的入账记录为准。',
    different:'若截止前只到账一部分，至少一笔可以成立，全额仍不成立。排期未知时不把阻力等同于跨月。',
    needs:split && target==='实际到账' && !partial?'amount':null,partial};
}
const templates={
  trade:[['开售与库存','排队或锁单','付款与确认'],'按所问轮次核对订单。排进队列、锁单和付清可能分属不同环节。','若错过首轮后来补货，首轮买到与最终买到会有不同答案。'],
  shipment:[['备货','交承运方','送抵与签收'],'以用户所问的物流节点为准。没有物流实况不推断包裹已在哪里。','若已揽收却未送达，发货成立，收货仍不能确认。'],
  relationship:[['发起联系','收到回应','双方同意或行动'],'区分接触、回应与承诺。不能从沉默断定他人的动机。','若对方只是礼貌回复，收到回音成立，关系变化还需另证。'],
  exam:[['资格','单项门槛','总评或最终录取'],'按已说明的考试规则核对各科要求。不能凭总分推断每科都过线。','若两科都须过关，一科通过不够。若只按总分，分别过线便不一定是要求。'],
  selection:[['材料与资格','评审或公示','确认获选'],'按所问的选拔节点核对。入围、获评、收到通知与到账分开。','即使入围，若仍有终审，就不能当作正式获选。'],
  reply:[['发送','送达','收到所问回应'],'只判断所问的通知或回应。不能用事情最终办成替代曾经收到消息。','即使收到了通知，通知内容和实际履行仍须分别核对。'],
  travel:[['出发','途中与衔接','到达'],'把能出发、赶上某班与按时到达分开。','若改走另一条路仍能到达，原定班次能否赶上仍要单独核对。']
};
function examTarget(q) {
  if (!/(?:[两二三四2-4]科|每科|各科|一科|单科)/.test(q) || !/及格|过|通过|达标|合格/.test(q)) return null;
  if (/至少.{0,4}一科|其中一科|有一科|任一科|一科.{0,5}(?:也算|就行|即可)/.test(q)) return '至少一科达标';
  if (/(?:[两二三四2-4]科|每科|各科|每一科).{0,6}(?:都|全|均|过|及格|合格)|科科/.test(q)) return '各科都达标';
  return null;
}
function combine(plan,r) {
  const {orientation}=r.ruling||{};
  if (plan.kind==='seat') {
    const {observations,coverage,windows}=r.event.ride;
    if (windows) return '逐段应用原盘。要求上车即坐的那段看起点，允许中途坐到的那段再看过程，两互不分配给两班。';
    if (['all','each','any'].includes(coverage)) return '同一卦给出共通线索。各段的排位、空座和选择单独核对，不能把一次有利推成每段都顺。';
    const active=observations.filter(x=>x.basis==='reported' && (coverage==='single'||x.leg===coverage));
    const has=key=>active.some(x=>x.key===key);
    if (r.context.window==='opening') {
      if (has('empty')) return '先辨空座是开门前看到的，还是上下客后的结果。开门后仍无空位时，卦中有助也不能凭空创造座位。';
      if (has('front')&&has('few')&&!has('back')) return orientation==='resistance'?
        '本用显示竞争或耗力，但空位尚存且排位靠前。阻力可以落在人多，不能直接断成本人必须先站。':
        '空位与靠前的排位能解释为何人多仍可能坐下。若其他车门先到，结论会转弱。';
      if (has('back')&&!has('front')) return orientation==='support'?
        '本用有助，但排位靠后。先看空位能否轮到这一位，不能把车里有空位直接说成本人有座。':
        '排在后面会影响当下取得座位的机会。即使后段转好，也不能用中途的机会替代上车即坐。';
    }
  } else if (plan.kind==='payment' && r.context.window==='deadline') {
    return '卦象能提示哪一步有阻力。要断在时限内，还须区别本批实际划款和余额入账，不能把变卦直接指定为下个月。';
  }
  return null;
}
function build(q,r) {
  const {event,context,detail,study,domain}=r;
  if (!detail||!context||!event||event.condition==='closed'||context.goal==='unclear') return null;
  let plan;
  if (event.ride) plan=seat(r);
  else if (event.payout) plan=payment(q,r);
  else {
    const kind=event.parcel?'shipment':domain?.id==='relationship'?'relationship':
      context.goal==='reply'?'reply':r.topic==='transaction'?'trade':
      r.topic==='travel'?'travel':/考试|考证|及格|两科|过线|单科|笔试|初试/.test(q)?'exam':
      study?.application?.id==='selection'?'selection':null;
    if (!kind) return null;
    const [stages,boundary,different]=templates[kind];
    plan={kind,stages:[...stages],known:[],checks:[],boundary,different,needs:null};
  }
  return {target:detail.comparison.target,...plan,application:combine(plan,r)};
}
function clarify(plan,previous,rounds) {
  if (!plan) return previous;
  if (plan.kind==='exam'&&['各科都达标','至少一科达标'].includes(plan.target)) return null;
  if (plan.kind==='payment'&&plan.partial&&previous?.includes('打款')) return null;
  if (rounds && plan.needs) return null;
  if (rounds) return previous;
  if (plan.needs==='amount') return '如果分批发放，你关心的是先收到一笔，还是截止前全部收齐？';
  if (plan.needs==='legs') return '换乘时，有一段坐到就算，还是每一段都得坐到？';
  return previous;
}
function display(plan) {
  if (!plan) return [];
  return ['问心　'+plan.target+'　·　'+plan.stages.join(' → '),...plan.known,...plan.checks,...(plan.application?[plan.application]:[]),plan.boundary,'换个条件　'+plan.different];
}
module.exports={build,clarify,display,direct,examTarget};
