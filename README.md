<p align="center">
  <img width="80" height="80" src="skills/meihua-yishu/assets/plum.svg" alt="梅间">
</p>
<h1 align="center">梅间 · 梅花易数 Agent Skill</h1>
<p align="center">报三个数，或写一个字。看懂五卦，带着原卦追问。</p>
<p align="center">
  <a href="#快速安装">快速安装</a>　·　
  <a href="https://github.com/jieketang726-create/meihua-yishu-skill/releases/latest/download/meihua-yishu.zip">下载 Skill</a>　·　
  <a href="https://github.com/jieketang726-create/meihua-yishu-skill/releases/latest/download/meijian-reader.html">离线读本</a>　·　
  <a href="skills/meihua-yishu/references/preface.md">梅间序</a>　·　
  <a href="LICENSE">MITNC-1.0</a>
</p>

**梅间**让 AI 助手按梅花易数排盘，结合你所问的时间、地点和实际条件，逐卦解释判断依据。你可以先问一件小事，追问条件变了会怎样，等结果出来再一起复盘。已有卦盘也能直接读。

*Meijian is a Chinese-language I Ching (Meihua Yishu) skill for AI agents. It draws five hexagrams, explains the changing line and lets you revisit the same reading. Includes a local reference library.*

## 快速安装

**用 Codex**　复制这句话到对话框，安装后重新加载技能或打开新对话。

```text
请用 $skill-installer 安装 https://github.com/jieketang726-create/meihua-yishu-skill/tree/v4.1.0/skills/meihua-yishu
```

**用命令行**　在目标项目目录执行下面一行。使用 [skills CLI](https://github.com/vercel-labs/skills) 安装到当前项目，按需将 `codex` 换成 `cursor` 或 `opencode`。

```sh
npx skills add jieketang726-create/meihua-yishu-skill --skill meihua-yishu -a codex
```

完整分析需要助手能运行 Node.js 22+。也可[手动安装与校验](#安装到-codex)，或下载上方的中文离线读本，用浏览器查卦和练习。

## 第一次问卦

> 用梅间起卦，我报 4、5、6。今晚下班坐地铁，中途换乘一次，两段都能一上车就坐到吗？请画出五卦，逐段说明依据。

假设报数时是北京时间 17 点半（酉时取 10），4 + 5 + 6 + 10 = 25，除六余一，初九动。换个时辰可能会变。想复现下图，直接告诉助手 **“用梅间看雷火丰初九动，沿用原盘”**，这样任何时间都能对照。

![梅间五卦图。本卦雷火丰，初九动，变雷山小过，朱色标出本变差异。](docs/five-hexagrams.svg)

**为什么同样是人多，结论可能不同？** 丰有盛多之象，却不能单凭这一点断定没座。车厢里还有几个空位时，队首和队尾的机会不同。换乘后是否愿意等下一班，又会改变第二段的判断。可以接着问“沿用原卦，如果只改成排在队尾，哪些依据要改？”

[更多问法](#对话示例)　·　[五卦读法](#五卦图与辨物)　·　[知识库目录](#资料与覆盖范围)　·　[使用规则](skills/meihua-yishu/SKILL.md)　·　[384 盘对照表](skills/meihua-yishu/references/data/charts.csv)　·　[发布记录](CHANGELOG.md)

供传统文化学习和复盘。卦象不能保证未来结果，重要决定请以可核实的事实和专业意见为准。

**已经起好卦？** 可以把截图和问题发给支持看图的助手。 梅间先核对图上的本卦、动爻和变卦，不用画面里的报数重新起卦。没有截图也可以打字，例如“巽为风九三动，变风水涣，只看一志愿拟录取”。还没起卦？仍然只需报三个正整数或一个汉字。

## 4.1「知几」

**如果还不知道结果，眼前哪一处变化能让你改判？**

《节》初九和九二都写“不出”，一处说知通塞，一处说失时。入口还没开时，等一等并不耽搁。若已经开放，剩下的时间只够办一次，再等就可能错过。梅间会把这样的分辨放到当下所问，解释哪项条件在变化、谁能行动、什么仍无从知道。

- [知几选读](skills/meihua-yishu/references/zhiji.md)含《周易》34 条和《阴符经集释》16 条，配 8 条卦德、64 卦对照、384 条自拟爻位辨读。按需查阅，有原文短引、语境、应用、边界与转写稿定位。未附现代译注全文。
- 保留原有的三数或一字、动爻加时、体用、五卦和复盘。李峰本仍是梅花取法的主参考。《周易》帮助读象与变化，《阴符经集释》帮助检查观察和取舍。不能据选读另起一卦或保证预测准确。
- 直接问 **“教我读丰初九。‘旬’一定是十天吗？”** 或 **“结合两本书讲讲什么是知几，怎样分辨有用的外应？”** 查书不需要报数。想试解读，可以给一张已有卦盘和一个现实问题。

[下载 Skill](https://github.com/jieketang726-create/meihua-yishu-skill/releases/download/v4.1.0/meihua-yishu.zip)　·　[下载中文离线读本](https://github.com/jieketang726-create/meihua-yishu-skill/releases/download/v4.1.0/meijian-reader.html)　·　[查看 4.1.0 发布说明](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v4.1.0)

用浏览器打开下载的 HTML 即可阅读。点选“知几选读”对照两书，也能从本卦动爻进入相关条目。用“问心练习”切换同一盘的两个条件，或在“卦例练习”中试断后揭开书载反馈。草稿只在本页保留，刷新即清空。

## 4.0「问心」

> 心有所问，数有所定，象有所见，理有所辨，境有所限，行有所变，事有所验。

“人多”能不能直接断成没座位？如果车里还有几个空座，排在前面和排在后面，判断就有区别。换乘后还得再看一次。4.0 会把用户所说的现场条件、行动选择和核验标准带入解读。见[问心详例与判断方法](skills/meihua-yishu/references/wenxin.md)。

| 同一张卦，只换一项条件 | 回答时要讲清什么 |
| --- | --- |
| 排队靠前或靠后 | 空位能否轮到本人，哪些条件还不知道 |
| 每段都坐到或至少一段坐到 | 两次上车分开核对，给出整趟的判断 |
| 不愿意等或愿意多等一班 | 前者排除换班，后者只多一个选择 |
| 先到一笔或全额到账 | 获评、通知、打款、实际入账和金额分别判断 |
| 上车就坐到或途中才坐到 | 区别开头的机会和后面的变化 |

可以直接试“雷火丰初九动。站台人多，车里还有几个空座，我排在队首，上车就能坐到吗？”接着问“沿原卦，只把排队位置换到队尾，哪一点要改？”用户明确要直断时不补问，仍会解释依据。

### 对读示例

> $meihua-yishu 雷火丰初九动，换乘一次，两段都能一上车就有座吗？讲讲五卦各自的意思，哪一点可能改变判断？

先给判断和五卦图，再把本、互、变、错、综逐一放回这次所问。丰有盛多之象，大过提醒看压力落在哪里，涣可以反过来检查人流是否分散。能不能坐下，还要看上车次序、换乘时段和实际选择。错综不重复算证据。参看[完整对读示例](skills/meihua-yishu/references/readers.md)。

> $meihua-yishu 教我看水地比六二动。为什么同样变坎为水，一次讲轮胎，另一次讲堵车？

《六十四卦经解》与《六爻梅花易卦例精解》的知识已整理进技能文件。下载后离线可读 64 卦、384 条爻意、64 个意象练习和 142 则学习例。例 69 残，70、71 缺页，均保留说明。其中 72 例可核对单动的本变，第四章 32 例另列为六爻对照。书中案例是记载，不能据此计算预测准确率。新版未改变起卦和梅花体用规则。

## 3.6.1 默认展示判断依据

> $meihua-yishu 水地比六二动。公园里现在只是天阴，接下来两小时会下雨吗？雨会很大吗？只押一个结果。

先回答所问，展示五卦图，再解释事发时地、书中取象、动爻改变的条件、相反线索和取舍。雨势和持续时间分别说明。补充事实或追问时，沿原卦交代哪一项需要改判。见[天时、人物与乘车示例](skills/meihua-yishu/references/interpretation.md)。

“直断”跳过补问。“只押一个”仍说明依据。只有明确要求“只要结论”“不用解释”时才省去解读。命令行 `--brief` 和 `--compact` 控制助手收到的资料量。用户看到的解读形式以本轮原话为准。

缺少日期的截图可用 `--clock-only 09:20` 标注已核实的原盘北京时间。保留原爻，不借今天的日期推断月令。结构化输出中的 `reading.explanation` 供助手核对依据与适用条件，最终表述由助手完成。

## 3.6.0 把卦放回现场

> $meihua-yishu 离为火九四动，出门去健身。只算出楼后遇到的第一个人。户外只有 3℃，猜人物和上衣，为什么？

> 沿原卦换个条件。进有暖气的训练区后才算，只看第一位正在运动的人，你会改变哪一项？

相同的离象，人物与衣色仍各查各的依据。低温街上先看保暖外层，暖房运动中更像轻便上衣。去健身是问者的安排，路人未必也去。只认第一眼可见的衣服，揭晓后逐项核对。详见[相遇场景对照](skills/meihua-yishu/references/interpretation.md)和[时间、地点与现场条件](skills/meihua-yishu/references/event.md)。

- 原起卦时间、提问时间、事件当地时间分别保留。“等一下”不补具体时刻，“半小时后”与“半小时内”分开处理。跨地时使用所问地点的条件。
- 已知事实用来排除冲突，常识帮助比较，其余由助手结合卦象推理。补充情况只修正受影响的部分。程序不自动定位或联网取天气。
- 三数和一字加时、五卦、体用和原盘复核沿用原算法。原先的复盘记录可继续使用。

## 用人物与衣色测试详解

同一张卦可以问好几项。人物、衣色和款式都要讲清各自的根据。追问可直接说“沿原卦说明哪一点最难定”。

> $meihua-yishu 离为火九四动。做一次射覆，猜人物与上衣颜色。为什么这样选？哪一项最难确定？

人物按类属看，衣着先查卦应。衣物栏若只提丝料，就不能用这一条指定衣色。看[人物衣色与地铁找座两则详读](skills/meihua-yishu/references/interpretation.md)。

## 同一盘怎样随问题变化

> $meihua-yishu 雷泽归妹初九动，我这班地铁一上车就有座吗？如果途中能坐一段也算呢？

**问上车那一刻，我看多半要先站。问途中有没有机会，我偏向能坐到。** 本用兑金克震木，刚上车时空位不容易轮到你。初爻动后，兑变坎，水转而生木，像是中途有人下车后才有机会。若换了车，下一班的座位就另算。

这是一个读盘示例。使用时助手会展示原盘的五卦图。具体乘客起身只是情境推测。

- **核盘**　三数和一字沿用原有加时法，体互、用互均对原体。问事时限、现场位置和追问不改原卦。
- **查法**　以李峰注解本为主，按所问选用 44 条篇章读法、412 栏类象、八卦作用来源和 64 卦取象。另有 21 类现代问题的应用提示。字诀收进附录。
- **对例**　[48 条判断过程](skills/meihua-yishu/references/data/reading-cases.tsv)区分当时条件、原断、后续记载和误判原因。日常只提示能借鉴的辨别方法。旧本残文只供定位。
- **推断**　助手按实际条件自主取象。重点解释最关键的变化和最容易误判的另一种可能。见[从同一盘读出三种区别](skills/meihua-yishu/references/interpretation.md)。

## 原有专题与对例

**同一个“拿到”，问的是哪一步？** 问奖学金能否评上，先看选拔。已经获评，问这个月能不能收到钱，就要看打款和到账。这一版按用户的问题取用[专题与书例](skills/meihua-yishu/references/study.md)，没有同题故事也可以按实际条件推理。

- **随卦查书**　[41 个专题](skills/meihua-yishu/references/data/practice.json)覆盖全部 108 条解读提示。日常问事时，程序根据当前盘面和所问步骤选择适用的方法。助手结合这张盘、你的已知情况和反向线索自行判断。可以让助手用 `learn` 进一步查阅书例和练习。
- **九种资料对读**　以海南出版社李峰注解本为重点，整理 190 条知识、8 组类象和 95 个书例。技能包内即可查阅，无需原书或额外数据库。
- **一问只用一套取法**　上下互都对原体，巳午月按火制金、生土。问交易以成交迟速为准，开售即成与补货后买到分开判断。流派差异仅在明确查书时说明。
- **核盘有依据**　66 个书例可以复核单动盘，另外 29 个保留静卦、缺项、多变或冲突说明。三数、一字的加时规则与五卦算法保持不变。

> $meihua-yishu 对照一下恒之大过和恒之解这两个问天气的例子，为什么同为恒卦，断法不同？

> $meihua-yishu 泽火革初九动，问这次合作。从体互、用互看，过程中哪一环我能把握？

### 安装后，助手能读到什么？

完整安装后，助手可以在本机运行排卦程序，按问题查阅整理好的知识、类象、卦例和来源。比如问“这个月奖学金能到账吗”，会取出有关实际入账和时限的提示。问“我能评上吗”则改查选拔条件。同一卦照常复用。

9 种资料的 1,814 条正文留在原始资料库。随包有 190 条摘要、8 组类象和 95 个书例，基础库共 293 项，另有本次扩展的查表与读书笔记。资料均附来源位置。安装不会训练模型，换个会话依旧可以从文件里查阅。请安装完整目录，只复制 `SKILL.md` 会缺少程序和知识库。

| 用法 | Agent 能读到的内容 |
|---|---|
| 问心练习 | 用 `learn wenxin` 查看五组条件对照。解卦时结合 `reading.wenxin`、`event.ride` 或 `event.payoutTarget` 与用户原话核对 |
| 五卦对读 | 解卦时看 `reading.learning`。查经文与知识用 `guide 雷火丰 初九`，查同盘用 `examples 水地比之坎为水` |
| 分批学新增读本 | 用 `learn JJ1` 到 `learn JJ16` 读卦爻，用 `learn GL1` 到 `learn GL15` 读卦例。仅含整理内容，未附两本易读版全文 |
| 直接问卦 | 自动选取一个主专题，联系当前盘面，必要时再补一项检查。另有至多 4 条知识提示、1 个书例的用法及相应类象。历史结果与练习答案不参与新卦判定 |
| 按主题学 | 用 `learn payment` 等命令查方法、两则对照书例和一道新情境练习，核实哪一项条件会改变判断 |
| 查本次扩展 | 用 `book LF:149`、`xiang 兑 信音`、`xiang 泽水困`、`lookup J34` 或 `cases 误断` 看出处和误断 |
| 通读基础库 | 用 `learn 1` 到 `learn 30` 依次读取，每批最多 10 项。通过编号核对进度。实际能同时读多少取决于助手的上下文长度 |

> $meihua-yishu 教我用书中的方法区分“能评上奖学金”和“钱能到账”。先讲一个例子，再换道题让我试一下。

> $meihua-yishu 请查随包资料，比较 LF-C29、LF-C30 两例的动爻、变卦和天气条件。没有原文的地方只用摘要。

## 五卦图与辨物

[查看五卦图示例](docs/five-hexagrams.svg)

首次排盘和核对原盘时，助手会在对话里展示五列六爻图。**从下往上数，左边箭头指本卦动爻。** 图中初九由阳变阴，对比本卦和变卦最下一行就能看清。后续追问沿用这张盘。

- **[看整体、辨细节](skills/meihua-yishu/references/imagery.md)**　先看上下轮廓、连断和动处开合，再联系形状、材质、动作、功能和场景。若几种解释都像，找出最能区别它们的那一点，给出首选。
- **分清所问**　“猜盒子里是什么”看形态和用途，“丢的东西在哪里”看优先搜寻处，“今天能找回吗”才看过程和结果。射覆不向用户打听谜底。天时仍看本互变六象。
- **[条件和时限](skills/meihua-yishu/references/event.md)**　核对用户排除的结果、目标地点、乘车范围、雨况和具体期限。遇到酒驾、疲劳驾驶、涉水、用药等问题，优先提示现实安全措施。
- **[分项复盘](skills/meihua-yishu/references/review.md)**　猜错物品，仍可以核对之前猜过的颜色或构造。各项分开记，不能用细节替换主判断。默认只在对话里复盘，不自动保存个人记录。

### 给 Agent 开发者

在技能目录运行下列命令。第一条显示等宽爻图，第二条把可缩放的 SVG 写到标准输出，第三条提供逐行数据和辨物提示。Python 备用排盘也支持 `--diagram`。

```sh
node scripts/meihua.cjs existing 雷火丰 初九 --diagram
node scripts/meihua.cjs existing 雷火丰 初九 --svg
node scripts/meihua.cjs existing 雷火丰 初九 --intent identify --json --compact
node scripts/meihua.cjs study --details
node scripts/meihua.cjs learn
node scripts/meihua.cjs learn zhiji
node scripts/meihua.cjs lookup YF-08
node scripts/meihua.cjs guide 丰 初九
node scripts/meihua.cjs learn wenxin
node scripts/meihua.cjs learn payment
node scripts/meihua.cjs learn 1 --json
node scripts/meihua.cjs lookup LF:134
node scripts/meihua.cjs case LF-C03
```

`visual.rows` 从上往下排列，每行的 `bits` 按本、互、变、错、综读取，1 为阳，0 为阴。`chart.base.lines` 仍从初爻往上。原有 Markdown `table` 保留。辨物和定位使用 `reading.imagery`，这两类问题的 `ruling` 和 `detail` 留空。自动识别覆盖部分中文表达，助手按原意核对，必要时明确指定目标。

## 原盘与资料

> **例：** 图中写着“雷火丰，初九动，雷山小过”，同时还显示一串起卦数字。梅间锁定初九，只用本变两列核实，不再按自己的公式把初九改成别的爻。原时间缺失时照常读盘，不拿手机当前时间代替。

- [看图核盘](skills/meihua-yishu/references/existing.md)：视觉助手读图，可选本地五列爻画检测。支持卦名、上下卦、六爻、动爻或本变反推。资料有冲突会指出是哪一处，不偷偷换盘。
- [卦爻辞](skills/meihua-yishu/references/classic.md)：按文王卦序查本卦动爻，附彖传、大小象和底本链接。乾坤另列用九、用六。
- [旺衰与应期](skills/meihua-yishu/references/strength.md)：月令五态、已核日支、同党、泄耗、制化和通关分开分析。按实际事件的时段核对主证与反证，避免把卦数直接换算成天数。
- [七组实用专题](skills/meihua-yishu/references/domains.md)：升学、考公、求职、感情、比赛、择校、择业。例如区分初试过线、进入复试、一志愿拟录取和调剂，不把“一志愿”当成“第一轮”。
- [自愿复盘](skills/meihua-yishu/references/review.md)：继续使用 2.0 原有数据库，支持原盘输入与两条原判的只读比较。不会自动保存截图、卦记或私人反馈。

[4.1.0 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v4.1.0)　·　[4.0.0 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v4.0.0)　·　[3.6.1 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v3.6.1)　·　[3.5.1 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v3.5.1)　·　[3.4 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v3.4.0)　·　[3.2 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v3.2.0)　·　[3.0 发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v3.0.0)　·　[第二版发布页](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v2.0.0)　·　[第一版存档](https://github.com/jieketang726-create/meihua-yishu-skill/releases/tag/v1.0.0)　·　[取象和断语示例](skills/meihua-yishu/references/judgment.md)

## 安装到 Codex

下载 [4.1.0 技能包](https://github.com/jieketang726-create/meihua-yishu-skill/releases/download/v4.1.0/meihua-yishu.zip)和 [SHA-256 校验文件](https://github.com/jieketang726-create/meihua-yishu-skill/releases/download/v4.1.0/SHA256SUMS)。也可直接使用仓库里的整个 `skills/meihua-yishu` 目录，或在仓库根目录执行 `python -B -X utf8 tools/pack.py` 生成 `dist/meihua-yishu.zip`。解压后把完整目录放入技能位置。升级前备份本地改动，无需迁移原复盘库。重新加载技能或打开新对话，在技能目录运行 `node scripts/meihua.cjs --version` 应显示 `4.1.0`。

## 对话示例

> $meihua-yishu 来玩射覆。雷火丰初九动，猜猜我手里拿着什么？

> $meihua-yishu 请直接看这张截图，按原盘解卦，不要重起。我问的是能否进复试，不是最终录取。

> $meihua-yishu 我报 6、3、5，今晚开售第一轮能抢到那条裙子吗？

> $meihua-yishu 我报一个“梅”字。这周提交的申请能在周五前批下来吗？

手动安装也可下载 GitHub [最新公开版](https://github.com/jieketang726-create/meihua-yishu-skill/releases/latest/download/meihua-yishu.zip)，把解压出的 `meihua-yishu` 放到 `~/.codex/skills/` 或自定义的 `CODEX_HOME/skills/` 中。Windows 默认位置是 `%USERPROFILE%\.codex\skills\`。其他支持本地 Agent Skills 的助手可将同一文件夹放进对应技能目录。确认入口位于 `meihua-yishu/SKILL.md`。

完整分析、随卦查书和专题学习使用 Node.js 22+，备用排盘、检索自备书页与自愿复盘使用 Python 3.10+，核心只用标准库。能看图的助手直接读图即可；可选的本地爻画检测另需 Pillow，仅支持浅底横排「本互变错综」五列图，不做文字 OCR。其他版式由助手看图或按原盘文字核对。当前只论单动爻。没有命令执行能力时可按[手算与查表](skills/meihua-yishu/references/method.md)复核。运行时脚本不联网；图片和对话仍适用所用助手的隐私设置。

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

先认清用户真正要判断的结果。问“收到面试回信吗”与问“能被录取吗”适用的条件不同。候补转正要看能否拿到名额，账号解封要区分恢复使用和长期稳定。问进展又缺少专例时，按体用、过程和后段变化推演，结合用户已经确认的事实。助手可在对话里补问，不能捏造案例、库存、隐私或概率。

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
| [知几选读](skills/meihua-yishu/references/data/zhiji.json) | 周易与阴符经集释选读另计。卦、爻与旧有经传按盘对应，不能合计成更多古例或证据 |
| [卦义与六爻](skills/meihua-yishu/references/data/readers.tsv) | 分卦整理卦义、现实分辨、意象练习、六条爻意及 PDF 位置 |
| [新编例读](skills/meihua-yishu/references/data/examples.tsv) | 按原例号保留读法、反馈和限制。缺页不补，六爻合参不入梅花定断 |
| [篇章读法](skills/meihua-yishu/references/data/lifeng-guides.tsv)与[通读笔记](skills/meihua-yishu/references/data/lifeng-reading.tsv) | 44 条读法和 91 组段落笔记。主本 323 条扫描记录均有段落索引，含卷首与附页。未逐字校勘 |
| [八卦取象](skills/meihua-yishu/references/data/lifeng-trigrams.tsv)与[类象分栏](skills/meihua-yishu/references/data/lifeng-images.tsv) | 卷一类属 216 栏，卷三卦应 196 栏。按题查寻物、射色、声音、器用等内容 |
| [六十四卦辨义](skills/meihua-yishu/references/data/hexagram-sense.tsv)与[所问事项](skills/meihua-yishu/references/data/reading-topics.tsv) | 64 卦各有取象与相反条件。21 类问题各给出 8 个现代类比 |
| [判断过程与核验](skills/meihua-yishu/references/data/reading-cases.tsv) | 38 条以李峰本为首要来源，10 条以其他版本为首要来源。与原有书例有重叠，不能合计为独立样本 |
| [九种资料](skills/meihua-yishu/references/data/editions.json)与[知识条目](skills/meihua-yishu/references/data/study.json) | 李峰本 125 条，另有 65 条补充与对读，其中共 108 条可提示解读。另列八卦类象 |
| [解读专题与练习](skills/meihua-yishu/references/data/practice.json) | 41 个专题按现有条目编写，附来源编号、对例和练习。未重复计入 293 项 |
| [书例与复核](skills/meihua-yishu/references/data/examples.json) | 共 95 个，含下方三个古例在李峰本的对应记载，同一故事不重复计证 |
| [书目](skills/meihua-yishu/references/data/sources.json)与[页码](skills/meihua-yishu/references/data/locators.json) | 18 份书目记录，按文件和分册区分。79 条页段定位，含纸书与 PDF 页码 |
| [整理摘要](skills/meihua-yishu/references/data/rules.json) | 58 条，43 条按计算和专题选取，1 条仅作拆字补充，其他保留为对照、说明或待核 |
| [现代情境](skills/meihua-yishu/references/data/scenes.json) | 10 类场景、80 项类比候选、错综对照和适用限制 |
| [专题类象](skills/meihua-yishu/references/data/domains.json) | 另有 7 组专题、56 项现代类比，按具体步骤核对 |
| [《周易》经传](skills/meihua-yishu/references/data/zhouyi.json) | 64 卦辞、64 彖、64 大象、384 爻辞及小象；乾坤附辞另列 |
| [五卦对照表](skills/meihua-yishu/references/data/charts.csv) | 64 卦 × 6 个动爻，384 组五卦及原体关系 |
| [六十四卦取象提示](skills/meihua-yishu/references/data/hexagrams.tsv) | 每卦附一条联系实际问题的核对方向，由项目整理 |
| [一字分画表](skills/meihua-yishu/references/data/characters.tsv) | 82,676 个可分画字形。每个字的两部画数之和与本表全画数相符 |
| [古例](skills/meihua-yishu/references/data/cases.json)和[固定样例](skills/meihua-yishu/references/data/fixtures.json) | 3 个古例和 13 个三数、一字、时辰边界样例 |

新增资料和原有书目有交叉，按来源定位。旧版 58 条摘要中有 55 条曾由 Codex 比对页图，尚未经专家复核。书目录入不等于整部书已核读。原书扫描件、整库 OCR、第三方技能包与真实用户记录不随包分发。可按[核读指南](skills/meihua-yishu/references/research.md)连接自备的本地只读书页库。资料用于运行时查阅，没有训练模型权重。

## 开发者复算

普通用户在对话中提问即可。开发者可以在仓库根目录运行这些命令。`--at` 是原始北京时间，省略时仅新起卦使用当前时辰。原盘没有时间仍可解卦。

```sh
node skills/meihua-yishu/scripts/meihua.cjs existing 雷泽归妹 初九 --scene seat --window opening --brief --json
node skills/meihua-yishu/scripts/meihua.cjs xiang 乾 射色
node skills/meihua-yishu/scripts/meihua.cjs cases P17
node skills/meihua-yishu/scripts/meihua.cjs existing 雷火丰 初九 --changed 雷山小过 --source screenshot
node skills/meihua-yishu/scripts/meihua.cjs existing 巽为风 --changed 风水涣 --month-branch 子 --domain education --question '一志愿能拟录取吗' --json --compact
node skills/meihua-yishu/scripts/meihua.cjs character 梅 --at 2026-12-21T15:00 --topic planning
node skills/meihua-yishu/scripts/meihua.cjs numbers 6 3 5 --topic general --intent slot --json
python -X utf8 skills/meihua-yishu/scripts/cast.py character 梅 --at 2026-12-21T15:00
node skills/meihua-yishu/scripts/meihua.cjs numbers 6 3 5 --at 2026-12-21T09:00 --scene seat --window during --details
node skills/meihua-yishu/scripts/meihua.cjs existing 水地比 六二 --scene seat --path compare --direct
node skills/meihua-yishu/scripts/meihua.cjs existing 水地比 六二 --weather stop --rain-state prolonged --place 甲区 --question 明天会停雨吗 --asked-at 2026-06-30T23:30+08:00
node --test tests/*.test.cjs
python -B -X utf8 -m unittest discover -s tests
python -B -X utf8 tools/pack.py --with-reader
```

持有对应版本原压缩包的维护者可在本地运行 `python -B -X utf8 tools/check_study.py <原压缩包路径>`，按原始记录核对版本和定位。加 `--report 新核对表.md` 可生成按页查阅的本地报告，不含原文。该工具只读取指定的两份 JSONL，日常运行和打包均不需要原资料。

持有相同版本的《周易》《阴符经集释》两份转写稿，可用 `python -B -X utf8 tools/check_zhiji.py <两份文件所在目录>` 在本地复核短引和卦爻定位，脚本不复制原文。

技能版本为 `4.1.0`，新增专题资料使用 `meijian-study-v2`，原 58 条摘要更新为 `meijian-references-v3`，原起卦算法保留 `meijian-sancai-hour-v1`。另设原盘校验 `meijian-existing-v1`、阶段判断 `meijian-balance-v2`。用 `node tools/charts.cjs` 重新生成五卦表。按[第三方资料声明](skills/meihua-yishu/THIRD_PARTY.md)准备相同版本的字形数据后，可用 `python -X utf8 tools/build_characters.py IDS.TXT kTotalStrokes.txt` 重建分画表。[经传重建说明](skills/meihua-yishu/references/classic.md)列出固定提交和校验方法。发行包和校验文件写入 `dist/`。

测试验证计算一致性和资料选择，未验证现实预测准确率。涉及医疗、法律、投资和人身安全，请依据可靠的现实信息和专业意见。提交校勘建议时请附书名、版本、页码和分歧，勿上传整本出版物或含个人信息的卦记。

梅间独立实现排卦计算。早期曾对照 [muyen/meihua-yishu 的公开计算示例](https://github.com/muyen/meihua-yishu/tree/8a9a5e0f482dd225bfe4a1c52c2ae5546228607a) 研究取法差异，未打包其代码、提示词或注解。传统方法存在不同版本，详见[取法说明](skills/meihua-yishu/references/method.md)。

## 许可

独立的《周易》数字整理摘自 [Kanseki Repository / TLS](https://github.com/kanripo/KR1a0001/tree/8284adbf9e3435d713180e24f05bf75f8b7d1d96)，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享，不受项目代码的附加限制。字形资料及该底本的完整说明见[第三方声明](skills/meihua-yishu/THIRD_PARTY.md)。

本仓库的原创代码、文档与整理数据采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。该协议对 Anthropic 及协议界定的相关主体有明确排除条款，其他符合条件的使用者可依协议商用。再分发须保留声明和排除条款。书目所指原作及第三方资料的权利归各自权利人。完整条款以仓库内 LICENSE 为准。[协议原始来源](https://github.com/the-shop/mitnc)。
