<p align="center">
  <img width="88" height="88" src="skills/meihua-yishu/assets/plum.svg" alt="梅间">
</p>
<h1 align="center">梅间 · 梅花易数 Skill 2.0</h1>
<p align="center">报三数或一字　·　加时排五卦　·　白话解读　·　古例复算</p>
<p align="center">
  <a href="https://github.com/jieketang726-create/meihua-yishu-skill/releases/latest/download/meihua-yishu.zip">下载技能包</a>　·　
  <a href="skills/meihua-yishu/SKILL.md">使用说明</a>　·　
  <a href="skills/meihua-yishu/references/data/charts.csv">384 盘对照表</a>　·　
  <a href="LICENSE">MITNC-1.0</a>
</p>

直接在 Agent 的对话里，报三个数或一个汉字，说出你想问的事。梅间用统一的规则排出本、互、变、错、综五卦，Agent 结合你的问题解释。信息够就直答，只有关键条件会改变判断时才追问。同一件事的后续追问沿用原卦。

## 第二版的变化

> “刚上车就有座吗？”和“路上能坐一段吗？”可以用同一盘回答，结论却可能不同。开头受制、后来才缓和的盘，问第一句偏难，换成第二句就有机会。

- **听清所求**。从行动、对象和时间范围区分首轮、全程、途中和最终结果。只有补充能影响判断时才问，一次一个，最多两轮。
- **按情境取象**。八卦类象配合 10 类常见场景。用动爻、上下互和变化的一侧核对过程，用错综检查相反条件和另一方的处境。没有同题古例也能按通则类推。
- **补充时令与应期**。离线估算节月，可指定已核月支或略去。交节附近留空，异文保留。体党、用党、泄耗和制化分别列明，按原问的时间尺度判断先后。
- **可选本地复盘**。经同意后封存原判，追加实况，分开看未反馈、迟到和部分达成。个人记录默认关闭。详见[复盘与隐私](skills/meihua-yishu/references/review.md)。

[第二版发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v2.0.0)　·　[第一版存档](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v1.0.0)　·　[取象和断语示例](skills/meihua-yishu/references/judgment.md)

## 安装到 Codex

在 Codex 里发送这一句。

```text
请用 $skill-installer 安装 https://github.com/jieketang726-create/meihua-yishu-skill/tree/v2.0.0/skills/meihua-yishu
```

安装完成后让 Codex 重新加载技能或打开新对话。已经在用第一版时先备份本地改动，再用第二版技能目录替换原目录。可在技能目录运行 `node scripts/meihua.cjs --version` 核对版本。

可以这样问。

> $meihua-yishu 我报 6、3、5，今晚开售第一轮能抢到那条裙子吗？

> $meihua-yishu 我报一个“梅”字。这周提交的申请能在周五前批下来吗？

手动安装可下载 [meihua-yishu.zip](https://github.com/jieketang726-create/meihua-yishu-skill/releases/latest/download/meihua-yishu.zip)，把解压出的 `meihua-yishu` 放到 `~/.codex/skills/` 或自定义的 `CODEX_HOME/skills/` 中。Windows 默认位置是 `%USERPROFILE%\.codex\skills\`。其他支持本地 Agent Skills 的助手可将同一文件夹放进对应技能目录。确认入口位于 `meihua-yishu/SKILL.md`。

完整的自动排盘、情境与时令提示使用 Node.js 22+。Python 3.10+ 支持备用排盘、查书与可选复盘。均只用标准库。没有命令执行能力的 Agent 可按照[手算和查表说明](skills/meihua-yishu/references/method.md)复核，需能读取随包资料及起卦时刻。无需登录梅间网站或额外开通模型 API。本地脚本不联网，普通起卦与追问不写个人记录。对话仍适用所用 Agent 的隐私设置。

## 示例 · 一个“梅”字

假定用户在北京时间 15:00 报字。梅字左 4 画、右 7 画，上震下艮。申时取 9，取爻总数为 4 + 7 + 9 = 20，除六余二，六二动。上震木为体，下艮土为用，体克用。

|  | 本卦 | 互卦 | 变卦 | 错卦 | 综卦 |
|:---:|:---:|:---:|:---:|:---:|:---:|
| 卦名 | 雷山小过 | 泽风大过 | 雷风恒 | 风泽中孚 | 雷山小过 |
| 上卦 | 震木 | 兑金 | 震木 | 巽木 | 震木 |
| 下卦 | 艮土 | 巽木 | 巽木 | 兑金 | 艮土 |

> **按这卦，周五前拿到批复偏难。** 本卦能推进，却有迟成的意味。互卦中兑金克震木，中途仍受制。到变卦巽震比和，后段才顺。这里要分清能办成和能按时办成。

如果接着说“只看能不能批，不要求周五”，就沿用原盘回答。

> **放宽期限，我偏向能批下来。** 之前不利的是时限，后段转顺的判断没有变。

上述为传统取象的演示。换一个时辰会改变取爻总数。实际审批以正式通知为准。

## 书里没有同题案例怎么办

先认清用户真正要判断的结果。问“收到面试回信吗”与问“能被录取吗”适用的条件不同。候补转正要看能否拿到名额，账号解封要区分恢复使用和长期稳定。缺少专例时，按体用、过程和后段变化推演，结合用户已经确认的事实。助手可在对话里补问，不能捏造案例、库存、隐私或概率。

- [直断与追问](skills/meihua-yishu/references/reading.md)说明什么时候给结论、什么时候追问。
- [处理陌生问题](skills/meihua-yishu/references/unseen.md)展示同一组卦象怎样回应不同诉求。
- [典籍与各家取法对照](skills/meihua-yishu/references/schools.md)列出实际核对的章节和分歧。

## 排卦约定

| 输入 | 上数 | 下数 | 取爻总数 |
|---|---|---|---|
| 报三个正整数 a、b、c | a | b+c | a+b+c+时辰数 |
| 报一个可分画汉字 | 第一部画数 | 第二部画数 | 全字画数+时辰数 |

上、下数各除八，取爻总数除六，余零取除数。北京时间子时为 1，依次至亥时为 12。时辰只加一次。三数分组由古书“三字占”的前一、后二移用，单字优先按左右分画，也支持上下和外内等扩展。两种方式统一加时是本版约定。简繁按输入字形分别查表，不能可靠拆分时换字或改报三数。

## 资料与覆盖范围

| 随包内容 | 用途 |
|---|---|
| [书目](skills/meihua-yishu/references/data/sources.json)与[页码](skills/meihua-yishu/references/data/locators.json) | 18 份书目记录，按文件和分册区分。79 条页段定位，含纸书与 PDF 页码 |
| [整理摘要](skills/meihua-yishu/references/data/rules.json) | 58 条，44 条按计算和专题选取，1 条仅作拆字补充，其他保留为对照、说明或待核 |
| [现代情境](skills/meihua-yishu/references/data/scenes.json) | 10 类场景、80 项类比候选、错综对照和适用限制 |
| [五卦对照表](skills/meihua-yishu/references/data/charts.csv) | 64 卦 × 6 个动爻，384 组五卦及原体关系 |
| [六十四卦取象提示](skills/meihua-yishu/references/data/hexagrams.tsv) | 每卦附一条联系实际问题的核对方向，由项目整理 |
| [一字分画表](skills/meihua-yishu/references/data/characters.tsv) | 82,676 个可分画字形。每个字的两部画数之和与本表全画数相符 |
| [古例](skills/meihua-yishu/references/data/cases.json)和[固定样例](skills/meihua-yishu/references/data/fixtures.json) | 3 个古例和 13 个三数、一字、时辰边界样例 |

55 条资料曾由 Codex 比对页图，尚未经专家复核。书目录入不等于整部书已核读。原书扫描件、整库 OCR、第三方技能包与真实用户记录不随包分发。可按[核读指南](skills/meihua-yishu/references/research.md)连接自备的本地只读书页库。资料用于运行时查阅，没有训练模型权重。

## 开发者复算

普通用户在对话中提问即可。开发者可以在仓库根目录运行这些命令。`--at` 用于指定原始北京时间，省略时自动取当前时辰。

```sh
node skills/meihua-yishu/scripts/meihua.cjs character 梅 --at 2026-12-21T15:00 --topic planning
node skills/meihua-yishu/scripts/meihua.cjs numbers 6 3 5 --topic general --intent slot --json
python -X utf8 skills/meihua-yishu/scripts/cast.py character 梅 --at 2026-12-21T15:00
node skills/meihua-yishu/scripts/meihua.cjs numbers 6 3 5 --at 2026-12-21T09:00 --scene seat --window during --details
node --test tests/skill.test.cjs tests/v2.test.cjs
python -B -X utf8 tests/test_corpus.py
python -B -X utf8 tests/test_review.py
```

技能版本为 `2.0.0`，资料版本为 `meijian-references-v2`，排盘算法保留 `meijian-sancai-hour-v1` 便于复算旧盘。用 `node tools/charts.cjs` 重新生成五卦表。按[第三方资料声明](skills/meihua-yishu/THIRD_PARTY.md)准备相同版本的字形数据后，可用 `python -X utf8 tools/build_characters.py IDS.TXT kTotalStrokes.txt` 重建分画表。用 `python -X utf8 tools/pack.py` 生成技能 ZIP 和 SHA-256 校验值。

测试验证计算一致性和资料选择，未验证现实预测准确率。涉及医疗、法律、投资和人身安全，请依据可靠的现实信息和专业意见。提交校勘建议时请附书名、版本、页码和分歧，勿上传整本出版物或含个人信息的卦记。

梅间独立实现排卦计算。早期曾对照 [muyen/meihua-yishu 的公开计算示例](https://github.com/muyen/meihua-yishu/tree/8a9a5e0f482dd225bfe4a1c52c2ae5546228607a) 研究取法差异，未打包其代码、提示词或注解。传统方法存在不同版本，详见[取法说明](skills/meihua-yishu/references/method.md)。

## 许可

本仓库的原创代码、文档与整理数据采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。该协议对 Anthropic 及协议界定的相关主体有明确排除条款，其他符合条件的使用者可依协议商用。再分发须保留声明和排除条款。书目所指原作及第三方资料的权利归各自权利人。完整条款以仓库内 LICENSE 为准。[协议原始来源](https://github.com/the-shop/mitnc)。
