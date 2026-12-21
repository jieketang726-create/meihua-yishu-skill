'use strict';
// Answers depend on the event being asked about. These are comparison axes,
// not new divination schools, predictions or exhaustive lists of occupations.
const goals={
  result:'围绕用户指定的结果，分别看眼下阻力、过程变化和最终条件。不要用中间进展替代结果。',
  deadline:'把用户给定的截止点与最终成事分开。后段缓和不能自动算在截止前。',
  reply:'只判断有没有明确回音。收到回复、得到同意和实际履行是三个不同结果。',
  slot:'区分能否进入队列、有没有递补机会和最终取得名额。只要用户指定的那一步。',
  choice:'在一个盘里按同一目标比较选项。没有事先约定的对应关系，不能事后把吉卦分给喜欢的选项。',
  recovery:'区分短暂恢复和持续可用。用互变解释中间波折与后续能否维持，不杜撰故障原因。',
  trend:'只说变化方向、转折条件和相反信号，不能捏造精确数值或日期。',
  cause:'从已知现象提出可区分的解释。卦象只能提示可能的阻力，不能证明事实因果或他人动机。',
  unclear:'先问清观察对象和想要判断的变化。保留原卦，不预设结果。'
};
function goalFor(question,topic,requested) {
  if (topic==='sensitive' || topic==='weather') return null;
  const q=String(question||'').trim();
  if (Object.hasOwn(goals,requested)) return requested;
  if (/^(咋样|如何|怎么样|这事|这个|他呢|能成吗|行不行|帮我看看)[？?。]*$/.test(q)) return 'unclear';
  if (/还是|二选一|哪个更|哪种更|选哪|哪边更/.test(q)) return 'choice';
  if (/为什么|原因|卡在哪里|哪儿出了问题/.test(q)) return 'cause';
  if (/回复|回信|回我|回音|回消息|回电话|收到通知|会通知|答复/.test(q)) return 'reply';
  if (/候补|递补|转正|名额|排队|排上|中签|入围|补位|白名单|候选池/.test(q)) return 'slot';
  if (/恢复|解封|重连|修好|修复|复原|救回|复播|稳定运行/.test(q)) return 'recovery';
  if (/能否按时|来得及|赶得上|截止|之前|周[一二三四五六日天]前|点前|号前|今晚内|今天内|多久|几点|哪天|如期|准时/.test(q)) return 'deadline';
  if (/趋势|走势|走向|接下来怎样|发展如何/.test(q)) return 'trend';
  return 'result';
}
function contextFor(chart,method,question,requested,relations) {
  const goal=goalFor(question,method.topic,requested);
  if (goal===null) return null;
  const end=relations.find(r=>r.role==='changed' && r.position!==chart.tiPosition);
  const mid=relations.filter(r=>r.role==='mutual').map(r=>r.relationToOriginalBody);
  const supportive=['比和','生体','体克'];
  const opening=chart.relation.replace('用','');
  const lifted = supportive.includes(end.relationToOriginalBody);
  const contrasting = lifted!==supportive.includes(opening);
  const changes = contrasting ? (lifted?'开局受制或耗力，后段出现缓和。':'开局有利条件到后段转弱。') :
    mid.some(m=>supportive.includes(m)!==lifted) ? '中途有相反线索，不能把过程当结局。' :
    '阶段方向接近，注意未动的一侧不能重复算作助力。';
  return {goal,focus:goals[goal],changes,
    deadlineRelevant:goal==='deadline' || /之前|前[吗能可]|本周|今天|今晚|明天|截止|小时内|首轮/.test(question),
    principle:'先用真实条件确定所问的结果。只在答案会改变时补问一次。可用常识理解场景，不得伪造原书案例、机制或现实事实。'};
}
module.exports={contextFor};
