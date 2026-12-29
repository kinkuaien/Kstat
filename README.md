# Kstat v0.2.1

Kstat 是面向初学者的生物统计学互动教材。拖动散点看回归线怎样变化，反复抽样观察均值分布，再通过分步例题和即时反馈练习独立解题。全程无需账号、在线 AI 或本地 R 环境。

## 选择使用方式

| 入口 | 怎么用 |
| --- | --- |
| [打开网页版](https://kstat-4q2.pages.dev/) | Mac 或 iPad 浏览器直接使用。iPad 还可通过 Safari 分享菜单添加到主屏幕，无需签名。 |
| [下载离线 HTML](https://github.com/kinkuaien/Kstat/releases/download/v0.2.1/Kstat.v0.2.1.html) | 在电脑上保存后用 Safari 或 Chrome 打开，无需安装，也无需首次联网。 |
| [下载 iPad 未签名 IPA](https://github.com/kinkuaien/Kstat/releases/download/v0.2.1/Kstat.v0.2.1.ipa) | 适用于 iPadOS 16 及以上的 arm64 iPad。普通设备需自行签名后安装，无法直接点击安装。 |

**公开版不含老师的课件原图和 PDF。** 保留 134 节互动教学、40 道课件编号例题、297 道随堂练习、26 段 R 示例和 739 页的页码索引。下载请看 [GitHub Releases](https://github.com/kinkuaien/Kstat/releases/tag/v0.2.1)，其中 Source code 是开发用源码。

## 使用

1. 在左栏点章节名和小节。每节可先做「互动演示」，再看「知识讲解」，在「例题推演」先写草稿、逐步揭晓，最后独立完成「随堂练习」。有 R 示例时会多出「R 代码」。
2. 在「重点复习」选择红字、蓝字、淡字或正文标色。红蓝同为重点，默认合并显示。淡字留到后面复习，普通文字仍保留。标记按课程总结第 3–15 页对应到单元，正文中的红蓝词句另按原页定位。在「原课件」按页码查看关联讲解。
3. 按 ⌘ K 或 Ctrl K 搜索。可试 `标准误`、`式10.45`、`例8.9`、`C02-P026`、`cor.test`。点正文页码可看原文件位置。课件页脚可能连续几张相同，界面会同时标出物理页和渐进顺序。
4. 用「我的学习」查看最近学习、错题、收藏、笔记和编号例题。每节全部答对会自动完成，也可手动标记。例题草稿只留在当前例题，需保留的思路可写到「单元笔记」。
5. 进度默认分设备、分浏览器保存。切换设备、准备清理数据或重装前，在「学习设置」导出 JSON，在另一端导入并确认合并。相同题目保留时间较新的答案，收藏和已学记录合并，不同笔记并存。备份不含原页。网页版若提示其他窗口已更新，先导出本页记录，刷新后再合并。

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

- 现有 14 份课件为 PDF。第 1–11、13、14 章和总结分成 134 节，保留 739 个物理页和 79 组渐进展示。[课件索引](planning/course-map.json)记录原文件名、内容指纹、页脚、单元、题号和章节范围。第 12 章协方差分析、第 15 章 R 语言基础在总结中列为淡字自学。原目录没有这两章的独立课件，「课程说明」列出教材页码和学习起点。
- [课程内容](course/)包含 527 段讲解、1,247 条数学表达式。679 个物理页直接对应讲解，剩余 60 页均为封面或目录，保留页码索引。168 个带公式编号的物理页都有公式讲解。[标色索引](course/emphasis.json)定位 254 个有标色的页面。总结映射含 54 节红字、10 节蓝字、14 节淡字。
- 每节一题示例，另有 [40 道课件编号例题](course/worked.json)共 184 步。297 道随堂题包含 184 道选择和 113 道数值题，其中 17 道需要读图或定位数值。[16 条原页核对说明](planning/review.json)列出原页差异、计算条件和复算方法。保留老师原解，避免把待确认的说法作为唯一判题依据。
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

在装有 Xcode 和 iOS SDK 的 Mac 上执行 `npm run build:public`，输出位于 `outputs/public/Kstat v0.2.1/`。只分发通过检查的 HTML 和 IPA。不要上传个人构建产物、原课件或本机缓存。

### 个人版原页与 iPad（仅限本机）

本机已有 `.local/reader/content.b64` 时可直接运行 `npm run build:ios`。从源码压缩包开始时，先执行 `npm run restore:slides -- "/本机路径/Kstat v0.2.1.html"` 可恢复原页。此命令只读取与本版指纹相符的图像数据，不运行 HTML 中的脚本。

若需从 PDF 重新生成原页，使用 Python 3、PyMuPDF 和 cwebp。本次使用 PyMuPDF 1.28.2 与 cwebp 1.6.0。以下变量指向包含 14 份原课件的目录，原件只读。

```sh
node verification/check-map.mjs "$KSTAT_SLIDES"
python3 bin/emphasis.py "$KSTAT_SLIDES"
python3 bin/sources.py "$KSTAT_SLIDES"
cmp .local/reader/manifest.json planning/page-index.json
```

若原文件变化，须先更新页码映射和讲解再重新制图。若只有渲染版本变化，确认页面无误后，用新清单更新 `planning/page-index.json` 并按新版本重建各端，已有原页包须与对应版本使用。

- 只构建网站和单文件 HTML 可用 `npm run build:private`。
- 在安装了完整 Xcode 和 iOS SDK 的 Mac 上运行 `npm run build:ios`，会一并构建网页、HTML、Swift 工程和 IPA。本次使用 Xcode 27.3。真机包为 `app.kstat.biostatistics`，Build 201，设备族仅 iPad。网页壳直接加载包内资源，断网也可打开。网页更新不会自动替换已打包的应用。
- 用 `npm run test:release` 检查归档版本、arm64 真机平台、签名状态、页面和资源一致性。也可以在交付目录独立运行校验。

```sh
(cd "outputs/Kstat v0.2.1" && shasum -a 256 -c "Kstat v0.2.1.sha256")
```

### 统计、网页和模拟器验证

```sh
npm run test:course-r
npm run test:r -- "$PRIBIOSTATR_DIR"
npm run test:browser
npm run test:controls
npm run test:a11y
npm run test:ios
```

- `npm test` 会检查 TypeScript、课件映射、KaTeX、题目和本地 R 基准。`test:course-r` 使用 Rscript 复算练习、逐个运行示例并核验 2,384 个离线绘图数值。`test:r` 单独以 R 重新核对 152 组参考值。`PRIBIOSTATR_DIR` 指向[教材配套仓库](https://gitee.com/mselab/PriBioStatR)提交 `2a18802dc3d1a1aabf41fc4ecc0d924d5fc497ae` 的目录。只读取指纹匹配的六份数据，核验脚本不加载该包的程序。
- 浏览器测试使用本机 Chrome 和 Playwright 对应的 WebKit。缺少 WebKit 时可用 `npx playwright install webkit`。本地测试自行开临时端口。指定 `KSTAT_SCREENSHOTS` 可保存截图。原页导入与单文件测试需先构建私有 HTML。
- `test:ios` 在单独的 iPad 模拟器内构建调试验证版本。设置 `XCODEGEN` 为 XcodeGen 可执行文件路径可再运行横竖屏与触控测试。测试代码不会写入正式 IPA。

### Cloudflare Pages

项目 `kstat`，生产分支 `main`。`npm run publish:pages` 使用已登录的本机 Wrangler 和 Gitleaks，核对目标域名与文件白名单后上传，随后从正式地址逐一下载并核对指纹、缓存和响应头。若 Wrangler 不在 PATH，可为本次命令设置环境变量 `WRANGLER` 指向其程序。本版使用 Wrangler 4.177.0。`npm run test:live` 只读核对线上文件，不发布。

```sh
BASE=https://kstat-4q2.pages.dev/ node verification/browser.mjs study
```

网页版可通过链接访问。禁止搜索引擎收录的设置不构成访问控制。公开构建不包含原图、学习记录、账户凭据、个人离线文件和安装包。打开课程无需第三方脚本或远程字体。

## 旧版材料

本地 Kstat v0.1.0 保留项目方案、课件工作簿和第二章样课。这些文件记录当时的策划与试教范围，当前实现和验收以本版代码、测试和更新日志为准。
