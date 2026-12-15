# 九组空间读法 · 2.0 研发候选

[新问题与恢复件](edition-models.md) · [选样与合稿](edition.md)。九组均只记录研究状态。

每个组件都接收一份 JSON，独立生成单文件 HTML。一个样章三个停点；单页 JSON 不能混进 Studio 或 Classic；合稿时把模型数据放到 Edition 的 study.data；将独立稿的 screen、verbatim、body、notes 移到页对象上。自定义与隐藏规则见 [文字说明](audience.md)。没有调用远程 API、模型、底图或字体；按方向键、点镜名或在图上左右滑动可换镜。浏览器里“核对数据”显示读数和原始简报；修改 JSON 后重建，当前样章不提供浏览器内写回。

在 Skill 根目录，从 `examples/camera-lab/` 复制对应 A 或 B：
```sh
node scripts/camera-lab.mjs examples/camera-lab/globe-a.json --check
node scripts/camera-lab.mjs examples/camera-lab/globe-a.json --out out/globe.html
```
不覆盖已有输出；明确要替换生成件才用 `--force`。来源、单位、适用条件以及几何限制写在各组件说明。仅报结果时优先用表、数值或二维尺寸图。

**研发仓库的审查 loop**（不是安装后的日常放映依赖）：
```sh
node scripts/review-camera-lab.mjs --out qa/report.json --build-dir qa/builds
node scripts/review-camera-lab.mjs --only globe --out qa/globe.json
```
先用两份不同输入同机位重建，再改回同一输入只换标题；确认几何只受数据驱动。排除平面卡片、只变焦与归一化后同形；跟踪相邻镜头中仍保持相同世界坐标的锚点，验证有视线方向与投影长度变化。各组另以独立算例检查它声称显示的实质关系。脚本逐组收集失败，非零退出，修改被点名的模型或机位后重跑，同一个空间读图问题连续三轮仍不能解决时重新选型，不用重复执行同一份代码冒充设计迭代。

几何通过以后仍要看**实际放映**：每组两题，三停点和中间帧，至少一次倒翻；手机尺寸看标签是否遮挡、控件可点，小横屏能否读主体，断网/离线文件是否仍可翻看。对照最相近的旧版，要能指出数据如何决定形状、移到哪里才能看到哪一层关系；只报结论原版够用时直接说明。不让脚本把检查通过升级成作者收录。

仓库另附可选的 Ego 实播审查（已建立**专用** task Space 后运行）。它只生成该空间要执行的脚本，实际打开的必须是你给定的审片地址。用空输出目录保持各轮独立，桌面采真实中间帧、前进/倒翻和读数，窄屏另测减少动态效果。换输入后请先更新独立读数预期；不要用组件自己的计算结果充当预期。

```sh
ego-browser nodejs -e "$(node scripts/review-camera-playback.mjs --space <专属空间编号> --url <审片根地址> --size desktop --out qa/desktop-final)"
```
将 `--size` 改为 `phone` 或 `landscape`；可用 `--only packing` 等只复审返工组。若没有 Ego，数值审查与离线放映仍可使用，浏览器检查需另行完成。
