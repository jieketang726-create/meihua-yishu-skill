# 第三方资料与权利说明

本技能的原创内容按 [MITNC-1.0](LICENSE) 分发。以下字形和笔画数据分别遵循原来源的条件。项目许可不改变第三方原有权利。

[一字分画表](references/data/characters.tsv) 使用了两类数据。此表只保留字、分法、两部笔画数与合计。分组约定和例外见[取法](references/method.md)。

- Andrew West 维护的 [BabelStone IDS](https://babelstone.co.uk/CJK/IDS.TXT)，采用 2025-06-27 的 Unicode 16.0 字形描述文件。来源文件头明确准许个人及商业用途，并放弃对数据呈现格式的版权主张。项目优先选 G 字形。输入文件 SHA-256 为 `cc2a0a97e6a51ed6ebe59870ef2af66e83f3c3c27387d79b4441bb2d791d78b1`。
- Unicode, Inc. 的 [Unihan kTotalStrokes](https://github.com/unicode-org/unicodetools/blob/main/unicodetools/data/ucd/17.0.0/Unihan/kTotalStrokes.txt)，Unicode 17.0.0。输入文件 SHA-256 为 `33b37518686bda5c320eabd83ae0d4651e3d5932915308aa7a85b54f312f1e56`。以下为该项目附带的 [Unicode-3.0 声明](https://github.com/unicode-org/unicodetools/blob/main/LICENSE)。

```text
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 2001-2024 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.

SPDX-License-Identifier: Unicode-3.0
```

## 《周易》经传

[经传表](references/data/zhouyi.json)摘自 [《周易（正文）》KR1a0001，TLS 底本，固定版本](https://github.com/kanripo/KR1a0001/tree/8284adbf9e3435d713180e24f05bf75f8b7d1d96)。古籍原文属公有领域。数字整理：© [Kanseki Repository](https://www.kanripo.org/)；© [TLS Project（Thesaurus Linguae Sericae）](https://hxwd.org/)。梅间摘录、去排版标记并分卦分爻，未收译文。该独立数据文件按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 共享，不适用项目 MITNC-1.0 的附加限制。再分发须保留署名、来源、许可及修改说明，改编按相同许可共享。详见[版本、异文与核对](references/classic.md)。

## 4.1 知几选读

[知几](references/zhiji.md)与[随包数据](references/data/zhiji.json)参阅《周易》（中华书局，2011 年 3 月）和《阴符经集释》（中国书店，2013 年 7 月）。据转写稿按章与行定位。古代经传、注语和注中引诗只列短引，去注号，题署按所据版本标识，未逐字校勘。术语标签与卦爻名用于检索。梅间另写语境说明、应用限制、卦德提示、逐爻问题与示例。未附整份转写、现代译注全文、扫描件或私人资料。

项目许可仅适用于梅间的原创部分。原作与现代整理版本的权利各归其权利人。另一份经传表仍单独遵守上节的数字整理许可。

## 梅花易数各本与案例

[九种文本清单](references/data/editions.json)和[核读说明](references/study.md)注明所用版本与定位单位。知识条目、类象提示与案例分析由项目重新组织和表述，卦名、动爻、原数等用于复核。未附现代注解全文、原书影像、整库识别文本或私人资料。原作与各版整理成果的权利仍属各自权利人。上述项目许可只适用于项目独立创作部分。

3.5 以海南出版社《梅花易数》李峰标点、注释本为主要参考。卷内定位沿用 AI 可读资料的扫描编号。另八种资料用于补充、核对和索引，参见[本盘解读与资料范围](references/interpretation.md)。场景类比、读法、案例复核均为重新整理的说明。六十四卦的取象提示注明参照李峰本或《周易》，不把现代例子归给古代作者。

## 4.0 补充读本

[五卦对读](references/readers.md)列出《六十四卦经解》和《六爻梅花易卦例精解》的定位方式。[卦爻读法](references/data/readers.tsv)、[卦例学习](references/data/examples.tsv)为梅间结合卦形、经义与事理独立编写的学习材料，区分书载情况和项目评述。书名、卦名、原例号与 PDF 页码供核查。新增读本不附现代注解原文、整篇案例、作者资料、私人联系方式、个人档案或扫描文件。原书、整理版本与自备文本的权利仍属各自权利人。项目许可不延伸至这些原始材料。经传原文仍按上面的独立底本及许可标注。
