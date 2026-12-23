'use strict';
// Only the relative date of the QUESTION is resolved here. Never recast a chart.
// Periods are half-open. An imprecise day part is kept in words, without an
// invented start or cutoff. Use explicit instants for DST or special schedules.
const DAY=86400000, MIN=60000;
const offsetPattern=/^[+-](?:0\d|1[0-4]):[0-5]\d$/;
function offsetMinutes(s) {
  if (!offsetPattern.test(s) || (s.slice(1,3)==='14' && s.slice(-2)!=='00')) throw new Error('时差请用 +08:00 一类的 UTC 偏移。');
  return (s[0]==='-'?-1:1)*(Number(s.slice(1,3))*60+Number(s.slice(-2)));
}
function instant(s) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d[+-]\d\d:\d\d$/.test(s)) throw new Error('事件时间须带时差，如 2026-06-01T08:30+08:00。');
  const delta=offsetMinutes(s.slice(-6));
  const stamp=Date.parse(s);
  if (!Number.isFinite(stamp) || new Date(stamp+delta*MIN).toISOString().slice(0,16)!==s.slice(0,16)) {
    throw new Error('事件时间不存在。');
  }
  return stamp;
}
function amount(s) {
  if (s==='半') return 0.5;
  if (/^\d+$/.test(s)) return Number(s);
  const digit=v=>'〇一二三四五六七八九'.indexOf(v.replace('两','二'));
  if (!s.includes('十')) return digit(s);
  const [a,b]=s.split('十');
  return (a?digit(a):1)*10+(b?digit(b):0);
}
// Do not turn a timestamp in a completed background clause into a deadline.
function timingText(question) {
  const pieces=question.split(/[，,。；;！!？?]/).filter(Boolean);
  // Use the time of the actual question if it supplies its own boundary.
  const last=pieces.at(-1);
  if (last && /能|会|收到|赶上|是否|有雨|下雨|下雪|几点|什么时候|穿什么|穿啥|衣着|衣服|短袖|长袖|男[人性生的]?还是女/.test(last) &&
      /[今明后][日天早晚]|[本下这]周|[本下这]个?月|月底|未来|接下来|\d{1,2}月/.test(last)) return last;
  return pieces.filter((s,i)=>i===pieces.length-1 ||
    !/(?:首轮|第一轮|首批|第一批).{0,6}(?:没(?:有)?抢到|抢完了|没(?:有)?买到|未买到|结束了|售罄)|提交的申请|收到的通知|参加的考试|已经|已[经于在有发交到过收得下进寄通]|(?:收到|获批|通过|递交|申请|参加|寄出|提交|下车|见到|通知|面试完|下完|交完|下雨|转账|买到|发出|结束|下了.{0,4}雨)了|刚刚/.test(s)).join('，');
}
function eventTime(question,clock,opts={}) {
  const q=timingText(question);
  const anchor=opts.askedAt ?? (clock?.beijing ? clock.beijing+'+08:00' : null);
  const offset=opts.eventOffset ?? (anchor?.slice(-6) || '+08:00');
  const delta=offsetMinutes(offset)*MIN;
  const local=anchor?instant(anchor)+delta:null;
  const fmt=ms=>new Date(ms).toISOString().slice(0,16)+offset;
  const source=opts.askedAt!==undefined?'question':anchor?'cast':'unknown';
  const base={anchor,source,offset,kind:'unspecified',start:null,end:null};
  if (opts.askedAt!==undefined && !opts.askedAt) throw new Error('请给出有效的原问时间。');
  if (opts.eventStart!==undefined || opts.eventEnd!==undefined) {
    const start=opts.eventStart??null, end=opts.eventEnd;
    const finish=instant(end);
    if (start!==null && instant(start)>=finish) throw new Error('事件结束时间必须晚于开始时间。');
    return {...base,kind:'explicit',start,end};
  }
  const rolling=q.match(/(未来|接下来|往后)?(半|\d{1,4}|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])个?(小时|分钟|天)(内|以内)?/);
  const part=q.match(/凌晨|上午|中午|下午|傍晚|白天|晚上|早上|清晨|正午|夜里|[今明后][早晚]/)?.[0] ?? null;
  // A point of observation is different from a deadline. Keep vague times vague.
  if (rolling && !rolling[4] && /^(?:之|以)?后(?!的?几)/.test(q.slice(rolling.index+rolling[0].length))) {
    const relative=rolling[0]+q.slice(rolling.index+rolling[0].length).match(/^(?:之|以)?后/)[0];
    const before=q.slice(0,rolling.index);
    if (/(?:开售|开车|发车|出发|开始|结束|到达|抵达|下班|上车|下车|到站|见面|进门|登机|入场|付款|发货|提交|比赛|开会|散场)(?:之?后|以后|起)?[,，]?$/.test(before) ||
        /明[日天早晚]|后[日天早晚]|下(?:个?月|周)|(?:点|时)钟?$/.test(before)) {
      return {...base,kind:'point',at:null,relative,note:relative+'的起算点还取决于另一时间，不能直接从原问起算。'};
    }
    const n=amount(rolling[2]);
    const at=local!==null && n>0 ? fmt(local+n*({分钟:MIN,小时:60*MIN,天:DAY})[rolling[3]]) : null;
    return {...base,kind:'point',at,relative,note:at?'按原问推算所指时刻，不设截止时间。':relative+'为相对时刻，缺有效原问时刻或时长，不推算钟点。'};
  }
  const week=q.match(/(下|本|这)?(?:周|星期)([一二三四五六日天])([以之]?前|内)?/);
  const span=q.match(/(?:周|星期)[一二三四五六日天](?:到|至|[-~])(?:周|星期)?([一二三四五六日天])/);
  const monthDay=q.match(/(?:下个?月|本月|这个月|这月)(\d{1,2}|[一二三]?十[一二三四五六七八九]?|[一二两三四五六七八九])[日号]([之以]?前)?/);
  const namedMonth=q.match(/(?:(\d{4})年)?(\d{1,2}|十[一二]?|[一二三四五六七八九])月(?:份|底|末|内|(?=在|去|到|出门|遇到|见到))/);
  const month=q.match(/下(?:个)?月(?:底|末)?|本月|这个月|这月|月底|月末/);
  const date=q.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]([之以]?前)?/);
  const day=q.match(/今[日天早晚]|明[日天早晚]|后[日天早晚]/);
  const hour=q.match(/(?:^|[^\d])([01]?\d|2[0-3]|[一二]?十[一二三四五六七八九]?|[一二两三四五六七八九])(?:点(?:([0-5]?\d)分?|半)?|:([0-5]\d))(?:[之以]?前|截止)/);
  const daySelected=day && (!month || day.index>month.index);
  const kind=rolling && (rolling[1]||rolling[4])?'rolling':date?'date':week?'weekday':daySelected?'day':
    /本周|这周|下周|这星期|本星期|下星期/.test(q)?'week':namedMonth||month?'month':hour?'hour':part?'daypart':'unspecified';
  if (kind==='unspecified') {
    const near=q.match(/等一?下(?![一1个]?[班趟车])|(?:等|待|过)一?会儿?|(?<![^,，。])一会儿?(?:后)?|稍后|马上|待會/)?.[0];
    if (near) {
      return {...base,kind:'soon',part:near,reference:local===null?null:fmt(local),
        note:'相对原问的近时段，未指定具体时刻。'};
    }
    return base;
  }
  const result={...base,kind,part};
  if (local===null) {
    // Retain only recognized time phrases. Never echo the original question or
    // turn a clock without a date into a dated timestamp.
    const relative=kind==='rolling'?rolling[0]:kind==='date'?date[0]:
      kind==='weekday'?(span||week)[0]:kind==='day'?day[0]:kind==='month'?(monthDay||namedMonth||month)[0]:
      kind==='week'?q.match(/本周|这周|下周|这星期|本星期|下星期/)[0]:'';
    const cutoff=hour && ['day','date','weekday','hour','daypart'].includes(kind)?
      hour[0].slice(hour[0].indexOf(hour[1])):'';
    const label=(relative+(part&&!relative.includes(part)?part:'')+cutoff);
    return {...result,relative:label,note:(label?'所问为“'+label+'”。':'')+'缺原问时刻，保留相对时间，不取当前时间。'};
  }
  const now=new Date(local), y=now.getUTCFullYear(), m=now.getUTCMonth();
  const relativeYear=y+(/明年/.test(q)?1:/后年/.test(q)?2:0);
  const today=Math.floor(local/DAY)*DAY, monday=today-((now.getUTCDay()+6)%7)*DAY;
  let start=today,end=today+DAY;
  if (kind==='rolling') {
    const n=amount(rolling[2]);
    if (n<=0) return {...result,note:'时长不明确。'};
    start=local;
    end=local+n*({分钟:MIN,小时:60*MIN,天:DAY})[rolling[3]];
  } else if (kind==='date') {
    const year=Number(date[1]||relativeYear);
    start=Date.UTC(year,Number(date[2])-1,Number(date[3]));
    if (new Date(start).getUTCMonth()+1!==Number(date[2]) || !Number(date[3])) return {...result,note:'请核对所问日期。'};
    end=start+DAY;
    if (date[4] && !hour) return {...result,date:fmt(start).slice(0,10),note:'如是否包含当天会改变结论，先确认截止口径。'};
  } else if (kind==='weekday') {
    start=monday+('一二三四五六日'.indexOf(week[2].replace('天','日'))+(week[1]==='下'?7:0))*DAY;
    end=start+DAY;
    if (span) {
      const days='一二三四五六日';
      const diff=days.indexOf(span[1].replace('天','日'))-days.indexOf(week[2].replace('天','日'));
      if (diff<0 || hour) return {...result,note:'请核对跨周或分时的起止范围。'};
      end+=diff*DAY;
    }
    if ((/前$/.test(week[3]||'') && !hour) || (!week[1] && start<today)) {
      return {...result,date:fmt(start).slice(0,10),note:'核对所指周次及截止是否包含当天。'};
    }
  } else if (kind==='month') {
    const year=Number(namedMonth?.[1]||relativeYear);
    const target=namedMonth?amount(namedMonth[2])-1:m+Number(month[0].startsWith('下'));
    if (namedMonth && (target<0 || target>11)) return {...result,note:'请核对所问月份。'};
    start=Date.UTC(year,target,1);
    end=Date.UTC(year,target+1,1);
    if (monthDay) {
      const d=amount(monthDay[1]);
      if (d<1 || start+(d-1)*DAY>=end) return {...result,note:'请核对所问日期。'};
      start+=(d-1)*DAY;
      end=start+DAY;
      result.kind='date';
      if (monthDay[2]&&!hour) return {...result,date:fmt(start).slice(0,10),note:'请核对截止是否包含当天。'};
    }
    if (start>local && /底|末/.test(q) && /前|截止/.test(q)) start=local;
  } else if (kind==='week') {
    start=monday+(/下周|下星期/.test(q)?7*DAY:0);
    end=start+7*DAY;
  } else if (day) {
    start=today+'今明后'.indexOf(day[0][0])*DAY;
    end=start+DAY;
  }
  if (hour && ['day','date','weekday','hour','daypart'].includes(result.kind)) {
    let hh=amount(hour[1]);
    if (hh>23) return {...result,note:'请核对截止时刻。'};
    if (hh===12 && /凌晨/.test(part||'')) hh=0;
    if (hh===12 && /晚上|今晚|明晚|后晚/.test(part||'')) hh=24;
    if (hh<12 && /下午|傍晚|晚上|今晚|明晚|后晚/.test(part||'')) hh+=12;
    end=start+(hh*60+(hour[0].includes('点半')?30:Number(hour[2]||hour[3]||0)))*MIN;
    start=start>local?start:local;
  } else if (part && kind!=='rolling') {
    return {...result,date:fmt(start).slice(0,10),note:'只保留所问时段，不自定几点开始或结束。'};
  }
  if (end<=local) return {...result,note:'时间范围可能已经过去，先核对原问日期。'};
  // Calendar windows align across synonymous questions asked the same day.
  // The anchor is kept separately so pre-question facts are not predictions.
  return {...result,start:fmt(start),end:fmt(end)};
}
module.exports={eventTime,timingText,instant};
