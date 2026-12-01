# 比率的重心｜交互数据版式（已收录）

适合解释两个分母不等的比率如何合并。**不计入 3D 镜头组件**：圆面有体积感，观察者仍在同一把尺上看权重和结果，没有靠镜头调度揭示新的空间关系。

**读图。** 两组各自的比率决定两个圆心的固定横坐标；圆面的面积（不是直径）表示各自分母所占的权重。两组等权时，朱红点在正中间；采用真实分母后，红点移向权重较大的一组。滑杆只做假设，不改原数，可恢复实数。比如甲批 36/40、乙批 6/10，等权为 75%，实际合计为 42/50 = 84%。

**换题。** 复制 examples/rate-center-fixture.json。两组必须不重复，使用同一口径和单位；每组填 id、label、total（正分母）、part（0 到 total 之间的分子）。checkTotal、checkPart 是核对用的两组合计。补齐指标与单位名称、展示换算 factor、精度 decimals、范围和来源；sourceUrl 只在有真实网址时填写。直接报告一个数、分母未知、或想要立体运镜时，不用这套。

在 Skill 目录运行：

    node scripts/rate-center.mjs examples/rate-center-fixture.json --check
    node scripts/rate-center.mjs examples/rate-center-fixture.json --out out/rate-center.html

打开新生成的 HTML，按 → 查看“各占一半 → 代入实数 → 看落点”。第二、三步可试调第一组权重。关闭网络也能放映；JSON 是编辑源，重建时使用新的输出文件名。
