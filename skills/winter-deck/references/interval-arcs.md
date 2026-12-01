# 蓝色并发弧谱 · 备用版式

只在用户点选时使用，不作为核心推荐。蓝色弧带、同刻切面、收尾跟拍由组件生成：每条弧带代表一项记录，起止时间决定起止角；前后分层用于区分记录，不代表并发数。橙色切口表示在该时刻仍在进行的记录数量与身份。透视会改变屏幕上的弧长，不应据此精确比时长。只查“谁在几时同时进行”，用普通时间线更直观。

**换题**：复制 examples/interval-arcs-fixture.json，填写标题、范围、单位、时钟原点，以及每项的 id、label、start、end。start/end 是相对于最早开始的整数秒，开始计入、结束不计；人数、成本等不能从区间数推断。method 写明取数范围；sourceName 标明来源或“虚构示例”，sourceUrl 有真实出处时再填。不要凑数补造记录。

在 Skill 目录运行（输出到新文件）：

    node scripts/interval-arcs.mjs examples/interval-arcs-fixture.json --check
    node scripts/interval-arcs.mjs examples/interval-arcs-fixture.json --out out/blue-arcs.html

离线打开 HTML，用 → 查看全程、首次峰值、最后一段；第二镜可拖时间滑杆，核对哪些记录被切到。输入 JSON 是编辑源。本版收的是立体弧带，不含直线修订稿。
