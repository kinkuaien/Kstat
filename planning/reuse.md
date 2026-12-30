# Kstat 技术选型记录

本轮以能否沿用老师的课序和原题、在 iPad 离线学习、按指定方法核对 R 结果为筛选条件。检索日期为 2026 年 12 月 29 日。GitHub 和公开网页按“交互统计教学、生物统计学课件、抽样分布、离线统计教材”及英文同义词检索。X 的中英文公开索引未提供足以复核整套流程的案例，未据此推断实际使用成效。

## 现有项目

| 来源 | 本轮核查范围 | 采用范围和限制 |
| --- | --- | --- |
| [Seeing Theory 扩展版](https://github.com/dnguye/seeing-theory) | 查看说明、Apache 2.0 许可与 js/labs-stat.js，核查区间覆盖、功效、方差分析和线性回归演示 | 可借鉴每个图只回答一个问题的做法。保留本课的术语、题号与前提。未移植成品代码和资源。 |
| [Seeing Theory 原项目](https://github.com/seeingtheory/Seeing-Theory) | 查看项目说明与使用提示 | 只参考教学表达。若将来直接引入原图、文本或脚本，需分别核对许可、署名和教育用途说明。 |
| [STATLAB](https://github.com/diediamil/statlab) | 查看 MIT 许可、描述统计与抽样源码 | 复用计算层与情境层分离的思路。省去游戏进度、分析上报和账号功能。没有运行其在线站点。 |
| [中文 Statistics Lab](https://github.com/486gs/statistics-lab) 与 [statsapps](https://github.com/vbaliga/statsapps) | 查看项目介绍，前者基于 Streamlit，后者采用 R Shiny | 可参考其教学问题。按现有运行方式需要相应服务环境，未将其部署为客户端，也未引入其代码。 |
| 本机 Katalyst v0.11.0 | 阅读本地存储、备份迁移、缓存校验及离线测试源码，未修改或重跑该项目 | 正式版可参考异步写入队列、导入前验证、完整下载后切换缓存等做法。数据库、存储键、作用域和缓存名前缀必须独立，清除操作限于 Kstat。 |

没有一个候选直接包含原课程的 739 页定位、逐步推导、课件采用的分位数约定和章节验收清单。因而保留教材结构与图形交互的设计权，计算、构建和排版尽量采用现成模块。以上外部教学产品只作研究参考，未对其做完整的 iPad 兼容性、隐私或性能背书。

## 哪些模块已验证

| 组件 | 使用情况 | 验证方法 |
| --- | --- | --- |
| [React](https://github.com/facebook/react) 与 React DOM 19.3.1、scheduler 0.28.0 | MIT。样课本地运行，浏览器端不引入 CDN。 | 四种视口下操作、答题、重置及回读进度。 |
| [simple-statistics](https://github.com/simple-statistics/simple-statistics) 8.0.1 | ISC。使用均值、中位数、总体及样本方差和分位数。 | 对照 [R 分位数文档](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/quantile.html) 及全部拖动输入。分位数规则必须显式记录。 |
| [stdlib](https://github.com/stdlib-js/stdlib) 的独立分布包 | Apache 2.0。具体版本见 package-lock.json，仅在开发端核算。 | 比较正态、二项、t、F 和卡方结果。例 13.1 直接求上尾，避开相减损失。 |
| [TypeScript](https://github.com/microsoft/TypeScript) 7.1.2 与 [esbuild](https://github.com/evanw/esbuild) 0.28.2 | 分别采用 Apache 2.0 和 MIT。仅用于类型检查与构建。 | 生成内联脚本、样式及依赖许可的单文件。构建前检查数据和版本。 |
| [PriBioStatR](https://gitee.com/mselab/PriBioStatR) 0.1 | 教材前言指向的仓库，包元数据为 GPL 3 或更高版本。本轮以 Git 读取固定提交 2a18802dc3d1a1aabf41fc4ecc0d924d5fc497ae。 | 从 20 个数据文件中选择六个，核对文件后在 R 中读取。只保留参考统计值和可复算脚本，未将第三方代码或数据包打入前端。 |

上游版本在更新时需重跑固定样例。参考 [simple-statistics 的大数求均值问题](https://github.com/simple-statistics/simple-statistics/issues/915)，不能从课堂取值范围内的通过结果外推到任意数量级。当前样课把演示输入限定为 0 至 100 的整数，其他单元另设适用域及边界测试。

## 数据对应与核算口径

| 来源 | 数据 | 用途 |
| --- | --- | --- |
| 教材配套数据 | wheatGrains、studentHeight | 原始数据分组后，逐格对照表 2.1、2.2 的频数。 |
| 教材配套数据 | drugPPBR、calvesWeight | drugPPBR 按表 9.2 核配，核对平方和与 LSD。calvesWeight 用于例 9.1 的模型和残差检查。 |
| 教材配套数据 | nitrogenGrass、pigHR | 跨第十、十一章的七对观测共用一个版本。第十三章先用 15 对，再按演示取 5 对，记录差值方向。 |
| R 自带 [datasets](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/00Index.html) | ToothGrowth、InsectSprays、sleep、anscombe | 核对成组、配对、等方差与 Welch 检验差别，以及四组线性拟合斜率。 |

[双样本 t 检验](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/t.test.html) 要显式设置配对与等方差参数。[sleep 文档](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/sleep.html) 可核对受试者标识。[二项分布](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/Binomial.html) 要把右尾事件是否包含等号写进测试。拟合优度的连续性校正按课件公式明确实现。[卡方分布](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/Chisquare.html) 与[相关检验](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/cor.test.html) 均按相同模型、尾部和自由度复核。

## 正式版再引入的能力

- [KaTeX](https://katex.org/docs/options.html) 负责公式排版，关闭不受信任的命令，打包字体并在构建期报告解析错误。原始公式与各步理由由课程编辑核对。样课用原生 HTML 分式验证局部效果。
- [D3 线性比例尺](https://d3js.org/d3-scale/linear) 适合在数轴与像素间双向映射。常规观察量使用 SVG，只有大量重复绘制的密集点使用 Canvas。模拟按批次提交，保留文本读数和静态替代。
- [Vite PWA](https://vite-pwa-org.netlify.app/frameworks/react.html) 负责正式应用的预缓存与更新提示。部署须满足 [Service Worker 安全上下文要求](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)。[WebKit 存储政策](https://webkit.org/blog/14403/updates-to-storage-policy/) 说明网站数据可能被清理。离线状态与备份恢复要分别验证。
- 首版核心学习不需要付费计算、分析服务或在线模型。首次网络安装需要静态托管环境，带宽与域名开支随发布方式而定。公开发布前逐一核实课件、原图、教材选段和数据的可分发范围。

## Kstat v0.2.0 实现记录

2026 年 12 月 29 日完成网页版与 iPad 内嵌版。上节记录的是样课之后的候选路径，本版的取舍如下。

| 用途 | 最终选择 | 实测和维护 |
| --- | --- | --- |
| 界面和构建 | [React](https://github.com/facebook/react) 19.3.1、[TypeScript](https://github.com/microsoft/TypeScript) 7.1.2、[esbuild](https://github.com/evanw/esbuild) 0.28.2 | 多个目标复用同一份课件和计算逻辑。静态网站、原页 HTML 和 iPad 包均核对产物指纹。 |
| 数学与统计 | [KaTeX](https://github.com/KaTeX/KaTeX) 0.19.4、[simple-statistics](https://github.com/simple-statistics/simple-statistics) 8.0.1、[stdlib](https://github.com/stdlib-js/stdlib) 分布函数 | 公式和字体离线可用。课程自己的分位规则、数据口径和尾部计算保留专门的测试。R 4.6.2 复算习题、示例、基准和离线数表。 |
| 交互与本地数据 | SVG、[idb](https://github.com/jakearchibald/idb) 8.0.4、[Lucide](https://github.com/lucide-icons/lucide) 1.96.0 | 多数组件复用同一套坐标变换和触控事件，无需引入完整图形库。浏览器保存采用本地事务。学习记录可导出为 JSON。初次导入原页前先校验整包指纹。 |
| 发布与离线 | [Cloudflare Pages 直接上传](https://developers.cloudflare.com/pages/get-started/direct-upload/)、[Wrangler](https://github.com/cloudflare/workers-sdk) 4.177.0 | 复用本机已登录的命令行。现有 esbuild 流程已经生成三个目标，沿用它并为 9 项离线资源写校验清单。Service Worker 通过核验后切换缓存。正式网址在 WebKit 与 Chrome 均已实测断网重载。 |
| iPad 外壳 | [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview) 与 SwiftUI | 直接读取包内目录。仅允许本地文档主框架访问读写桥，进度以原子写入保存，导出使用系统分享面板。Xcode 27.3 编译 iPhoneOS 平台的 iPad arm64 未签名包。 |
| 质量验证 | [Playwright](https://github.com/microsoft/playwright) 1.66.1、[axe-core](https://github.com/dequelabs/axe-core) 4.14.1、[XcodeGen](https://github.com/yonaskolb/XcodeGen) 2.49.1 | 浏览器检查覆盖全课页面、触控、判题、离线和备份。模拟器界面测试工程按需临时生成，探针只进入模拟器调试版。 |

运行依赖采用锁文件固定版本，许可证及上游署名在构建时汇总到 [网页许可清单](https://kstat-4q2.pages.dev/licenses.txt)，离线 HTML 和应用内也可从「学习设置」进入「来源与许可」。第三方项目和老师提供的材料各自保留原有使用范围。

## Kstat v0.3.0 的复习功能

2026 年 12 月 30 日在 GitHub 和公开网页以中英文检索错题重做、离线练习、题目状态恢复和公式检索，重点核对了两种方案。

- [H5P Question Set](https://github.com/h5p/h5p-question-set) 的 1.21.14 版元数据列出 MIT 许可。阅读了题组重试和状态恢复逻辑，并查看相关问题。它的题组容器依赖 H5P 宿主。Kstat 直接沿用原有 React 题目、读图操作和离线保存机制，借鉴了分开记录本轮状态与长期成绩的设计。
- [错题本](https://github.com/Antlovecat/ant-cuotiben) 的 v4.4.0 侧重 Windows 桌面题目整理。现有教材的练习已有固定标识、判分规则和章节顺序，可以直接关联讲解，不需要引入独立题库和桌面运行时。

以上两项仅作选型参考，未运行它们的应用，也未复制代码或素材。新增功能复用项目锁定的 React、KaTeX、IndexedDB、SVG 和统计计算模块，未新增运行依赖。使用同一套数据测试网页版、单文件与 iPad 包内网页，学习记录仍在设备上处理。

## Kstat v0.4.0 的分步学习

2026 年 12 月 30 日，在 GitHub 以中英文检索交互统计教学、公式分步推导与数学练习，查阅公开版本、问题与合并请求，并阅读以下源码。

- [Seeing Theory](https://github.com/seeingtheory/Seeing-Theory) 的 distributions.js 把直接操作和概率图联系起来。Kstat 沿用本地 SVG 与统计模块，以同一组输入同时计算图、代入式和结论。
- [Google Mathsteps](https://github.com/google/mathsteps) 的 stepThrough.js 用连续等式描述代数步骤。该仓库已归档，许可为 Apache 2.0。代数变形无法独立交代统计假设和抽样条件，故按原式逐条写理由。
- [Mathigon Textbooks](https://github.com/mathigon/textbooks) 的 content/probability/functions.ts 展示了读者操作与练习反馈的衔接。未按开放许可引入其课程或组件。Kstat 的任务直接关联本课红蓝标记、统计条件与单元进度。

以上是源码审查，未运行上游应用，也未复制它们的教材、源码和素材。实测对象为本项目的 React、KaTeX、SVG、R 复算与离线保存组合。无需新账号、网络计算或新增运行依赖。
