# 《周易》原文查读

按**文王卦序和自下而上的动爻**查本卦。排盘用 `chart.base.number` 与 `chart.movingLine`，不是上卦数、下卦数，也不是变卦的同位爻。对照原文时先报卦名、爻名，分开经、传与今天的解读。原文只说明这一底本写了什么，不是新的起卦法或对实际结果的保证。

例如第 62 卦第二爻：

> 《周易》小過六二：過其祖，遇其妣。不及其君，遇其臣。无咎。
>
> 《象》曰：「不及其君」、臣不可過也。

## 查哪一栏

在技能目录离线查读，无须安装依赖或访问来源网站：

```sh
node -e "console.log(JSON.stringify(require('./scripts/classic.cjs').verse(62, 2), null, 2))"
```

[查询模块](../scripts/classic.cjs)的 `verse(number, movingLine)` 只接受整数 1–64、1–6。也可按 [经传表](data/zhouyi.json) 的 `hexagrams[number-1]`、`lines[movingLine-1]` 直接核查。爻名应与盘中 `movingName` 一致。

| 层次 | 查询结果 | 收录量 |
|---|---|---|
| 经 | `name` 题名、`statement` 卦辞，`line.name` 爻名、`line.text` 爻辞 | 64 卦、384 爻 |
| 传 | `tuan` 彖传、`image` 大象、`line.image` 对应小象 | 64、64、384 条 |
| 附辞及传 | `extra.name`、`extra.text`、`extra.image` | 仅乾用九、坤用六各一组，均非第七爻 |
| 出处 | `source` 底本、`url` 该卦固定版本链接、`license` 与 `licenseUrl` 数字整理许可 | 每次查询附带 |

脚本首次查读时核对整份数据的 SHA-256，成功后在进程内缓存。文件缺失、校验失败或卦爻越界会抛错；遇到这些情况，停用该引文，不凭记忆填空。小象是传文，项目的[取象提示](data/hexagrams.tsv)是现代整理，引用时都应与经文区分。

## 另读《周易》注本

4.1 的[知几选读](zhiji.md)另列《文言》《系辞》《说卦》《序卦》《杂卦》等学习材料，配合 64 卦和 384 条自拟辨读问题。用 `node scripts/meihua.cjs guide 丰 初九` 对照两种“旬”义，用 `lookup ZY-16` 查知几。转写稿行号属于另一份读本。下述底本、许可与摘要值仍专指 `zhouyi.json`。

## 版本、署名与异文

底本为 [Kanseki Repository（Kanripo）《周易（正文）》KR1a0001](https://github.com/kanripo/KR1a0001/tree/8284adbf9e3435d713180e24f05bf75f8b7d1d96)，文件头标 `BASEEDITION tls`，取 `KR1a0001_001.txt` 至 `KR1a0001_064.txt`。仅摘录上述经传，不收《文言》《繫辭》等其余篇章、现代译文或注解。未据纸本逐字校勘，不标作某一刻本的定本。

- 古籍原文属公有领域。数字整理：© [Kanseki Repository](https://www.kanripo.org/)；© [TLS Project（Thesaurus Linguae Sericae，漢學文典）](https://hxwd.org/)。梅间摘录、去排版标记并分卦分爻；独立数据文件按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享，不叠加项目代码许可的限制。再分发该整理须保留来源、署名、许可及修改说明，改编按相同许可共享。亦见[第三方声明](../THIRD_PARTY.md)。
- 繁体、古字、引号、句读照录，含「无／無」并存。题名与卦辞分栏，读时连看，如第 29 卦题「習坎」，第 52 卦合读「《艮》其背，不獲其身……」。第 4 卦作「童蒙來求我」，第 49 卦作「巳日乃孚」，勿据其他版本静默换字。底本可能存在异文或录入误差，要求比较版本时请另列所据原文。
- 去掉文件头、分段记号、空白及字段标签。乾卦的大小象原在同一段，按八个句末分列；[咸卦](https://github.com/kanripo/KR1a0001/blob/8284adbf9e3435d713180e24f05bf75f8b7d1d96/KR1a0001_031.txt#L32-L40)大象跨 `4a` 与 `5a`，合读至「君子以虛受人」。第 18、29、39 卦题旁另有括号卦符，依文件序、题名及上下卦核对，不取括注作卦序。

## 重建与核对（开发者）

从上面固定提交的 [ZIP](https://codeload.github.com/kanripo/KR1a0001/zip/8284adbf9e3435d713180e24f05bf75f8b7d1d96) 解压，在本项目仓库根目录运行。`SOURCE` 指向解压后直接包含 64 个文本的目录。`--check` 仅比较；去掉它会重写经传表。

```sh
python3 -B -X utf8 tools/build_zhouyi.py "$SOURCE" --check
node --test tests/classic.test.cjs
```

Python 3.10+ 工具先按 001–064 顺序拼接原始文件字节（UTF-8、LF、无额外分隔），再核对摘要、卦符、卦名、上下卦阴阳与各爻标签；测试另用排卦引擎穷举 384 组，检查字段、爻名、特殊分段及损坏处理。该核对验证提取和索引，不代替版本校勘。

- 64 个输入文件拼接 SHA-256：`d8374bc8d79bfdd8542765250057e2b6078b7004fbdac63665df5bc4ce90fa11`
- 输出 UTF-8/LF SHA-256：`72c79933934bf463251ff89731eebb75ac7e7dd412f3a10666c041d618d5d27d`
