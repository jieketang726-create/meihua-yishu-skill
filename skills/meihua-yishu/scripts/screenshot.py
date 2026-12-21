#!/usr/bin/env python3
"""Optional *local* second reading for a light five-column 本互变错综 grid.

This is not OCR. Never infer the question, source date, or headings from pixels.
An agent with vision can use the existing command without Pillow or this script.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from cast import chart_index, existing


def scan_row(line, width):
    # Reject separators, text and short isolated marks. Split yin has two equal bars.
    bars = [(m.start(), m.end()) for m in re.finditer(b'\x00+', line)
            if .025*width <= m.end()-m.start() <= .19*width]
    if not 5 <= len(bars) <= 10:
        return None
    result = []
    i = 0
    while i < len(bars):
        x, end = bars[i]
        length = end-x
        if length >= width*.083:
            bit = '1'
        else:
            if i+1 >= len(bars):
                return None
            right, stop = bars[i+1]
            if not (.18*length <= right-end <= 1.4*length and abs(stop-right-length) <= length*.2):
                return None
            bit, end = '0', stop
            i += 1
        result.append((x,end,bit))
        i += 1
    if len(result)!=5:
        return None
    length = result[0][1]-result[0][0]
    step = (result[-1][0]-result[0][0])/4
    if not .14*width <= step <= .23*width:
        return None
    for i,(x,end,_) in enumerate(result):
        if abs(x-result[0][0]-i*step)>length*.09 or abs(end-x-length)>length*.12:
            return None
    return result


def detect(image):
    w,h=image.size
    if w<200 or w*h>24_000_000:
        raise ValueError('请使用清晰的五列盘面截图，宽度至少 200 像素，总像素不超过 2400 万。')
    image = image.convert('RGB')
    if w>1200:
        image = image.resize((1200,round(h*1200/w)))
    w,h=image.size
    # Ignore the phone clock and coloured headings. Locate six evenly spaced bands.
    mask=image.convert('L').point([0]*156+[255]*100).tobytes()
    runs=[]
    for y in range(h):
        spans=scan_row(mask[y*w:(y+1)*w],w)
        if not spans:
            continue
        bits=''.join(s[2] for s in spans)
        # A horizontal stroke of the adjacent 体/用 label can interrupt a band.
        if runs and y-runs[-1][1]<=max(2,w*.006) and bits==runs[-1][2]:
            runs[-1][1]=y
        else:
            runs.append([y,y,bits,spans])
    runs=[r for r in runs if w*.004<=r[1]-r[0]+1<=w*.05]
    hits=[]
    for start in range(len(runs)-5):
        group=runs[start:start+6]
        centers=[(r[0]+r[1])//2 for r in group]
        gap=(centers[-1]-centers[0])/5
        if not .023*w<=gap<=.12*w or any(abs(c-centers[0]-gap*i)>max(2,.12*gap) for i,c in enumerate(centers)):
            continue
        if any(abs(x-group[0][3][j][0])>w*.012 for r in group for j,(x,_,_) in enumerate(r[3])):
            continue
        hits.append(group)
    if len(hits)!=1:
        raise ValueError('没有唯一的五列六爻区域。请逐图核实本卦和动爻或变卦，改用 existing。')
    group = hits[0]
    _, names = chart_index()
    raw={'source':'screenshot'}
    for col,key in enumerate(('base','mutual','changed','opposite','reversed')):
        lines=''.join('阳' if r[2][col]=='1' else '阴' for r in reversed(group))
        raw[key]=names[lines]
    # Red on the base is an optional independent cross-check, not a way to pick
    # a line when the two hexagrams disagree. A highlighted column is ambiguous.
    red=[]
    for index,(top,bottom,_,spans) in enumerate(reversed(group),1):
        x,end,_=spans[0]
        r,g,b=image.getpixel((x+(end-x)//6,(top+bottom)//2))
        if r>150 and r-max(g,b)>80:
            red.append(index)
    if len(red)>1:
        raise ValueError('本卦有多条红爻，请核实是否为单动爻。')
    if red:
        raw['moving']=red[0]
    locked=existing(raw)
    return {'observed':raw,'movingName':locked['movingName'],
            'note':'仅核对爻画。请另核对列序为本互变错综、所问事项、体用及原时间；未读取文字。'}


def main():
    parser=argparse.ArgumentParser(description='本地识别浅底横排的本互变错综爻画（需 Pillow）。')
    parser.add_argument('image',type=Path)
    args=parser.parse_args()
    try:
        from PIL import Image, ImageOps
    except ImportError:
        sys.exit('未安装可选 Pillow。请由视觉助手读图，再用 existing 核对。')
    try:
        with Image.open(args.image,formats=('PNG','JPEG','WEBP')) as src:
            if src.width*src.height>24_000_000 or getattr(src,'is_animated',False):
                raise ValueError('请用单张静态截图，总像素不超过 2400 万。')
            result=detect(ImageOps.exif_transpose(src))
        print(json.dumps(result,ensure_ascii=False))
    except (OSError,Image.DecompressionBombError):
        sys.exit('未读到有效截图，请用 PNG、JPEG 或 WebP 静态图。')
    except ValueError as exc:
        sys.exit(str(exc))


if __name__=='__main__':
    main()
