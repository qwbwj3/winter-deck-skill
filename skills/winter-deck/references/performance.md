# 把已确认的分镜做成放映版

用真实网页对象实现用户已选的画面；不要把 contact.jpg、frames/*.jpg、整幅 SVG 的数据 URI 当作“一张 slide”，再对两帧更改透明度。原网页截句、照片或插画局部仍可作为图像证据或材质。分镜的中段只是导演设计，不能据此声称动画已经完成。

## 从材料开始，或从既有分镜开始
**短数据方式**：已有一个跨度但缺起点/终点、需要从一摞具名记录中数出某类时，用 [另题示例](../examples/live-quality-brief.json) 验证制作者和放映机。它只含业务数据，不含图层与镜头代码：

```sh
node "<SKILL>/scripts/perform-layouts.mjs" "<SKILL>/examples/live-quality-brief.json" --out out/样品质检
```

输出 board.json、show.json 和 presentation.html。可改单位数量（2–16格）、每格标签、已知/未知字段、票据ID及类别，再从新目录生成。目标读数按匹配类别的记录计算，不必改动画代码。没有原点的连续尺适合解释“已知长度不等于已知位置”；若材料明确给了起点和日期，改成确实能定位的时间线，不要硬套未知字段。

**导演方式**：保留批准的 board.json 和证据图，另开制作副本。原生 text/path/g 仍是活的 DOM；对需要传递的具体字、线、图片、单据组声明唯一 `key`。每页的 `show.pages[i].id` 对应 board 页 id；每个相邻页界对应一条 cut。可把统一布局放在任意页，也可保留该课独有的构图。

```sh
node "<SKILL>/scripts/perform.mjs" board.json show.json --check
node "<SKILL>/scripts/perform.mjs" board.json show.json --out out/放映.html
node "<SKILL>/scripts/perform-check.mjs" out/放映.html --out out/实播复核 --shots
```

## 现场的页、停点与对象

- `show={version:1,title,pages,cuts}`。页写 `{id,notes,steps:[{label,notes?,show?,hide?}],layouts?,material?}`。每个停点独立描述能看到什么，允许直接跳入或退回；曾列入任一 show 数组的对象默认隐藏，只有当前 show 中列出才显示，hide 可进一步隐藏。无需分步的页只放一个停点。
- 竖屏时，演出模板提供当前步的标题和文字行（`step.reading={title,lines:[[栏目,正文],…]}`）。只写观众此刻可读的内容，不把下一步的答案、讲稿或终页小计放入。没有这一字段的旧稿只摘录本步已经显示的字，原画面保留。长内容在读稿区内滚动；B 收起底栏和读稿区，只看完整画面。
- 可用 `page.protect` 标明不得在放映时改写的原话等对象名。图片配 `page.sources=[{key,title,text}]` 说明原件标题及逐字录入的内容；key 是包含图片的对象名。点图或 I 检视已露出的原件，方向键切图，Esc 返回。图片与转录由出稿人对应核实，不是自动识图。可用 `page.echo=[{key,source,id,part}]` 将此前一张原票的 title 或 detail 在后页文字对象上重印；source 是前页 id，id 是票据编号。
- 当前页的具体角色通常直接写在 node.key；不可改分镜画面数据时可用 `page.bindings:{"stamp":[6,5]}` 表示第 7 个节点的第 6 个子节点。更换构图后要重新核对路径。局部 SVG 定义按页隔离，原文证据必须仍可从真实本地文件定位。
- `page.material={label,text}` 只放当场可以交给学员的提示词/材料。H 打开，离线可选中文本后复制；不要把参考答案附到盲练输入。N 的讲稿与学员材料独立，但同屏投影时打开任何抽屉观众都能看到。
- ←/→ 或底栏按钮逐步；PageUp/PageDown 跨场，Home/End 首尾，F 全屏，B 隐藏控制栏，#5.5 直达第五页第五停点。E 修改普通文字或讲稿，保存另一个单文件 HTML。源数据驱动的专用道具、计数及受保护字段请在制作源改，不能手输一个数字让画面撒谎。
- 翻页途中，窄屏读稿、材料按钮和页码以最后读完的停点为准。按 N / H / I / E 会停回当时可见的步骤，不提前打开下一页的答案。要看后页的材料，请等动作落定。方向键仍可直接折返。
- 编辑器只列当前可见且未锁定的字行。票据事项和说明按来源编号与点算页联动；一行装不下时保留草稿，缩短后重试。应用后 Ctrl/⌘ Z 撤回，Ctrl/⌘ Shift Z 重做。Ctrl/⌘ S 下载新的独立 HTML，历史栈不随文件导出。没有下载之前不要关闭页面。
- 需要把现场文字合回制作工程时，用 `node "<SKILL>/scripts/perform-recover.mjs" 编辑副本.html board.json show.json --out 新show.json`。只合并同一份图层/镜头基线的原生文字与备注，拒绝覆盖已有结果。不要拿保存副本反向当作未知出处的 JS 工程执行。旧稿若只改了原单和点算票中的一边，且同编号的两个原字段一致，恢复时会同步这一处文字；两边各有不同的改法时会指出编号并拒绝合并。

## 四种剪法
| 配置 | 需要真实发生什么 |
|---|---|
| cut | 换任务、发练习时不带走上一页的结论，直接落到新场景。 |
| carry | source、target 指向相邻页中的实际对象。style 选 match / inspect / insert / write。在已设计过的中间姿态上可额外给 via:{source,target}：两个名字必须属于该道 board.cuts[i].mid。中段以原生 SVG 渲染，移动的是有身份的文字/证据/字段；入场或写入前先显示哪条证据可用 proof 绑定。 |
| unfold | 真实相邻折节绕铰点展开，把长度沿终点对齐。源页 layout:`{type:"accordion",object:"ruler",units:5,labels:["1","2","3","4","5"],unit:"小时",box:[145,394,1270,389]}`，在画布中给原生 g 对象 ruler；目标用 line/rect 等给出待辨认的字段位置。cut 指 source/target，并可给 answer、spanLabel、unknownLabel、durationMs。slot 可明确指定先露出的空栏范围 [x,y,w,h]；版式的 unitText 可另写完整单位。不要保留已被替换的道具海报做假运动。 |
| count | 两页用 `ticket-bank`：源 mode:pile，目标 mode:units。每张卡声明真实 id、category、key、title、w、h，其 g 放在实际位置。cut 提供 records、units、category、resultKey 及要延后揭开的 resultKeys。满足同一组记录才把原票搬进去，保留 ID 和文字，逐张展平到各自单位。最后一张落定后再见总数。也要检查上一页：若批准的静帧已在底栏印出分项小计，给 cut 配 sourceResultKeys，所有来源停点及倒放都先隐藏这些小计，只留下分类名；收票后再读数。目标标题、脚注也不能提前泄底。1–6 张目标实体；负值、预算比例或多义口径不是“数纸条”。 |

## 什么叫做完
先看真实演示的稳定画面是否仍像批准的图，再从每页最后一个停点翻下一页。跨度镜头要看到铰点连续、尺端去向和不能推出的信息；计数镜头要在中间仍能念出每张票是什么，且能说出为什么是一、二或三。最快和最慢的按键都要试：动画中倒带、连按、减少动态、深链，不得挂着旧票或残余覆盖层。CLI 检查的是原件身份、几何和操作，不能替代肉眼审阅。交付单文件、制作源、学员材料及复核边界；未经确认不要覆盖旧课或替用户发布。
