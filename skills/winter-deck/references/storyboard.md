# 整稿视觉分镜：先让观众看懂，再写动画

适用于“给我看关键帧／先做分镜”“版式太像、先推倒重想”“要看真正的网页级设计、跨场空间叙事”。普通快速简报不强制过这一步。作者要求先审分镜时，停止在审图阶段；不要用更新后的分镜替换已交付的放映稿。

## 导演顺序
1. 锁定原材料、要说的事实、观众最后要交付的东西。沿用已确定的页数和顺序，除非用户明确允许改。每页先写一个短判断：只看画面，观众要能从哪里得出它？
2. 从材料找**可检查的主角**：原话、零件、留空的栏、能逐件计数的记录、不能钉上具体时刻的一段时长。先看实物或原件，再定中景/特写/俯视。不同内容若都被画成“标题＋左文＋右侧模型”，逐页调色救不了这套稿。
3. 先设计整张 16:9 主关键帧，再署名物体的去处。若从哪离开或抵达的状态与主帧不同，用 page.exit / page.entry 画实际的出入状态，不让一张漂亮主帧假装代表整段镜头。
4. 逐切分类：同一证据/实体换位置用 match；要改变观看尺度、让同一数据换个含义用 reframe；换新案例、发题或有意留停顿用 cut。前两者须在前页和后页指认具体物体（两个 marks），并说明变化为什么推进了讲述。仅有相同颜色、字母或飞牌，不算理由。要证明“拆开、归类、长成、显露”这样的变形，给 cut.mid 真正的**中段设计姿态**；没有设计中段时只能显示原画裁切，不能假标成镜头经过的瞬间。
5. 缩略并排审整场：遮住标题，第 3 页和第 9 页还能被区别吗？证据有无被裁到丢主语？空表是否提前露答案？数字每一单位在前一幕能否找到来处？必要时重构撞脸页，再看单帧文字和首尾对应。不要用测试通过或绕开美术判断的百分制评分替代作者审阅。

## 同一套脚本，不同题材
先运行随包的另题样例，看看输入、框选和硬切有什么不同：
```sh
node "<SKILL>/scripts/storyboard.mjs" "<SKILL>/examples/storyboard-other.json" --out out/路线分镜
```
课程或项目目录里放自己的 board.json 和项目内的 assets/，再执行：
```sh
node "<SKILL>/scripts/storyboard.mjs" board.json --check
node "<SKILL>/scripts/storyboard.mjs" board.json --out out/审阅
node "<SKILL>/scripts/storyboard-proof.mjs" out/审阅 --out out/静帧
# 若是在重做已有 Studio 整稿，将两个真实文件并列交给后续制作者：
node "<SKILL>/scripts/storyboard-handoff.mjs" deck.json board.json --out out/导演交接.json
```
前两步无浏览器和网络依赖；静帧输出需 Chrome/Chromium/Edge。浏览器按实际字体截出 contact.jpg、frames/ 和 edges/ 的 JPEG。直接交付并排图，同时提供离线 board.html（可点选、放大、按左右键浏览）。单页用 #page-02，页界用 #cut-02。单张 SVG、审阅页、生成文件校验清单均在审阅目录。修改后重新构建时不要覆盖手改文件；静帧可选择新目录或显式 --force。

## board.json 合同
- 顶层：title、可选 subtitle、pages、cuts，可选 data（标量字典）和 motifs（局部可复用图形）。每页：唯一 id、title、可选短名 short、需要观众读出的 point、frame:{nodes:[…]}、marks。画布固定 **1600×900**，marks 值是 **[x,y,w,h] 像素**，不要混用 Studio evidence 的 0–1 比例。
- 相邻每两页恰好一条 cut，顺序一致：from、to、kind、note。match/reframe 另写 subject、fromMark、toMark；可给 mid:{nodes:[…]}。cut 不填 mark 或 mid。查看[可运行的换乘示例](../examples/storyboard-other.json)，不要照抄它的页面构图。
- nodes 是纯数据的 SVG 图层：例如 `{"tag":"text","attrs":{"x":90,"y":220,"font-size":76,"fill":"#161a1a"},"text":"未说明"}`。允许本地渐变、裁剪、嵌套组和相对项目目录 PNG/JPEG/WebP；图片会嵌入，不从网上偷偷加载。中文标题自己按语义断行；图层不会自动替你排版。有照片或要求特殊质感，可先在项目里准备自己的摄影/插画/渲染素材，不把 Blender 或某个生图模型变成安装依赖。
- 母题使用 `{"use":"名称","with":{…},"attrs":{"transform":"translate(90 400)"}}`。定义里的 `{{字段}}` 绑定当前输入。内置 **blank-field**（label/width/muted/stroke）、**ledger-line**（code/type/task/owner/due/rule/accent/ink；原始宽 1420）、**source-tab**（source/accent/ink），可以局部覆盖，也可自己增加与内容有关的形状。空字段、证据签、成品行可在多个场景中带着真实值出现；不要把整稿做成三套母题的重复拼接。
- 导演交接按原 Studio 稿页序匹配，保留原页标题、分镜新标题、主张、起止区域和中段设计类型；页数不一致会拒绝配对。它只是**未确认方案**。批准后才把画面映射到运行时组件或开发缺失的通用呈现方式，并做动态、中断和回退验证。静帧叠化、箭头和裁图不等于已做成连续动画。
