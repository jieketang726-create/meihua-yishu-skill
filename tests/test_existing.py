"""Build diagrams synthetically. No original images, questions or journal are fixtures."""
from pathlib import Path
import io
import json
import os
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / 'skills' / 'meihua-yishu' / 'scripts'
sys.path.insert(0, str(SCRIPTS))
import review
from cast import existing, chart_index, line_name
from screenshot import detect
try:
    from PIL import Image, ImageDraw
except ImportError:
    Image = None


class Original(unittest.TestCase):
    def test_all_rows(self):
        rows,_=chart_index()
        for row in rows:
            got=existing(dict(base=row['本卦'],changed=row['变卦'],lines=row['自下爻序'],
                              upper=row['上卦数'],lower=row['下卦数'],body=row['体位']))
            self.assertEqual(got['movingName'],line_name(row))
            self.assertEqual(got['chart'],row)
            self.assertEqual(existing(got['input'])['chart'],row)
            self.assertIsNone(got['clock'])
        self.assertEqual(existing(dict(base='巽為風',changed='風水渙'))['movingName'],'九三')
        self.assertEqual(existing(dict(base='乾',moving=3,mutual='乾'))['chart']['互卦'],'乾为天')

    def test_conflicts(self):
        for raw in [dict(moving=1),dict(base='丰',moving='初六'),dict(base='丰',changed='丰'),dict(base='乾',changed='坤'),
                    dict(base='丰',lines='111111',moving=1),dict(base='丰',moving=1,body='下'),dict(upper='震',moving=1),
                    dict(base='丰',moving=1,opposite='乾'),dict(base='丰',moving=1,photo='private'),dict(lines=101100,moving=1)]:
            with self.assertRaises(ValueError): existing(raw)

    def test_read_only_comparison_and_compatibility(self):
        with tempfile.TemporaryDirectory() as td,patch.dict(os.environ,{'MEIHUA_REVIEW_HOME':td}):
            sample=dict(scene='recognition',kind='prospective',prediction='yes',target='同一名额',
                        known='已申请',window='本轮',ruling='模拟',basis='模拟',dayBranch='子',
                        input=dict(base='巽',changed='涣',source='screenshot'))
            start=lambda **changes:review.store('start',data={**sample,**changes},consent=True)['id']
            a=start()
            self.assertIsNone(review.store('recent')[0]['at'])
            self.assertEqual(review.store('show',a)['original']['cast']['dayBranch'],'子')
            b=start(prediction='no')
            c=start(input='梅',at='2025-03-01T09:00',window='下轮')
            d=start(prediction='unclear')
            e=start()
            before=review.location().read_bytes()
            for key,expected in [(b,'conflict'),(c,'different_scope'),(d,'undecided'),(e,'consistent')]:
                item=review.store('compare',a,other=key)
                self.assertEqual(item['status'],expected)
                self.assertNotIn('同一名额',json.dumps(item,ensure_ascii=False))
            self.assertEqual(review.store('stats')['byMethod']['existing']['pending'],4)
            self.assertEqual(before,review.location().read_bytes())
            with self.assertRaises(ValueError): review.store('compare',a,other=a)
            with self.assertRaises(ValueError): start(input='梅')
            with self.assertRaises(ValueError): start(dayBranch='甲子')


@unittest.skipIf(Image is None,'optional Pillow')
class Bars(unittest.TestCase):
    def chart(self, row, red=None):
        rows,_=chart_index()
        bits={r['本卦']:r['自下爻序'] for r in rows}
        im=Image.new('RGB',(500,280),'white')
        draw=ImageDraw.Draw(im)
        for i,col in enumerate(('本卦','互卦','变卦','错卦','综卦')):
            x=50+i*88
            for j,bit in enumerate(bits[row[col]]):
                y=220-j*30
                color='red' if i==0 and j+1==red else '#282828'
                for a,b in ([(0,56)] if bit=='阳' else [(0,22),(34,56)]):
                    draw.rectangle((x+a,y,x+b-1,y+7),fill=color)
        return im

    def test_image_roundtrip(self):
        rows,_=chart_index()
        for r in rows:
            got=detect(self.chart(r,int(r['动爻'])))
            self.assertEqual(got['movingName'],line_name(r))
            self.assertEqual(got['observed']['base'],r['本卦'])
            self.assertEqual(got['observed']['changed'],r['变卦'])

    def test_jpeg_missing_and_conflicting_marks(self):
        row=existing(dict(base='巽',moving=3))['chart']
        im=self.chart(row)
        file=io.BytesIO(); im.save(file,format='JPEG',quality=82); file.seek(0)
        with Image.open(file) as src:
            result=detect(src)
        self.assertNotIn('moving',result['observed'])
        self.assertEqual(result['movingName'],'九三')
        with self.assertRaises(ValueError): detect(self.chart(row,5))
        with self.assertRaises(ValueError): detect(Image.new('RGB',(500,300),'white'))
        with self.assertRaises(ValueError): detect(im.crop((0,0,500,180)))
        two=Image.new('RGB',(500,560),'white'); two.paste(im); two.paste(im,(0,280))
        with self.assertRaises(ValueError): detect(two)


if __name__=='__main__':
    unittest.main()
