'use strict';
// Regenerate the public chart table using only the distributed skill.
const fs = require('node:fs');
const path = require('node:path');
const E = require('../skills/meihua-yishu/scripts/engine.cjs');
const { relations } = require('../skills/meihua-yishu/scripts/knowledge.cjs');

function table() {
  const result = ['上卦数,下卦数,动爻,本卦序,本卦,互卦,变卦,错卦,综卦,取互自,自下爻序,体位,体,用,体用,互上对原体,互下对原体,变上对原体,变下对原体'];
  for (let u=1; u<=8; u++) for (let l=1; l<=8; l++) for (let m=1; m<=6; m++) {
    const c = E.structure(u,l,m);
    const row = [u,l,m,c.base.number,c.base.name,c.mutual.name,c.changed.name,c.opposite.name,c.reversed.name,
      c.mutualSource === 'base' ? '本卦' : '变卦', c.base.lines.map(x => x ? '阳' : '阴').join(''),
      c.tiPosition === 'upper' ? '上' : '下', c.ti.name+c.ti.element,c.yong.name+c.yong.element,
      c.relation,...relations(c).map(r => r.relationToOriginalBody)];
    result.push(row.join(','));
  }
  return result.join('\n') + '\n';
}
if (require.main === module) {
  const output = path.resolve(__dirname, '../skills/meihua-yishu/references/data/charts.csv');
  fs.writeFileSync(output,table(),'utf8');
  console.log('已生成 384 组卦盘。');
}
module.exports = { table };
