# 样本灯箱｜二维交互数据版式

**适用情境。** 一批对象各有两项可核对的数值。讲者要先认出同一条记录，再看它落在哪里，最后与另一条记录逐项比较。适合 12–48 条记录、1–6 个类别。只报四类数量时用普通矩阵；只看单项排序时用表或条图。网格变散点和排行是平面重排，不计入 3D 镜头组件。

**三次停讲。** 第一步把每条记录按原始编号铺开，两行分别是横、纵轴原值；第二步按这两个数落点，拖分界线对应的滑块或直接输入数值；第三步按纵轴读排名，保留 A/B 两条记录。点记录轮流选 A、B，或直接下拉查编号。遇到一叠点，点「重合」看同坐标的记录；点图上密集处则连邻近的点一起列出，按两项原数挑选。小屏自动分组，点选择框旁的 A 或 B 跳到它所在的那组；矮屏点「两条对照」切换读数。筛选后只核算当前类别；面板上的“数据与口径”保留全部原始记录。等于分界计入高值组；并列采用 1、1、3 的自然名次。百分数之差用百分点，不把两个指标强行写成反向关系。

**先把问题说清。** 例如“用这张半年客服表，找出单量高、回复也及时的店。”在[客服例](../examples/lightbox-support.json)中，横轴是工单量，纵轴是按时回复率。先问「哪些店同时达到 600 单、90%？」把 `focusQuadrant` 设为 `"giant"`。初始 4 家，点亮色的 4 看店名；把回复率改为 94%，剩 1 家。恢复分界不改正本。不要把演练分界说成行业标准。

- `focusQuadrant` 沿用旧分组键。横、纵都 ≥ 分界用 `giant`，横 < 纵 ≥ 用 `darkhorse`，横 ≥ 纵 < 用 `graveyard`，两者都 < 用 `flat`。它们只表示比较方向，不代表成败。如[工时例](../examples/lightbox-improvement.json)，今年减去年，工时和返工都要减少才符合，所以两条线设 0、关注 `flat`。未设时按纵轴排序方向呈现分组计数（升序先看小于分界的记录；分界在下端时展示 ≥ 组），不替作者判断好坏。四组都能点开查名单，零条时按钮不可点。
- 可用 `quadrants.<分组键>.title` 给初始条件写短名，拖动后自动换为新条件。备注随原始记录保存，不会跟着试调重写；需要引用分界就说明是初始设定。问题若是“哪个部门合计多”，先核对是否可加、按部门汇总；不要把散点里记录较多当合计较高。

**输入和重建。** 从 [AI 工具示例](../examples/lightbox-a.json) 或 [印刷裁切示例](../examples/lightbox-b.json) 复制一份简报，只改 JSON。在 Skill 根目录运行：

```sh
node scripts/lightbox.mjs examples/lightbox-support.json --out out/support.html
node scripts/lightbox.mjs examples/lightbox-improvement.json --out out/improvement.html
node scripts/lightbox.mjs examples/lightbox-a.json --out out/lightbox-a.html
node scripts/lightbox.mjs examples/lightbox-b.json --out out/lightbox-b.html
```

- `format: "winter-lightbox/v1"`；填写 `title`、`subtitle`、`source`（时间、样本、计量方法及来源）；教学设定显式写 `example:true`。不要把虚拟样本写成行业调查，不能靠两个测量值推断因果。
- 两轴分别给 `xLabel / yLabel`、`xUnit / yUnit`、`xDomain / yDomain`、`defaultCutX / defaultCutY`。不截断异常值；坐标区间必须覆盖所有记录及分界。X 的 `xScale` 为 `linear` 或 `log`；对数只接受正值，含零或负值请用线性轴。Y 为线性轴。
- `xCompare`、`yCompare` 可为 `delta`（默认）或 `ratio`（只用于比值有意义的量）。相等时直接报告相同；分母不为正或两者过于接近时给出差额，不伪造倍数。`yOrder` 为 `desc` 或 `asc`，按指标定义选，不把高低擅自等同好坏。
- `categories` 中每项含不同的 `id`、`label`，可选六位十六进制色 `color`。每条 `slides` 填唯一 `id`、`category`、`name`、投影短名 `short`（建议不超过 6 个汉字）和真实数值 `xValue / yValue`。缺值不等于零。`heroPair` 提供两个不同 ID 作为初始对照；点击“恢复初选”可重置。
- “看记录 / 看分布 / 看排名”、方向键、数字 1–3、Home / End 均可跳转；不自动跳幕。嵌入时隐藏返回图录链接，宿主可通过 `window.WinterScene.index/count/go(i)` 读取和控制 0–2 三个停点。单文件在本地断网可用，放映现场的滑块和选片不改写输入。
