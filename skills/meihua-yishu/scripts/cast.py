#!/usr/bin/env python3
"""Python fallback. Use the packaged, exhaustively checked chart table."""
import argparse
import csv
import hashlib
from functools import lru_cache
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import re
import sys
import unicodedata

DATA = Path(__file__).resolve().parents[1] / "references/data"
BEIJING = timezone(timedelta(hours=8))
VERSION = '4.1.0'


def find_row(name, key, value, delimiter):
    with (DATA / name).open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream, delimiter=delimiter):
            if all(row[k] == str(v) for k,v in zip(key,value)):
                return row
    raise ValueError("没有可核对的分画或卦盘。请换一个结构清楚的字或报三个正整数。")


def clock(at, *, use_current):
    if at is not None:
        if not isinstance(at, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}", at):
            raise ValueError("请给出北京时间 YYYY-MM-DDTHH:mm。")
        now = datetime.strptime(at, "%Y-%m-%dT%H:%M").replace(tzinfo=BEIJING)
    elif use_current:
        now = datetime.now(BEIJING)
    else:
        return None
    branch = (now.hour+1)//2 % 12 + 1
    return {"beijing":now.isoformat(timespec="minutes")[:16],"utcOffset":"+08:00",
            "branch":"子丑寅卯辰巳午未申酉戌亥"[branch-1],"hourBranch":branch}


def line_name(row):
    moving = int(row['动爻'])
    polarity = '九' if row['自下爻序'][moving-1] == '阳' else '六'
    return ('初'+polarity if moving == 1 else '上'+polarity if moving == 6
            else polarity+'一二三四五六'[moving-1])


@lru_cache(maxsize=1)
def chart_index():
    with (DATA / 'charts.csv').open(encoding='utf-8', newline='') as source:
        rows = list(csv.DictReader(source))
    if len(rows) != 384:
        raise ValueError('卦盘表不完整。')
    names = {}
    for row in rows:
        name = row['本卦']
        for alias in (name, name[0] if name[1]=='为' else name[2:], row['本卦序'], row['自下爻序'],
                      chr(0x4dbf+int(row['本卦序']))):
            names[alias] = name
    names['习坎'] = names['坎']
    return rows, names


@lru_cache(maxsize=1)
def line_index():
    return {r['本卦']: r['自下爻序'] for r in chart_index()[0]}


def visual(row):
    """Read all five figures from the same checked rows, never cast again."""
    roles = ('本', '互', '变', '错', '综')
    figures = [line_index()[row[r+'卦']] for r in roles]
    moving = int(row['动爻'])
    change = '阳变阴' if figures[0][moving-1]=='阳' else '阴变阳'
    names = [role+'·'+row[role+'卦'] for role in roles]
    caption = '  '.join(names[:3])+'\n'+'  '.join(names[3:]+[line_name(row)+'动，'+change])
    rows, text = [], ['    本     互     变     错     综']
    for position in range(6,0,-1):
        bits = ''.join('1' if f[position-1]=='阳' else '0' for f in figures)
        name = line_name(dict(row, 动爻=str(position)))
        rows.append(dict(position=position,baseName=name,moving=position==moving,bits=bits))
        text.append(str(position)+('> ' if position==moving else '  ')+
                    '  '.join('━━━━━' if bit=='1' else '━━ ━━' for bit in bits))
    return dict(caption=caption, text='\n'.join(text),
                columns=['base','mutual','changed','opposite','reversed'], rows=rows,
                change=change, legend='上为第六爻，下为初爻，> 只标本卦动爻。每行依本互变错综读，1 阳连、0 阴断。')


def existing(data, at=None):
    """Lock an external chart; derive only missing structural information."""
    fields = {'base','upper','lower','moving','changed','mutual','opposite','reversed','body','use','source','lines'}
    if not isinstance(data, dict) or data.keys()-fields or any(
            type(v) not in (str,int) or not str(v).strip() or len(str(v))>48 for v in data.values()):
        raise ValueError('原盘只传结构字段，不传截图路径、报数或问题。')
    source = data.get('source','text')
    if source not in ('text','screenshot'):
        raise ValueError('请核对原盘来源。')
    rows, names = chart_index()
    def norm(s):
        key = ''.join(unicodedata.normalize('NFKC',str(s)).split()).removesuffix('卦')
        return key.translate(str.maketrans('為澤風訟師謙隨蠱臨觀賁剝復頤過離恆遯壯晉損昇無豐漸歸兌渙節濟習',
                                         '为泽风讼师谦随蛊临观贲剥复颐过离恒遁壮晋损升无丰渐归兑涣节济习'))
    def resolve(s):
        key = norm(s)
        if key not in names:
            raise ValueError('请核对原盘卦名或文王卦序。')
        return names[key]
    base = resolve(data['base']) if 'base' in data else None
    if 'upper' in data or 'lower' in data:
        def tri(key):
            token=norm(data.get(key,''))
            for table in ('乾兑离震巽坎艮坤','天泽火雷风水山地','12345678'):
                if len(token)==1 and token in table:
                    return str(table.index(token)+1)
            raise ValueError('请同时提供上卦与下卦，各为卦名或先天数 1–8。')
        u,l=tri('upper'),tri('lower')
        paired=next(r['本卦'] for r in rows if (r['上卦数'],r['下卦数'])==(u,l))
        if base and paired!=base:
            raise ValueError('上下卦和本卦不符。')
        base=paired
    if 'lines' in data:
        bits = norm(data['lines'])
        if not isinstance(data['lines'],str) or not re.fullmatch('[01阴阳陰陽]{6}',bits):
            raise ValueError('原盘爻序须为自下而上的六位。')
        from_bits = resolve(bits.translate(str.maketrans('01陰陽','阴阳阴阳')))
        if base and base != from_bits:
            raise ValueError('本卦爻画与卦名不符。')
        base = from_bits
    if not base or not {'moving','changed'}.intersection(data):
        raise ValueError('需要原盘本卦和动爻或变卦。')
    matches = [r for r in rows if r['本卦']==base]
    if 'moving' in data:
        moving = re.sub('[动動]$','',norm(data['moving']))
        matches = [r for r in matches if moving in (r['动爻'],line_name(r),'一二三四五六'[int(r['动爻'])-1])]
    if 'changed' in data:
        changed = resolve(data['changed'])
        matches = [r for r in matches if r['变卦']==changed]
    if len(matches)!=1:
        raise ValueError('请核对动爻阴阳和本变差异，仅支持单动爻。')
    row = matches[0].copy()
    for key,col in (('mutual','互卦'),('opposite','错卦'),('reversed','综卦')):
        if key in data and resolve(data[key])!=row[col]:
            if key=='mutual' and row['取互自']=='变卦' and resolve(data[key])==base:
                row.update({'取互自':'本卦','互卦':base,'互上对原体':'比和','互下对原体':'比和'})
            else:
                raise ValueError(f'{col}与原盘结构冲突。')
    for key,expected in [('body',row['体位']),('use','上' if row['体位']=='下' else '下')]:
        if key in data and norm(data[key]) not in (expected, 'upper' if expected=='上' else 'lower'):
            raise ValueError('体用位置与动爻不符。')
    normalized = dict(source=source,base=base,moving=line_name(row),changed=row['变卦'],mutual=row['互卦'])
    return dict(skillVersion=VERSION,version='meijian-existing-v1',method='existing',
                movingName=line_name(row),input=normalized,clock=clock(at,use_current=False),chart=row)


def zhiji(chart):
    """The offline fallback has no question, so it returns only study material."""
    try:
        raw = (DATA / 'zhiji.json').read_text(encoding='utf8')
        if hashlib.sha256(raw.encode()).hexdigest() != '2437c81617c8c133fe4b89377dd75da8fb9530875458843708643be40dc30bcb':
            raise ValueError('选读版本不符')
        edition = json.loads(raw)
        pos, number = int(chart['动爻']), int(chart['本卦序'])
        h = edition['hexagrams'][number - 1]
        line = h['lines'][pos - 1]
        if h['number'] != number or line['name'] != line_name(chart):
            raise ValueError('知几爻序不符')
        ids = {line.get('noteId', 'ZY-16'), 'YF-13'}
        notes = [n for n in edition['notes'] if n['id'] in ids]
        return dict(scope='study', focus=h['focus'], section=h['section'],
                    moving=dict(line, position=pos), notes=notes, locator=edition['locator'],
                    use='ZY 对应《周易》，YF 对应《阴符经集释》。只供辨读，不能改盘或另判成败。')
    except (KeyError, IndexError, OSError, ValueError):
        return dict(missing=['zhiji'])


def learning(chart):
    """Only expose a checked row for each role. Do not recast or load a local library."""
    try:
        table = (DATA / 'readers.tsv').read_text(encoding='utf8')
        if hashlib.sha256(table.encode()).hexdigest() != '5389469c5f7788bc38f7fe25a185b5da24135ff58f9a9fb73ac32cdda308a349':
            raise ValueError('知识条目版本不符')
        cards = {row['卦名']: row for row in csv.DictReader(table.splitlines(), delimiter='\t')}
        items = []
        seen = {}
        for role in ('本卦', '互卦', '变卦', '错卦', '综卦'):
            name = chart[role]
            c = cards[name]
            code = f"JJ-{int(c['卦序']):02}"
            item = dict(role=role, name=name, id=code, meaning=c['经解读法'], distinguish=c['联系所问'],
                        analogy=c['类比练习'], page=int(c['经解卦辞PDF']), imagePage=int(c['经解大象附近PDF']),
                        analogyPage=c['意象PDF半页'])
            if name in seen:
                item['duplicateOf'] = seen[name]
            seen.setdefault(name, role)
            if role == '本卦':
                pos = int(chart['动爻'])
                item['moving'] = dict(name=line_name(chart), position=pos, id=f'{code}-{pos}',
                                      cue=c['初二三四五上'[pos-1]], page=int(c['六爻起页'].split(',')[pos-1]))
            items.append(item)
        return dict(items=items, use='解卦只取本卦动爻，错综用于对照，同名不累加。天时只看本互变六象，重大决定只作文化学习。')
    except (KeyError, IndexError, OSError, ValueError, csv.Error):
        return dict(items=[], missing=['readers'])


def cast(method, args, at=None):
    if method=='existing':
        if not 1<=len(args)<=2:
            raise ValueError('原盘示例：existing 雷火丰 初九。')
        return existing(dict(zip(('base','moving'),args)),at)
    when = clock(at,use_current=True)
    branch = when['hourBranch']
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
    return {"skillVersion":VERSION,"movingName":line_name(chart),"version":"meijian-sancai-hour-v1","input":data,"character":info,"method":method,
            "clock":when,
            "sums":[a,b,total],"chart":chart}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description="三数/单字加时；existing 仅核对原盘，不加时。")
    parser.add_argument("method",choices=["numbers","character","existing"])
    parser.add_argument("args",nargs="*")
    parser.add_argument("--diagram",action="store_true",help="只显示五卦图")
    parser.add_argument("--at",help="复算时使用原起卦时间，北京时间 YYYY-MM-DDTHH:mm")
    keys=('base','moving','changed','mutual','opposite','reversed','upper','lower','body','use','source','lines')
    for key in keys:
        parser.add_argument('--'+key, help='已有卦盘字段')
    values=parser.parse_args()
    try:
        observed={k:getattr(values,k) for k in keys if getattr(values,k) is not None}
        if observed:
            if values.method!='existing' or len(values.args)>2:
                parser.error('原盘字段仅用于 existing。')
            positional=dict(zip(('base','moving'),values.args))
            if positional.keys() & observed.keys():
                parser.error('不要重复提供同一原盘字段。')
            out=existing({**positional,**observed},values.at)
        else:
            out=cast(values.method,values.args,values.at)
        out['visual'] = view = visual(out['chart'])
        if values.diagram:
            print(view['caption'],view['text'],sep='\n')
        else:
            out['learning'] = learning(out['chart'])
            out['zhiji'] = zhiji(out['chart'])
            print(json.dumps(out,ensure_ascii=False,indent=2))
    except (OSError, KeyError):
        sys.exit("随包数据缺失，需完整安装。")
    except ValueError as err:
        sys.exit(str(err))
