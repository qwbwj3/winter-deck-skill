# Winter Deck 2.0 · 先看样张，再做整场演示

把材料交给你的 AI Agent，得到一份**在浏览器里实时播放动画、打开就能直接改**的演示文件。

[下载安装包](https://github.com/qwbwj3/winter-deck-skill/releases/download/v2.0.0/Winter-Deck-2.0.0.zip) · [年终汇报图文教程](docs/guide.md) · [更新记录](CHANGELOG.md) · [English](README.en.md)

## 第一次用，先做一页试试

有 Codex 或 Claude Code？复制下面这句，和大纲、表格、图片一起发给它：

> 请从 https://github.com/qwbwj3/winter-deck-skill 的 v2.0.0 正式版为当前 Agent 安装或更新 Winter Deck。检查 Node.js 版本，按 README 运行对应的安装命令，保留旧版备份。安装后核对已安装目录的 runtime/manifest.json，告诉我版本和路径。

新开对话，附上你的材料：

> 调用 Winter Deck，帮我把这份大纲做成年终汇报。先用我的内容做三版可以放大试讲的样张，等我选好再做完整的离线 HTML。

**只想先看效果？** [下载年终试讲台](https://github.com/qwbwj3/winter-deck-skill/releases/download/v2.0.0/Winter-Deck-Annual.html)，用 Chrome 或 Edge 打开。不用装 Skill，也可以粘贴大纲、比较三种排版、下载一份离线 HTML。放映稿不是 PPTX。

## 2.0.0 正式版

[原生作品展](skills/winter-deck/references/cover-space.md)与[年终汇报](skills/winter-deck/references/annual.md)在一个 winter-deck Skill 中。作品展直接接入 Edition 翻页与另存，不靠视频；可用[八图示例](skills/winter-deck/examples/cover-space.json)替换材料。需要浏览器 WebGL 2。

年中汇报和年终述职用同一个试讲台。点页名就能核对正文，再选同一页、同一步比较三种方向。图片可核对原件；桌面和窄屏均可改稿。老文件仍带着原来的播放器，重建前先保留原稿并提取最新改动。

**要做述职或年会汇报？** 下载并解压仓库后，双击本机的 [年终试讲台](showcase/annual.html)，用自己的文本直接选样，或先看客服、包装设计、仓库运营三个虚构案例。普通大纲按原话和顺序排版，不要求有指标。只有提供了逐笔数据，才会做“数量与贡献”的转镜。可选正式述职或年会大屏。下载的是离线 HTML，不是 PPTX。

[试讲台用法](skills/winter-deck/references/annual.md) · [原样、逐步说明、改数与恢复](skills/winter-deck/references/audience.md) · [审片库使用说明](skills/winter-deck/references/review.md) · [历史开发记录](docs/annual-audit.md)

![三种方向的实际试讲画面](skills/winter-deck/assets/edition-preview.jpg)

- 解压仓库后双击 [选样台](showcase/index.html)，用同样的内容比较朱墨图录、夜航观测、钴蓝构成。可放大看镜头，选定后生成并下载单文件 HTML 和带方向的 JSON。放映稿不再靠 T/P 换肤。
- 打开 [组件审片](showcase/v2-pro/index.html)，可以先查平面表，再放 A/B 两个题。审片判断仅导出到本人设备，不会自动改收录状态。要看实际效果请下载后在浏览器打开，不是在 GitHub 源码页预览。
- 以《周四，谁还在等？》为例，同一场演示从周内峰值转到 A07 的原始工单，再看这十张抽查能否代表全天。改变排队时长，逐笔合计、引用读数和原表一起重算。手写判断仍须复核。
- 按内容选用：**工时折带、双时钟、会期量尺、三维取舍**。看周期变化可以用周期螺旋；样本灯箱与比率重心是二维交互版式。

[使用方式、字段和试讲](skills/winter-deck/references/edition.md) · [案例对照](skills/winter-deck/references/edition-models.md) · [审计与复验](docs/edition-audit.md)

```sh
node skills/winter-deck/scripts/edition.mjs samples skills/winter-deck/examples/edition/thursday.json --out out/选样.html
# 以下仅在选择后执行；示例假设用户选择朱墨图录
node skills/winter-deck/scripts/edition.mjs build skills/winter-deck/examples/edition/thursday.json --direction print --out out/周四.html
```

下面是延续的组件与用法。老 HTML 保留原播放器，更新 Skill 不会重写做好的文件。

## 1.6：分组峰线

当多组观测共享一条有序横轴和同一指标，点值直接长成三维峰线。斜视读组间差异，沿组轴正投影把两条曲线放到同一横纵标尺上。换题只换简报，在单文件内离线放映。[适用边界与命令](skills/winter-deck/references/profiles.md) · [非骑行校验示例](skills/winter-deck/examples/profiles-fixture.json)

3D 镜头组件：[三层透孔](skills/winter-deck/references/three-mask.md)。把三份名单转正对齐，读出三方共有项，再绕到侧面看某一项缺在哪一份。[可换题输入](skills/winter-deck/examples/three-mask-fixture.json)

交互数据版式：[比率的重心](skills/winter-deck/references/rate-center.md)。用固定百分比尺和可试调权重解释两组合计率；不计入 3D 镜头组件。

备用可选：[蓝色并发弧谱](skills/winter-deck/references/interval-arcs.md)，用于点选的区间重叠演示，不默认推荐。

## 1.5：内容卡组与原件展示框

一张卡可从原槽抽出，原图先标位置再推近，退回全貌后同一张卡归位。两种组件可分别调用，也可组成六个放映停点；用同一程序可把两份不同简报编成一个离线并排播放器。本次沿用纸本图录，没有新增风格。[字段、放映和复核命令](skills/winter-deck/references/objects.md) · [仓库内原创校验简报](skills/winter-deck/examples/objects-check.json)

## 1.4：把分镜里的物体带进放映

已选分镜可以编译成真正的离线 HTML 放映稿。文字与图形是原生 SVG；可折尺的每节绕共享铰点展开，分拣台中的原票带着身份成为计数单位，答案等实体落定才显示。键盘与触控可翻、退、跳页，N 读讲稿，H 取材料，E 改普通文字。四种布局从另一题的短数据就能生成。[用法](skills/winter-deck/references/performance.md) · [五小时、三件复检示例](skills/winter-deck/examples/live-quality-brief.json)

## 1.3：先审全套分镜
给出每页真实讲述对象和相邻两页的接法，生成静态关键帧、高清并排总览和可点开的导演审阅板。相同脚本既可用于课程，也可用于产品、路线等其他材料。分镜与最终放映是不同交付。[使用说明](skills/winter-deck/references/storyboard.md) · [可运行的另题材示例](skills/winter-deck/examples/storyboard-other.json)

## Studio 1.2：同一条记录怎样走到下一页

三维分拣台把独立记录送到对应类别。相邻换场可以携带真实图形、原文局部或读数；当类别和计数都吻合，几张单据可以各占统计柱的一段。无关的页直接切，讲者仍可快进、倒退或跳到任一停点。用 `camera-audit.mjs` 逐切导出起点、中间帧和落点，单独评审，不把 CI 当审美分。[镜头字段与用法](skills/winter-deck/references/studio.md#跨页导演匹配的是对象不是页型)

## Studio：先选方向，再生成演示
物体剧场、编辑图录、信号室分别设计了构图、物体和动效。同一份素材能做成三个独立的离线 HTML，用真实样章选定一个；播放时不需要按 T。没有经营数据也能讲产品结构、流程和原图细节；需要比较数值时，可在同一稿加入可编辑的比较场景。

![同内容的三种固定美术方向](skills/winter-deck/assets/studio-directions.jpg)

[上手与字段](skills/winter-deck/references/studio.md) · [套印演示源稿](skills/winter-deck/examples/studio-register.json) · [另一份工单演练](skills/winter-deck/examples/studio-handoff.json) · [对标与评审](docs/visual/references.md)

**Classic 继续可用。** 下面的老演示、31 个页型、8 个预设及 WebGL 兼容说明指 Classic。Studio 使用浏览器的 HTML、SVG 和 CSS，不要求 WebGL 2。输入格式不同，不会悄悄转换或降级。

![winter-deck 实际播放效果](media/demo.gif)

*上图是浏览器里实时播放的录屏，不是视频剪辑：每按一下方向键，柱子、仪表环、流向、曲线跟着动起来。*

**收到文件的人什么都不用装**：一个 HTML 文件，双击用 Chrome / Edge 打开就能放，离线也行。

> [!IMPORTANT]
> **放映机兼容性提醒（必看）：**
> 3D 数据页由浏览器通过 **WebGL 2** 实时渲染，放映端必须使用支持 **WebGL 2** 且开启**图形加速（硬件加速）**的最新版 Chrome 或 Edge。
> - **哪些设备可能放不出来**：年代较久的老旧电脑（老旧集显或显卡驱动过旧）、手动关闭了浏览器硬件加速的设备、以及部分屏蔽 GPU 加速的公司远程桌面 / 云桌面（VDI）。缺少 WebGL 2 时页面会提示无法启动，**不会自动退化成静态 2D PPT**。
> - **上台前务必先在目标播放机试放**：如果要把 HTML 拷到会议室电脑或别的机器演示，请提前在最终放映电脑上打开试播一页 3D 图表并连续翻页；打开后如果略卡，按 **`Q`** 键可降低 3D 画质（文字依然清晰）。
> - **10 秒自查方法**：在 Chrome 地址栏输入 `chrome://gpu`（Edge 输入 `edge://gpu`），确认 `WebGL2` 显示 `Hardware accelerated`；如被禁用，请到浏览器「设置 → 系统」打开「使用图形加速（硬件加速）」并重启浏览器。

## 它和普通 PPT、普通网页 PPT 不一样的地方

- **动画是实时运行的，不是录好的视频。** 数据改了，柱子、漏斗、曲线、仪表环跟着重新长出来。
- **整份演示是一个连续的空间。** 数据页是 3D 场景，翻页是镜头飞过去；文字和图表页是铺满版面的编辑式排版，翻进来时内容依次出场。
- **每按一下讲一个点。** 标题和画面一起推进，当前讲到的那一块整块亮起。
- **打开就能改。** 按 E 进入编辑台：左边页面目录，右边控制台——改字、换图、改图表数据，拖滑杆改项目数量、换重点、换同类版式、换本页强调色。⌘S / Ctrl+S 保存回同一个文件。
- **一个 HTML 文件，离线可开。** 图片和程序都在文件里，发给别人双击就能放。

## 30 多种页型

**3D 数据页**（数据会动）：比较柱、漏斗、趋势、占比、大数字。

**版式页**（铺满版面，排法随风格变化，讲到哪项哪项亮起）：要点、关键数字、表格、四象限（SWOT / PEST / 波士顿矩阵 / 优先级）、章节、金句、客户证言、流程、时间线、路线图、对比、树状拆解、金字塔、循环、功能卖点、风险、团队、行动项。

**分析模型页**：韦恩图、仪表环、矩形树图、雷达图、桑基图、波特五力、双钻模型。

**图文页**：封面、证据截图（推近到要看的区域）、图文阅读、图组、全幅照片。手上还没图时可以先留图位，之后在编辑台里换。

![页型示例](media/models.png)

![更多截图](media/hero.png)

## Classic：4 套风格，每套深色和浅色两版

| 风格 | 构图 | 适合 |
|---|---|---|
| 发布会 | 判断句做主角，大留白，讲到哪项亮哪项 | 产品发布、科技、对外演讲、路演 |
| 杂志报告 | 报头、分栏、来源脚注 | 咨询、研究、经营汇报 |
| 便签拼贴 | 正在讲的那项放大成主卡 | 培训、复盘、工作坊、头脑风暴 |
| 等轴测图 | 条目变成模块，结构关系可见 | 流程、架构、组织机制、空间类 |

没有更明确场合时，对外推荐发布会，对内汇报推荐杂志报告，培训推荐便签拼贴。

在制作前做好同题小样并明确选定一个预设。新建的 Classic 与另存副本固定同一方向；历史 HTML 不会被自动改写。

![风格预览](media/styles.png)

## 安装与升级

制作环境需要 **Node.js 18 或更高版本**。安装器不依赖 npm 包。放映端只需浏览器。推荐最新版 Chrome 或 Edge；Classic 和原生三维作品展需要 WebGL 2 与图形加速。

[下载 2.0.0 完整 ZIP](https://github.com/qwbwj3/winter-deck-skill/releases/download/v2.0.0/Winter-Deck-2.0.0.zip)，解压后进入含有 `install.mjs` 的文件夹，按使用的 Agent **任选一条**：

```sh
node install.mjs --codex
node install.mjs --claude
```

也可以用 Git 取得同一版，再执行上面的安装命令：

```sh
git clone --branch v2.0.0 --depth 1 https://github.com/qwbwj3/winter-deck-skill.git winter-deck-2.0.0
cd winter-deck-2.0.0
```

- Codex 默认安装到 `~/.codex/skills/winter-deck`，Claude Code 默认安装到 `~/.claude/skills/winter-deck`。自定义路径用 `node install.mjs --dir "<技能父目录>"`，不要把安装目标指向源码。安装完检查终端显示的版本 **2.0.0**，然后新开会话。
- 升级时从新解压的目录运行同一命令。安装器将旧版移动到技能父目录旁边的 `.winter-deck-backups`，仅保留最近三份。自改文件请另外备份。不要把新旧 Skill 文件叠在一起。
- Claude Code 插件用户可以改用 `/plugin marketplace add qwbwj3/winter-deck-skill` 和 `/plugin install winter-deck@winter-deck`。不要同时安装两种副本。

## 使用

对你的 Agent 说：

```text
用 winter-deck 帮我把这份材料做成演示
```

把材料（文档、数据、截图）一起给它。它会先用代表内容出样，选定后确认讲述顺序，做出 `out/<名字>.html`。

**新版 Edition**：点左下角页码 → 编辑，改完选「应用并另存 HTML」。数据入口按页型显示，改数后核对自动结果与手写内容，再确认并另存。详见[观众教程](docs/guide.md)。

Classic 放映时（Studio 按键见[上手说明](skills/winter-deck/references/studio.md)）：

| 按键 | 作用 |
|---|---|
| → / ← | 下一步 / 上一步（翻页笔也可以） |
| E | 进入编辑：点文字直接改，右侧面板改全部文字、换图、改图表数据 |
| ⌘S / Ctrl+S | 保存回同一个文件 |
| Q | 切换画质（低配电脑会自动降档） |

在浏览器里改过、保存过的文件，之后还可以交回给 Agent 接着改，它会先把你的修改提取出来，不会覆盖。

## 常见问题

**为什么 Classic 在有些老电脑或会议室电脑上渲染不出来 / 打不开？** 3D 演示依赖浏览器 **WebGL 2** 与图形加速（硬件加速），不要求独立显卡，但老旧集显/过旧显卡驱动、关闭了硬件加速的浏览器，以及部分公司的远程桌面 / 云桌面（VDI）可能不支持 WebGL 2。缺少 WebGL 2 时会直接提示无法启动，**不会自动退化成普通 2D PPT**。可在 Chrome 地址栏输入 `chrome://gpu`（Edge 为 `edge://gpu`）检查 `WebGL2` 是否为 `Hardware accelerated`；若未开启，到浏览器「设置 → 系统」打开「使用图形加速 / 硬件加速」并重启浏览器。正式汇报前请务必用目标放映机提前试放一页 3D 图表并连续翻页。

**电脑能打开但比较旧，会不会卡？** 打开后会先测一下帧率，跑不动会自动降低 3D 画质，文字始终保持清晰。也可以按 **Q** 手动切档。

**能导出成 .pptx 吗？** 不能。3D 动画放不进 PowerPoint，导出就只剩静态图片。需要发给只用 PowerPoint 的人时，直接发 HTML 文件，双击就能放。

**中文字体？** Edition 采用本机可用的中文衬线、黑体与等宽组合。旧引擎可用阿里巴巴普惠体 3.0。打包的电脑装有这套字体时，只把这份演示用到的字裁出来嵌进 HTML（约多 360KB），发给别人打开字形一致；没装就用系统黑体（苹方 / 微软雅黑），打包时会提示。本仓库不含任何字体文件，普惠体请从阿里巴巴官方渠道免费下载安装。

**Agent 会不会乱写代码？** 不会改动画代码。它只负责拆页、填数据、配图、跑检查脚本，画面由 Skill 里的运行时保证。

**遇到问题？** 到 [Issues](https://github.com/qwbwj3/winter-deck-skill/issues) 提交，附上系统、浏览器、Agent 名称和截图。

## 示例素材

随包的经营数字、案例和 MES 界面仅用于演示。咖啡馆、工厂及设备图片为 AI 生成的示意图。

## 作者

王温特。用 AI 做真实的工作流，做完把方法和工具分享出来。

## 授权

[MIT](LICENSE)。可以免费用、改、商用，保留版权声明即可。

第三方组件声明：[three.js](skills/winter-deck/scripts/vendor/THREE-LICENSE.txt)、[harfbuzzjs](skills/winter-deck/scripts/vendor/HARFBUZZ-LICENSE.txt) 和 [HarfBuzz](skills/winter-deck/scripts/vendor/HARFBUZZ-CORE-COPYING.txt)。
