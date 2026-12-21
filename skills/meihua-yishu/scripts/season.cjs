'use strict';
// Calendar context only. No input from here feeds back into the cast or its hour.
const {relation} = require('./engine.cjs');
const branchOrder = '寅卯辰巳午未申酉戌亥子丑';
const elements = '木木土火火土金金土水水土';
const seasons = {春:'木',夏:'火',秋:'金',冬:'水',季土:'土'};
const terms = ['立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','小寒'];
const wrap = degrees => ((degrees%360)+360)%360;
const sin = degrees => Math.sin(degrees*Math.PI/180);
const element = branch => elements[branchOrder.indexOf(branch)];
const peakBranches = x => [...branchOrder].filter(branch=>element(branch)===x);
const isBranch = x => typeof x==='string' && x.length===1 && branchOrder.includes(x);
// First argument of relation() is the period, not the original body.
const phases = {比和:'旺',体生用:'相',用生体:'休',用克体:'囚',体克用:'死'};
const dayRelations = {比和:'同气比扶',体生用:'日生卦',用生体:'卦生日',用克体:'卦克日',体克用:'日克卦'};
// Low precision solar longitude, from mean solar longitude & anomaly at J2000.
// The deliberately wide exclusion zone is a guard, not an accuracy guarantee.
function solarMonth(beijing) {
  const missing={status:'unavailable',branch:null};
  if (typeof beijing!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(beijing)) return missing;
  const year=Number(beijing.slice(0,4));
  const ms=Date.parse(beijing+':00+08:00');
  if (!Number.isFinite(ms) || year<1901 || year>2099 ||
      new Date(ms+8*3600000).toISOString().slice(0,16)!==beijing) return missing;
  const days=(ms-Date.UTC(2000,0,1,12))/86400000;
  const anomaly=wrap(357.529+0.98560028*days);
  const longitude=wrap(280.459+0.98564736*days+1.915*sin(anomaly)+0.020*sin(2*anomaly));
  const offset=wrap(longitude-315);
  const sector=Math.floor(offset/30);
  const delta=offset%30;
  const degrees=Number(longitude.toFixed(3));
  if (Math.min(delta,30-delta)<=0.30) {
    const boundary=(sector+Number(delta>15))%12;
    return {status:'boundary',branch:null,term:terms[boundary],degrees,
      possible:[branchOrder[(boundary+11)%12],branchOrder[boundary]]};
  }
  return {status:'estimated',branch:branchOrder[sector],term:terms[sector],degrees};
}
function calendar(clock,opts={}) {
  const {monthBranch,season}=opts;
  if (monthBranch!=null && season!=null) throw new Error('月支和季节只指定一个，不能重复取用。');
  if (monthBranch!=null && monthBranch!=='unknown' && !isBranch(monthBranch)) {
    throw new Error('月支应为子至亥的一个地支，无法确定可用 unknown。');
  }
  if (season!=null && (typeof season!=='string' || !Object.hasOwn(seasons,season))) throw new Error('季节请用春、夏、秋、冬或季土。');
  const result=monthBranch==='unknown' ? {status:'omitted',branch:null} :
    monthBranch ? {status:'supplied',branch:monthBranch} :
    season ? {status:'season-only',branch:null} : solarMonth(clock?.beijing);
  const index=result.branch ? branchOrder.indexOf(result.branch) : -1;
  const period=season || (index>=0 ? '春夏秋冬'[Math.floor(index/3)] : null);
  const dominant=season ? seasons[season] : result.branch ? element(result.branch) : null;
  const note={
    estimated:'按原时刻太阳黄经近似推算节月。仅作参照，严谨复核请用历书。',
    boundary:'接近交节，暂不定月令旺衰。',
    unavailable:'缺原时刻或超出推算年份，暂不定月令。',
    supplied:'采用已核定的月支，不再按日期推月。',
    omitted:'本次略去月令。',
    'season-only':'只据所给时令，不推具体月支。'
  }[result.status];
  return {...result,season:period,dominant,note};
}
function dayContext(parts,branch) {
  if (branch==null) return null;
  if (!isBranch(branch)) throw new Error('日支请只给已核实的一个地支，如子；未核实则省略。');
  const day=element(branch);
  return {status:'supplied',branch,element:day,
    states:parts.map(p=>({key:p.key,relation:dayRelations[relation(day,p.element)]})),
    use:'仅按所给日支另看扶克，不推日柱，不替代月令或叠加计分。'};
}
function seasonalContext(clock,parts,opts={}) {
  const month=calendar(clock,opts);
  const states=parts.map(({key,name,element})=>{
    // Keep the narrower v2 reading in state; phase is a separate five-phase inference.
    const phase=month.dominant ? phases[relation(month.dominant,element)] : '未定';
    const disputed=month.dominant==='火' && ['乾','艮'].includes(name);
    const state=disputed?'夏衰异文，保留':phase==='未定'?'未定':
      phase==='旺'?'当旺':phase==='死'?'受月令所克':'未列旺衰';
    return {key,name,element,state,phase,disputed};
  });
  const variant=month.dominant==='火' ?
    '夏衰有乾兑、艮兑两读。兑为共见，乾与艮有分歧，不靠争议项定断。' : null;
  const hour=isBranch(clock?.branch) ? {branch:clock.branch,element:element(clock.branch),
    use:'时支五行仅列背景；按时取爻时已用时辰数，不再加权。'} : null;
  return {month,day:dayContext(parts,opts.dayBranch),hour,states,variant};
}
module.exports={solarMonth,calendar,seasonalContext,dayContext,peakBranches};
