#!/usr/bin/env python3
"""Python fallback. Use the packaged, exhaustively checked chart table."""
import argparse
import csv
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import re
import sys
import unicodedata

DATA = Path(__file__).resolve().parents[1] / "references/data"
BEIJING = timezone(timedelta(hours=8))


def find_row(name, key, value, delimiter):
    with (DATA / name).open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream, delimiter=delimiter):
            if all(row[k] == str(v) for k,v in zip(key,value)):
                return row
    raise ValueError("没有可核对的分画或卦盘。请换一个结构清楚的字或报三个正整数。")


def cast(method, args, at=None):
    now = datetime.now(BEIJING)
    if at is not None:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", at):
            raise ValueError("请给出北京时间 YYYY-MM-DDTHH:mm。")
        now = datetime.strptime(at, "%Y-%m-%dT%H:%M").replace(tzinfo=BEIJING)
    branch = (now.hour+1)//2 % 12 + 1
    info = None
    if method=="numbers":
        parts = re.split(r"[\s,、]+", unicodedata.normalize("NFKC"," ".join(args)).strip())
        if len(parts)!=3 or any(not re.fullmatch("[0-9]{1,12}",n) or int(n)<1 for n in parts):
            raise ValueError("请报三个正整数。")
        data = list(map(int,parts))
        a,b = data[0], data[1]+data[2]
    elif method=="character" and len(args)==1 and len(args[0])==1:
        data=args[0]
        info=find_row("characters.tsv", ["字"], [data], "\t")
        a,b=int(info["上数"]),int(info["下数"])
        if a+b!=int(info["全画"]):
            raise ValueError("字形数据不一致。")
    else:
        raise ValueError("只接受三个正整数或一个汉字。")
    total = a+b+branch
    upper, lower, moving = a%8 or 8, b%8 or 8, total%6 or 6
    chart = find_row("charts.csv", ["上卦数","下卦数","动爻"], [upper,lower,moving], ",")
    polarity = "九" if chart["自下爻序"][moving-1] == "阳" else "六"
    line = ("初" + polarity if moving == 1 else "上" + polarity if moving == 6
            else polarity + "一二三四五六"[moving-1])
    return {"skillVersion":"2.0.0","movingName":line,"version":"meijian-sancai-hour-v1","input":data,"character":info,"method":method,
            "clock":{"beijing":now.isoformat(timespec="minutes")[:16],"utcOffset":"+08:00",
                     "branch":"子丑寅卯辰巳午未申酉戌亥"[branch-1],"hourBranch":branch},
            "sums":[a,b,total],"chart":chart}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description="梅间本地查表排盘，默认加北京时间的时辰数。")
    parser.add_argument("method",choices=["numbers","character"])
    parser.add_argument("args",nargs="+")
    parser.add_argument("--at",help="复算时使用原起卦时间，北京时间 YYYY-MM-DDTHH:mm")
    values=parser.parse_args()
    try:
        out=cast(values.method,values.args,values.at)
        print(json.dumps(out,ensure_ascii=False,indent=2))
    except (OSError, KeyError):
        sys.exit("随包数据缺失，需完整安装。")
    except ValueError as err:
        sys.exit(str(err))
