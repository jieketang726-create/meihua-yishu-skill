'use strict';
// Month context only. No input from here feeds back into the cast or its hour.
const {relation} = require('./engine.cjs');
const branchOrder = '寅卯辰巳午未申酉戌亥子丑';
const elements = '木木土火火土金金土水水土';
const seasons = {春:'木',夏:'火',秋:'金',冬:'水',季土:'土'};
const terms = ['立春','惊蛰','清明','立夏','芒种','小暑','立秋','白露','寒露','立冬','大雪','小寒'];
const wrap = degrees => ((degrees%360)+360)%360;
const sin = degrees => Math.sin(degrees*Math.PI/180);
const element = branch => elements[branchOrder.indexOf(branch)];
// Low precision solar longitude, from mean solar longitude & anomaly at J2000.
// The deliberately wide exclusion zone is a guard, not an accuracy guarantee.
function solarMonth(beijing) {
  const year=Number(beijing?.slice(0,4));
  const ms=Date.parse(beijing+':00+08:00');
  if (!Number.isFinite(ms) || year<1901 || year>2099) return {status:'unavailable',branch:null};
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
  if (monthBranch!=null && monthBranch!=='unknown' &&
      (typeof monthBranch!=='string' || monthBranch.length!==1 || !branchOrder.includes(monthBranch))) {
    throw new Error('月支应为子至亥的一个地支，无法确定可用 unknown。');
  }
  if (season!=null && !Object.hasOwn(seasons,season)) throw new Error('季节请用春、夏、秋、冬或季土。');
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
function seasonalContext(clock,parts,opts) {
  const month=calendar(clock,opts);
  const states=parts.map(({key,name,element})=>{
    let state='未定';
    if (month.dominant) {
      state=month.dominant===element ? '当旺' :
        relation(month.dominant,element)==='体克用' ? '受月令所克' : '未列旺衰';
      if (month.dominant==='火' && ['乾','艮'].includes(name)) state='夏衰异文，保留';
    }
    return {key,name,element,state};
  });
  const variant=month.dominant==='火' ?
    '夏衰有乾兑、艮兑两读。兑为共见，乾与艮有分歧，不靠争议项定断。' : null;
  const hour=clock?.branch ? {branch:clock.branch,element:element(clock.branch),
    use:'时支五行仅列背景。时辰数已参与取爻，不再加权。'} : null;
  return {month,hour,states,variant};
}
module.exports={solarMonth,calendar,seasonalContext};
