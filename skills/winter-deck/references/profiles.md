# 分组峰线（已收录）

**读图任务**：先看全组的形状，再选两组，在相同横坐标上比较高度。每组一条真实顶线；增减一个观测量时，线的对应顶点变动。纵深区分组别，不暗示相邻分类之间存在连续数值。最后沿类别轴收为正投影，使两组共享横轴与同一纵标尺。不画道具承载曲线，也不把 3D 图截图再叠化。

## 最小输入

从 examples/profiles-fixture.json 复制，替换页标题、坐标名称、组与观察位文案。version:1；title、context；axes.x / axes.y / axes.group / axes.unit；xLabels 是所有组共同的有序、等距位置；groups 中每项给 name、values；focus 给 a、b 两组索引及 aPoints、bPoints、compare 这些横坐标索引（均从 0 数）；views 是四个停点的短讲解。可选来源用可回查的 HTTP(S) 链接；有分母时，不要将汇总总量说成日均/样均。以示例与 CLI 校验为最终字段契约。

    node scripts/profiles.mjs examples/profiles-fixture.json --check
    node scripts/profiles.mjs examples/profiles-fixture.json --out out/分组峰线.html
    node scripts/profiles-check.mjs out/分组峰线.html --out out/实际坐标检查

## 什么不该用

- 单一时间序列含预测：用 trend。每组只有一个同单位数：用 compare-bars。
- 单条出发记录，不带时间聚合口径时，不是现成的峰线。需先按坐标和组聚合，统一单位，分母应反映实际曝光期或观测机会；缺测不等于0。
- 组与组之间不应画出虚构的连续面。不要用黄金色玻璃、山体、槽架或相同的波形掩盖原数据。
- 末镜的判断要落在同一个横坐标。两组不能使用各自归一化的独立纵轴来证明绝对数值高低。
- 放映支持按键、触控及系统减少动态效果；不依赖云服务。修改制作源重建，不能由可播放就推断它支持现场编辑。

收录依据：由七个星期类别、每组二十四个时段的真实公开骑行记录演示验证。随 Skill 分发原创的非骑行校验输入；不内置任何用户项目数据。
