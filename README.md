# Kstat v0.4.0

Kstat 是面向初学者的生物统计学互动教材。拖动散点看回归线怎样变化，反复抽样观察均值分布，再用公式速查、分步例题和专项练习检验自己能否独立解题。全程无需账号、在线 AI 或本地 R 环境。

## 选择使用方式

| 入口 | 怎么用 |
| --- | --- |
| [打开网页版](https://kstat-4q2.pages.dev/) | Mac 或 iPad 浏览器直接使用。iPad 还可通过 Safari 分享菜单添加到主屏幕，无需签名。 |
| [下载离线 HTML](https://github.com/kinkuaien/Kstat/releases/download/v0.4.0/Kstat.v0.4.0.html) | 在电脑上保存后用 Safari 或 Chrome 打开，无需安装，也无需首次联网。 |
| [下载 iPad 未签名 IPA](https://github.com/kinkuaien/Kstat/releases/download/v0.4.0/Kstat.v0.4.0.ipa) | 适用于 iPadOS 16 及以上的 arm64 iPad。普通设备需自行签名后安装，无法直接点击安装。 |

**公开版不含老师的课件原图和 PDF。** 保留 134 节互动教学、578 步图解、64 个红蓝重点验证、40 道课件编号例题、297 道随堂练习、26 段 R 示例和 739 页的页码索引。下载请看 [GitHub Releases](https://github.com/kinkuaien/Kstat/releases/tag/v0.4.0)，其中 Source code 是开发用源码。

## 第一次学，先看样本方差

为什么算样本方差时常常要除以 n−1？先在[第 2.9 节](https://kstat-4q2.pages.dev/#/C02-U09/5/step-1)拖一拖最后一株幼苗，看每株偏离平均高度多少。再试试下面三步。

1. [点选 16 种抽法](https://kstat-4q2.pages.dev/#/C02-U09/5/step-6)。用默认的 2、4、6、8 厘米组成一个小总体。每次等概率抽一株，放回后再抽一株。点对角线上的格子，想想这一对的离差平方和为什么是零。
2. [比较两种分母](https://kstat-4q2.pages.dev/#/C02-U09/5/step-7)。把 16 对结果都算进去，除以 1 的平均估计是 5 平方厘米，正好等于总体方差。除以 2 的平均估计只有 2.5 平方厘米。把每次抽取数调到 10，观察两个估计的差距怎么变。
3. [打开「再推一步」](https://kstat-4q2.pages.dev/#/C02-U09/5/why)。从任意样本量的情形推到 n−1。无偏说的是长期平均，下一次抽到的样本方差仍可能偏大或偏小。

![在第 2.9 节点选两次有放回抽样的组合，查看离差平方和与代入式](https://raw.githubusercontent.com/kinkuaien/Kstat/main/docs/guided.png)

<details>
<summary>先不看图，自己算一遍。三株苗高 3、5、7 厘米，把它们当作样本和当作整个总体，得到的方差分别是多少？</summary>

平均高度为 5 厘米。三株与平均值的差为 −2、0、2 厘米，平方和为 8 平方厘米。若三株是从同一总体独立抽取的样本，用 8 ÷ (3−1) 估计总体方差，得到 4 平方厘米。若只关心这三株组成的总体，直接计算 8 ÷ 3，约为 2.67 平方厘米。同一组数，分母取决于你要回答的问题。

</details>

### 红字、蓝字怎么学

在「重点复习」选一节，先看「跟着学」，再点「动手验证」。每次只改一个条件，先猜结果再动手。遇到困难可以看提示或示范，示范不计为独立完成。点「重点复习」里每节下方的问题，也能直接从「再推一步」学起。读完点「回到本步图表」，换个参数再算一次。

### 每章从一个问题开始

选中间一列先动手试，点右侧问题直接看推导。章节名下的数字按课程总结统计，同一节里多处标色只算一节。

| 章节与重点节数 | 动手验证 | 再推一步 |
| --- | --- | --- |
| 1　绪论<br>红字 1 节、蓝字 1 节 | [红字 · 校准一把尺](https://kstat-4q2.pages.dev/#/C01-U07/5/try) | [多量几次能抵消尺子的固定偏移吗？](https://kstat-4q2.pages.dev/#/C01-U07/5/why) |
| 2　描述性统计<br>红字 7 节 | [红字 · 找第 25 百分位数](https://kstat-4q2.pages.dev/#/C02-U06/5/try) | [同一组数据，为什么两种算法会给出不同结果？](https://kstat-4q2.pages.dev/#/C02-U06/5/why) |
| 3　概率与概率分布<br>红字 6 节、蓝字 2 节 | [红字 · 让右尾占 15% 到 17%](https://kstat-4q2.pages.dev/#/C03-U13/5/try) | [把株高换算成 z，右尾面积为什么不变？](https://kstat-4q2.pages.dev/#/C03-U13/5/why) |
| 4　抽样试验与抽样分布<br>红字 4 节 | [红字 · 把标准误降到 1 毫米](https://kstat-4q2.pages.dev/#/C04-U03/5/try) | [为什么四片叶的平均长度比单片叶长更稳定？](https://kstat-4q2.pages.dev/#/C04-U03/5/why) |
| 5　参数估计<br>红字 5 节 | [红字 · 把区间宽度减半](https://kstat-4q2.pages.dev/#/C05-U05/5/try) | [置信水平不变，样本量为什么要变成四倍？](https://kstat-4q2.pages.dev/#/C05-U05/5/why) |
| 6　假设检验的理论基础<br>红字 4 节、蓝字 3 节 | [蓝字 · 找到功效达 80% 的最少株数](https://kstat-4q2.pages.dev/#/C06-U08/5/try) | [知道想检出的增幅，怎样倒推需要测量的株数？](https://kstat-4q2.pages.dev/#/C06-U08/5/why) |
| 7　单样本的假设检验<br>红字 3 节、蓝字 1 节 | [红字 · 只改第二株苗高](https://kstat-4q2.pages.dev/#/C07-U02/5/try) | [第二株长得更高，检验平均苗高的 t 值怎么反而变小了？](https://kstat-4q2.pages.dev/#/C07-U02/5/why) |
| 8　双样本的假设检验<br>红字 1 节 | [红字 · 缩小一组数据的离差](https://kstat-4q2.pages.dev/#/C08-U01/5/try) | [离差缩小一半，方差为什么只剩四分之一？](https://kstat-4q2.pages.dev/#/C08-U01/5/why) |
| 9　方差分析<br>红字 5 节、蓝字 1 节 | [蓝字 · 改变 t 的正负，保持 F 不变](https://kstat-4q2.pages.dev/#/C09-U11/5/try) | [比较两个独立组时，在什么条件下 F 等于 t²？](https://kstat-4q2.pages.dev/#/C09-U11/5/why) |
| 10　回归分析<br>红字 2 节、蓝字 1 节 | [蓝字 · 用编号拟合一条直线](https://kstat-4q2.pages.dev/#/C10-U11/5/try) | [同一批苗，为什么改个品种编号就能改变斜率？](https://kstat-4q2.pages.dev/#/C10-U11/5/why) |
| 11　相关分析<br>红字 4 节 | [红字 · 让叶片长宽有关系但相关系数为零](https://kstat-4q2.pages.dev/#/C11-U02/5/try) | [Pearson 相关系数为什么一定在 −1 和 1 之间？](https://kstat-4q2.pages.dev/#/C11-U02/5/why) |
| 13　非参数检验<br>红字 6 节、蓝字 1 节 | [蓝字 · 找出配对中持平的观测](https://kstat-4q2.pages.dev/#/C13-U08/5/try) | [为什么不能把运动前后的两个中位数直接相减？](https://kstat-4q2.pages.dev/#/C13-U08/5/why) |
| 14　抽样调查与试验设计<br>红字 6 节 | [红字 · 让每列等频却破坏正交性](https://kstat-4q2.pages.dev/#/C14-U10/5/try) | [单列里各水平出现次数相等，为什么还要查两列的搭配？](https://kstat-4q2.pages.dev/#/C14-U10/5/why) |

学完可以做两道综合题，从[小麦株高如何测](https://kstat-4q2.pages.dev/#/SUM-U02/5/step-1)走到[两组数据如何比](https://kstat-4q2.pages.dev/#/SUM-U03/5/step-1)。第 12、15 章按课程总结列为自学，可在「课程说明」里试做起步演示。

想试试离开图表还能不能解题，可以做[六道换数据的自测](planning/pilot-guide.md#学完六节后合上图表试一试)。答案默认折叠，无需提交个人信息。

## 先试一道题

打开[第 3.13 节的株高例题](https://kstat-4q2.pages.dev/#/C03-U13/0/height)。植株平均高 20 厘米，方差为 4 平方厘米，超过 24 厘米的约占多少？

1. 点「右尾」看紫色区域，再点「标准化 z」。24 厘米换成了 2 个标准差，右尾概率仍约为 2.275%。
2. 在「中央 95%」和「±2σ」之间切换。前者两边各留 2.5%，后者两边各留约 2.275%。点「累积分布 F(x)」看相同概率怎样从纵轴读出。
3. [试做本节第 2 题](https://kstat-4q2.pages.dev/#/C03-U13/3/1)。提交后可以展开「回看考点」，检查标准化的分母应该用什么。

![Kstat 的株高例题，右侧可改变均值、标准差和两个界限](https://raw.githubusercontent.com/kinkuaien/Kstat/main/docs/height.png)

## 使用

1. 在左栏点章节名和小节。初次进入从「跟着学」开始，先看一个问题如何分步解决，再用「互动演示」自由试验。到「知识讲解」逐行查看公式及理由，点开符号提示，在「例题推演」先写草稿、逐步揭晓，最后独立完成「随堂练习」。有 R 示例时会多出「R 代码」。
2. 在「重点复习」选择红字、蓝字、淡字或正文标色。红蓝同为重点，默认合并显示。淡字留到后面复习，普通文字仍保留。标记按课程总结第 3–15 页对应到单元，正文中的红蓝词句另按原页定位。在「原课件」按页码查看关联讲解。
3. 用 ⌘ K 或 Ctrl K 打开「搜索课程」。在「全部」试试 `例8.9`、`C02-P026` 或 `cor.test`。在「公式速查」输入 `式2.13`、`σ` 或 `标准误`，展开公式和符号，再点「查看讲解」。公式编号来自关联的课件页，同一页可能包含多条推导。「找练习」支持按题干和单元名称查找，打开时隐藏上次答案。
4. 「我的学习」提供学习总览、错题、最近学习、收藏、笔记和编号例题。每节全答对会自动标为学完，手动标记学完不会增加答对题数。每道题按最新一次提交统计。
5. 例题草稿、分步解答进度、读到的讲解段落和未提交的练习都会保存在本机。在同一节切换到其他标签，回来时仍能接着操作图表。刷新或换节后「互动演示」恢复初始参数。「跟着学」会保留步骤、参数、自检选项、追问展开的行数和已通过的重点验证。自检与验证不改变随堂成绩。阅读时再次点「知识讲解」可回到开头。

### 复习和订正

从「我的学习」进入「专项练习」或选择某章，也可以在「重点复习」选好范围后点「练习所选范围」。每轮可选 5 题、10 题、20 题或全部，题数不足时取当前范围内的全部题目。

- **综合练习**优先安排待订正的题，再按不同章节和题型穿插新题，最后回顾较早答对的题。
- **待订正**只选最近一次答错的题。**曾经答错**还包括已经订正的题。**未作答**只选没有提交记录的题。
- 作答后可在题目下展开讲解和公式。关闭练习可稍后继续，结果页可单独重做这一轮的错题。同一设备只保存一轮，开始新一轮前会提示替换未完成的练习。
- 数值题支持小数、分数和全角数字。对能匹配的常见错答会额外提示检查哪一步。例如把样本方差当成标准差，会提醒核对单位和开平方。其他错答照常显示解法和参考答案。

### 升级和换设备

v0.4.0 可以直接读取 v0.2 和 v0.3 系列的学习记录。网页看到「课程更新已下载」后点击载入即可。进度分设备和浏览器保存在本地。换设备、更换离线文件、清除网站数据或重新签名安装前，在「学习设置」导出 JSON，再在新版导入并确认合并。

相同题目和草稿保留时间较新的记录，收藏和已学记录合并，不同笔记并存。两边都有专项练习时优先保留本机这一轮。备份包含个人笔记、草稿和答题情况，不含课件原页，请自行妥善保管。若网页提示其他窗口已保存进度，先导出本页记录，刷新后再合并。

### 几个上手的操作

- 在[中位数与极端值](https://kstat-4q2.pages.dev/#/C02-U05/0)把第六个数从 100 拖回 6。比较均值和中位数谁移动得更明显。
- 在[中心极限定理](https://kstat-4q2.pages.dev/#/C03-U16/0)切换每次样本量和抽样次数。前者改变标准误，后者让直方图更稳定。
- 在[假设检验](https://kstat-4q2.pages.dev/#/C06-U05/0)拖动紫线，核对拒绝域、P 值和结论。
- 在[四组回归数据](https://kstat-4q2.pages.dev/#/C10-U09/0)比较各组散点和拟合线。暂时去掉第四组第八个点，观察斜率为什么无法确定。
- 在[拉丁方设计](https://kstat-4q2.pages.dev/#/C14-U08/0)依次点两格交换处理，观察行列是否仍满足平衡条件。

### 离线和原页

网页版第一次联网加载，等左下显示「可离线学习」再断网。iPad 的 Safari 也可以从分享菜单添加到主屏幕，在主屏幕打开后确认离线状态。浏览器可能回收缓存，建议保留离线文件和学习记录备份。

公开下载的两个文件均可直接离线学习。网页的本地原页导入功能仅供另有匹配个人版文件的用户使用，公开 HTML 不含可导入的图片。文件仅在本机读取。

## 内容与核验范围

- 现有 14 份课件为 PDF。第 1–11、13、14 章和总结分成 134 节，为 739 个物理页和 79 组渐进展示保留索引。[课件索引](planning/course-map.json)记录原文件名、内容指纹、页脚、单元、题号和章节范围。第 12 章协方差分析、第 15 章 R 语言基础在总结中列为淡字自学。原目录没有这两章的独立课件，「课程说明」列出教材页码，提供同一起点比较和 R 向量两个自学演示。
- [课程内容](course/)包含 527 段讲解，其中 423 段有公式，共 1,247 条数学表达式。679 个物理页直接对应讲解，剩余 60 页均为封面或目录，保留页码索引。168 个带公式编号的物理页都有公式讲解。[标色索引](course/emphasis.json)定位 254 个有标色的页面。总结映射含 54 节红字、10 节蓝字、14 节淡字。正文 253 页的 495 处红蓝标注可直接跳到讲解。
- [分步模型](labs/guides/)覆盖全部 134 节，含 134 道换例自检和 26 张可点选的计算表。[步骤与讲解](course/guide-blocks.json)关联 578 步与 412 段讲解。[公式理由](course/reasons/)与 1,247 行原式按顺序对应。[再推一步](course/proofs.json)用 318 行推导回答 64 个重点追问。
- 每节一题示例，另有 [40 道课件编号例题](course/worked.json)共 184 步。297 道随堂题包含 184 道选择和 113 道数值题，其中 17 道需要读图或定位数值。[题目与讲解的对应关系](course/question-blocks.json)按题序记录每题所在单元的讲解段序号，从 1 开始。[数值题错答提示](course/number-hints.json)按单元与题号组织，包含 181 条提示。[16 条原页核对说明](planning/review.json)列出原页差异、计算条件和复算方法。保留老师原解，避免把待确认的说法作为唯一判题依据。
- [26 段 R 示例](course/r.json)展示输入、代码、核对过的输出和图解。随机示例区分固定种子和原页结果。R 代码可以复制到本机复现，学习端不执行任意 R 代码。所有数值练习另用 [独立 R 算式](verification/quiz.R)核对，测试不依赖在线计算服务。
- 自动检查能确认页码链路、公式排版、给定数据的计算及交互流程。教师对每个推导和补充解释的审定、新手学习效果及签名后的 iPad 真机体验仍需分开评估。

## 工程与构建

`app/` 管理导航、公式、离线状态、学习记录、原页与标色。`course/` 独立保存章节、例题、R 示例和计算参考表。`labs/` 提供 SVG 图形与 [统计计算](labs/stats.ts)。`ipad/` 用 SwiftUI 和 WKWebView 加载应用内同版网页。`bin/` 包含构建、课件转换、部署和打包脚本。`verification/` 保存可重跑的测试。技术来源和选型见 [复用记录](planning/reuse.md)，版本变化见 [更新日志](CHANGELOG.md)。

在项目根目录使用 Node.js 22.18 或更新版本。开发机使用 Node.js 26.7.0、TypeScript 7.1.2、esbuild 0.28.2。单独构建网站不需要原课件。

```sh
NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
npm run serve
```

本地预览地址为 [http://127.0.0.1:47892/](http://127.0.0.1:47892/)。保持构建目录 `dist/` 与私有 `outputs/` 分开。改动源数据或程序后，网页、离线文件和 iPad 应用应一起重建。

### 构建公开下载版

在装有 Xcode 和 iOS SDK 的 Mac 上执行 `npm run build:public`，输出位于 `outputs/public/Kstat v0.4.0/`。只分发通过检查的 HTML 和 IPA。不要上传个人构建产物、原课件或本机缓存。

### 个人版原页与 iPad（仅限本机）

本机已有 `.local/reader/content.b64` 时可直接运行 `npm run build:ios`。从源码压缩包开始时，先执行 `npm run restore:slides -- "/本机路径/Kstat v0.4.0.html"` 可恢复原页。此命令只读取与本版指纹相符的图像数据，不运行 HTML 中的脚本。

若需从 PDF 重新生成原页，使用 Python 3、PyMuPDF 和 cwebp。本次使用 PyMuPDF 1.28.2 与 cwebp 1.6.0。以下变量指向包含 14 份原课件的目录，原件只读。

```sh
node verification/check-map.mjs "$KSTAT_SLIDES"
python3 bin/emphasis.py "$KSTAT_SLIDES"
python3 bin/sources.py "$KSTAT_SLIDES"
cmp .local/reader/manifest.json planning/page-index.json
```

若原文件变化，须先更新页码映射和讲解再重新制图。若只有渲染版本变化，确认页面无误后，用新清单更新 `planning/page-index.json` 并按新版本重建各端，已有原页包须与对应版本使用。

- 只构建网站和单文件 HTML 可用 `npm run build:private`。
- 在安装了完整 Xcode 和 iOS SDK 的 Mac 上运行 `npm run build:ios`，会一并构建网页、HTML、Swift 工程和 IPA。本次使用 Xcode 27.3。真机包为 `app.kstat.biostatistics`，Build 400，设备族仅 iPad。网页壳直接加载包内资源，断网也可打开。网页更新不会自动替换已打包的应用。
- 用 `npm run test:release` 检查归档版本、arm64 真机平台、签名状态、页面和资源一致性。也可以在交付目录独立运行校验。

```sh
(cd "outputs/Kstat v0.4.0" && shasum -a 256 -c "Kstat v0.4.0.sha256")
```

### 统计、网页和模拟器验证

```sh
npm run test:course-r
npm run test:r -- "$PRIBIOSTATR_DIR"
npm run test:browser
npm run test:guides -- --file
npm run test:controls
npm run test:a11y
KSTAT_PUBLIC=1 npm run test:ios
```

- `npm test` 会检查 TypeScript、课件映射、KaTeX、题目和本地 R 基准。`test:course-r` 使用 Rscript 复算练习、逐个运行示例并核验 2,384 个离线绘图数值，另用 pnorm 计算 680 组正态分布区间与两尾概率。`test:r` 单独以 R 重新核对 152 组参考值。`PRIBIOSTATR_DIR` 指向[教材配套仓库](https://gitee.com/mselab/PriBioStatR)提交 `2a18802dc3d1a1aabf41fc4ecc0d924d5fc497ae` 的目录。只读取指纹匹配的六份数据，核验脚本不加载该包的程序。
- `test:course-r` 还用独立 R 算式复核导学中 701 组参数的 2,009 个结果。64 个重点验证共有 981 档输入，其中 55 个数值任务的 950 档用 [R 代码](verification/targets.R)重算，另 9 个按概念和选项核对。[追问复算](verification/proofs.R)按显示精度核验 40 个写在约等号后的小数结果。
- `npm run test:guides` 检查全部步骤、表格点选、重点验证、答案反馈与断网续学。构建公开下载版后加 `-- --file` 检查单文件，快速抽查可加 `-- --quick`。
- 浏览器测试使用本机 Chrome 和 Playwright 对应的 WebKit。缺少 WebKit 时可用 `npx playwright install webkit`。本地测试自行开临时端口。指定 `KSTAT_SCREENSHOTS` 可保存截图。先执行 `npm run build:public` 再运行 `node verification/browser.mjs standalone` 可断网验证公开单文件 HTML。原页导入测试只在有个人版 HTML 时执行。
- 运行 `node verification/upgrade.mjs "/旧版公开构建/dist"` 可以把旧版和本版依次放到同一个临时本机地址，验证离线缓存切换、笔记、错题和收藏是否保留。脚本使用独立的浏览器测试环境。
- `test:ios` 在单独的 iPad 模拟器内构建调试验证版本。上方命令检查公开版，运行前需要 `npm run build:public`。省略 `KSTAT_PUBLIC=1` 时改为验证本机个人版。设置 `XCODEGEN` 为已安装完整预设的 XcodeGen 可执行文件路径，可再运行横竖屏与触控测试。测试代码不会写入正式 IPA。

### Cloudflare Pages

项目 `kstat`，生产分支 `main`。`npm run publish:pages` 使用已登录的本机 Wrangler 和 Gitleaks，核对目标域名与文件白名单后上传，随后从正式地址逐一下载并核对指纹、缓存和响应头。若 Wrangler 不在 PATH，可为本次命令设置环境变量 `WRANGLER` 指向其程序。本版使用 Wrangler 4.177.0。`npm run test:live` 只读核对线上文件，不发布。

```sh
BASE=https://kstat-4q2.pages.dev/ node verification/browser.mjs study practice finder
BASE=https://kstat-4q2.pages.dev/ node verification/guide-browser.mjs --quick
```

网页版可通过链接访问。禁止搜索引擎收录的设置不构成访问控制。公开构建不包含原图、学习记录、账户凭据、个人离线文件和安装包。打开课程无需第三方脚本或远程字体。

## 旧版材料

本地 Kstat v0.1.0 保留项目方案、课件工作簿和第二章样课。这些文件记录当时的策划与试教范围，当前实现和验收以本版代码、测试和更新日志为准。
