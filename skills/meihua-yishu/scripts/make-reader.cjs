'use strict';
// Optional portable reading desk. It only consumes the checked, bundled notes.
const fs=require('node:fs');
const path=require('node:path');
const E=require('./engine.cjs');
const {resolveHex}=require('./existing.cjs');
const R=require('./readers.cjs');
function build() {
  const hexagrams=Array.from({length:64},(_,i)=>{
    const row=R.guide(i+1), h=resolveHex(i+1);
    if (row.missing.length) throw Error('缺少同版学习资料。');
    const panels=h.lines.map((_,j)=>{
      const c=E.structure(h.upper,h.lower,j+1);
      return {ids:['base','mutual','changed','opposite','reversed'].map(k=>c[k].number),
        body:c.ti.name+c.ti.element,use:c.yong.name+c.yong.element,relation:c.relation,
        mutualSource:c.mutualSource, side:c.tiPosition==='upper'?'下':'上'};
    });
    return {...row,draw:h.lines,panels};
  });
  const practice=require('./learning.cjs').learn('wenxin').entries;
  const model={version:E.SKILL_VERSION,hexagrams,examples:R.find(),practice,zhiji:require('./zhiji.cjs').library()};
  const text=JSON.stringify(model).replace(/</g,'\\u003c');
  const template=fs.readFileSync(path.join(__dirname,'../assets/reader.tpl'),'utf8').replace(/\r\n/g,'\n');
  if (template.split('<!--MODEL-->').length!==2) throw Error('读本模板无效。');
  return template.replace('<!--MODEL-->',()=>text);
}
if (require.main===module) {
  const target=process.argv[2];
  if (!target || process.argv.length!==3 || !target.toLowerCase().endsWith('.html')) {
    console.error('请指定一个新的 .html 文件路径，已有文件不会被覆盖。');
    process.exitCode=2;
  } else {
    try {
      fs.writeFileSync(target,build(),{flag:'wx'});
      console.log('已生成可直接打开的梅间离线读本。');
    } catch(e) {
      console.error(e.code==='EEXIST'?'目标已存在，请使用新文件名。':'生成失败，请检查技能包和输出目录。');
      process.exitCode=2;
    }
  }
}
module.exports={build};
