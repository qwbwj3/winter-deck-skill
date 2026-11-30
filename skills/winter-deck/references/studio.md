# Studio · 固定方向的可编辑网页演示

## 做出第一份

复制 examples/ 的内容（包括 assets/）到空工作目录，进入该目录。每份 HTML 单独离线打开，不需要服务端。先用同一份内容试两种方向：

```sh
node "<SKILL>/scripts/build.mjs" studio-register.json --direction object-theatre
node "<SKILL>/scripts/build.mjs" studio-register.json --direction field-notes
```

打开 out/studio-register__object-theatre.html 等文件。确定方向后将其写进原 JSON 的 direction；正式打包不用 --direction。需要三种样章时也可选 signal-room。Classic 的 preset/--preset、切肤快捷键与新格式互不混用。

## 数据

```json
{"title":"拆开一本小册子","direction":"field-notes","scenes":[
  {"kind":"hero","title":"打开装订线","kicker":"装帧手记","motif":"folio"},
  {"kind":"layers","title":"从内页到封面","motif":"folio","items":[
    {"label":"书芯","detail":"先把折好的书页依次叠齐。","color":"#DECDA5"},
    {"label":"封面","detail":"用一张封皮从外面包住整叠书页。","color":"#36516A"}]},
  {"kind":"closing","title":"线穿过书脊，把纸装成书。","body":"让观众翻动样书，观察它从哪里展开。"}
]}
```

所有场景可写 title（必填）、kicker（可选眉题）、body（辅助文字）、notes（讲者提示）。title 写一条完整主张，少用长副标题。motif：folio 纸张/叠层、module 模块/交接、lens 透镜/观察、record 单据/证据字段；选一个确有对应关系的造型。hero/closing 可用本地 image 直接展示自己的物体；有真品照片就优先用它。其它位置不要为了让示意物看起来漂亮而暗示它是真实设备。

| kind | 观众按一下发生什么 | 输入 |
|---|---|---|
| hero / closing | 单帧建立主角或收束到一个行动 | 标题；可用 image 或 motif |
| layers | 同一组部件中突出当前层，继续前进时保留位置关系 | items 1–6 项，按从底层到上层排序。每项 label、detail?、color?（#RRGGBB，材料色保持稳定，选中另用轮廓/明度）。物体剧场中相邻 folio 封面与拆解页有共享印版运动。 |
| journey | 镜头/定位标记前往下一站，保留来路 | items 1–6 项；label 写工位、位置或责任人，detail 写此处的判断。 |
| evidence | 在同一张原图上定位不同细节 | 必须本地 PNG/JPEG/WebP；items 1–6 项，各含 label、detail?、focus:[x,y,w,h]。均相对原图，左上为原点；w/h>0，框不可越界。第一停点保留全图。 |
| dispatch | 把独立记录送入 2–4 个命名收件位，保留已经归类的记录与各类别小计 | bins 是不重复的类别名；items 含 1–6 项，每项 label、bin（从 0 数）、detail?。在 E 编辑器可改类别名与归属。 |
| comparison | 同比例显示全组数值，依次解释各条 | unit 可选；items 2–6 项，每项 label、value（非负有限数，0 可以）、detail?。不自动重排，不支持正负盈亏、漏斗或时间趋势。 |

图片须位于运行命令的工作目录内，不接受远程 URL。换图且裁切或比例变了，原 focus 不会智能重找；重新校对每一框。没有事实来源的图须写清“示意/教学样张”。有脚本错误、截字、看不清材料层色或图上找不到被讲述的对象，先改数据/布局，再交付。

## 现场使用与恢复编辑

←/→ 或底栏按钮前后一个停点；PageUp/PageDown 跳场景，Home/End 到首尾。链接 #2.1 表示第二场第一步。F 全屏（按浏览器支持），N 备注（同一屏幕），E 编辑本页标题、正文、讲者备注和可用条目/素材。应用是当前页面内存修改，点“保存 HTML 副本”或 Ctrl/Cmd+S 后保留下载文件；恢复原 JSON 用 extract.mjs。Studio 固定美术方向，没有 T 换风格、P 深浅切换或 Classic 的 Q 降画质。支持系统减少动态效果。正式演讲仍应在实际放映机试播。

**作为网页来审，不只看封面**：缩小观察唯一焦点；全屏看中文字号和图文基线；连按、倒退，看同一个部件是否还能辨认；用未参与设计的新主题测试一次。区分可视化解释和装饰动效；若截图已经讲清，宁可让演讲者停在这一屏。


## 跨页导演：匹配的是对象，不是页型

- 相邻页面可放 `"continuity":{"id":"record-a","label":"待核实记录","anchor":"visual"}`。id 严格相同才接力；label 是简短可见名称，不是动作脚本。visual 取当前图形/证据框/分拣卡；detail 取正在讲的标题；measure 只用于分拣类别小计或比较页读数。
- 场景进来时是一条记录，出去时可能已是分类结果。此时在 continuity 中另写 `"exit":{"id":"review-total","label":"待核实","anchor":"measure"}`；下一页入口匹配的是这个出口。反向时也是同样两个端口。无需接力的页不要填。跳页、哈希直达、减少动态效果、跳过关键停点不伪造相同过程。
- 用 record 母题的 layers / journey，可选给某条 item 写短 stamp（最多 14 个字符），例如“截止日：未说明”。只有该字段确实从原始单据进入下一步复核，才在两端都写。它印在图形本身；正文仍要解释判断。
- 分拣 → 计数的特写有额外条件：分拣末步的当前类别对上下一场第一条的标签和实际数值，并且两场 measure 端口匹配。程序把实际已归档的同类纸条分别落在同一根柱上。类别不对、条数不对或编辑导致不再匹配，不把不相干的记录硬凑成这个数。
- evidence 取**当前停点的真实图像区域**。小框强调“时长”却要把整条承诺送去分拣时，先讲局部，再回到包含发言人和主句的大框。别只为了做转场把局部词错误地变成一个任务。
- 复核命令：`node "<SKILL>/scripts/camera-audit.mjs" out/demo.html --out out/cuts --shots`。相邻每道都用前页末步翻到下页首步；附来回、快按和减少动态效果检查。按前/中/后看字是否变形、两套标题是否重影，附件帧的时刻是实测采样而非精确性能基准。评分靠实际播放，不由从代码读出的动画个数决定。
