# 内容卡组、原件展示框

这两个对象沿用纸本图录，用于追踪同一条记录或同一处证据。单个业务题的图片不是组件，不注册成新的“月球”“交通”“软件”模型。现场播放不依赖 AI 或网络。

## 从简报生成

    node scripts/objects.mjs examples/objects-check.json --check
    node scripts/objects.mjs examples/objects-check.json --out out/样章.html
    node scripts/objects-check.mjs out/样章.html --out out/实播校验 --shots
    node scripts/objects-pair.mjs 左简报.json 右简报.json --out out/并排.html
    node scripts/objects-pair-check.mjs out/并排.html --out out/并排校验 --shots

两份 combined 简报可做同步对照；并排文件内含两份真正的播放器，解压或拷走这一个 HTML 也可运行。独立文件支持左右键、触控、减少动态效果和深链（#卡号.停点号；均从 1 开始）。同路径只覆盖本工具的未改动产物。制作源用 JSON，不承诺本组件支持现场 E 改稿；普通 1.4 导演稿原有编辑流程不变。

## 字段与适用边界
顶层 version:1，title 是样章标题，context 是短场景名，question 是开场判断，defaultCard 可选。cards 保持编辑者给出的顺序。每张卡给稳定 id、title、kicker 和 summary。展示原件时另给：

- image.file：简报旁目录内的 PNG/JPEG/WebP，不执行外部 SVG/HTML；image.alt 说明实际画面。
- focus.rect：[左、上、宽、高]，各项以**交付的原图**为基准，范围 0–1；不是屏幕像素。如果先裁切原片，必须在裁切后的图片上重新量。focus.label 和 focus.note 分别给落点短名和观众能核实的判断。
- source.label 和 source.url：原件署名、权威出处。许可要求时另填成对的 source.license、source.licenseUrl，保留裁切或更改说明。材料未获适当授权时不打进发布包。

| 模式 | 输入 | 停点 |
|---|---|---|
| cardset | 2–6 张内容卡，照片可省 | 总览、抽出、原槽归位；纯文字不伪造图片 |
| document | 1 份原件及一个明确区域 | 全貌、局部、退回全貌；不用先造一堆卡 |
| combined（默认） | 2–6 张具名卡，各有一份原件和一个局部 | 总览、抽出、全貌、定位、退回全貌、原槽归位 |

当前是静态原件，不是视频模型，不做 OCR 或自动猜测定位区域。卡片面、图像和归位槽按 ID 追踪，横竖图按原始比例容纳；按键推进不截屏、不用整页图片叠化。任意追溯原件要能辨认对象是谁、从哪儿来；不要把一整份报告截图当作“内容卡”。来源许可、图像清晰度和语义仍需作者核对。

## 验收
每套材料实际换选至少一张非首卡。目检空出的槽号、提前出现的定位框、放大后文字和背景、退回全貌、回来的同一对象。浏览器检查测量原图坐标重投影、停点和中途反向；它不为审美打分。案例输入限以 JSON、图件与说明构成：换题若仍需新增 JS/CSS/SVG 或靠猜目标，记录为组件缺口。
