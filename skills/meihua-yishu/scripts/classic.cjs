'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

// Pin the entire checked edition: even a valid JSON file can contain swapped lines.
const digest = '72c79933934bf463251ff89731eebb75ac7e7dd412f3a10666c041d618d5d27d';
let edition;
function load() {
  const file = 'references/data/zhouyi.json';
  let raw;
  try {
    raw = fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replaceAll('\r\n', '\n');
  } catch (cause) {
    throw new Error(`《周易》资料缺失或读取失败：${file}。请检查技能包。`, { cause });
  }
  if (createHash('sha256').update(raw).digest('hex') !== digest) {
    throw new Error(`《周易》资料校验失败：${file} 损坏或版本不符。请恢复同版文件。`);
  }
  return JSON.parse(raw);
}

function verse(number, movingLine) {
  if (!Number.isInteger(number) || number < 1 || number > 64) {
    throw new RangeError('文王卦序应为 1 至 64 的整数。');
  }
  if (!Number.isInteger(movingLine) || movingLine < 1 || movingLine > 6) {
    throw new RangeError('动爻应为 1 至 6 的整数，自下而上。');
  }
  edition ??= load();
  const { hexagrams, source, repository, revision, license, licenseUrl } = edition;
  const { lines, extra, ...hexagram } = hexagrams[number - 1];
  const filename = `KR1a0001_${String(number).padStart(3, '0')}.txt`;
  return {
    ...hexagram,
    line: { ...lines[movingLine - 1] },
    ...(extra && { extra: { ...extra } }),
    source, url: `${repository}/blob/${revision}/${filename}`, license, licenseUrl
  };
}

module.exports = { verse };
