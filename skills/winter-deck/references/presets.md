# presets · 风格选择

> 独立 Skill 版：31 个页型：compare-bars、funnel、trend、share、kpi、media、chapter、figures、matrix、quote、flow、timeline、versus、points、features、actions、risks、people、testimonial、table、roadmap、tree、pyramid、cycle、venn、gauge、treemap、radar、sankey、forces、diamond。8 个预设：keynote-dark、keynote-light、journal-dark、journal-light、pinboard-dark、pinboard-light、isoplan-dark、isoplan-light。命令里的 `<SKILL>` 换成 Skill 绝对路径，在用户工作目录运行。5 份示例及全部引用图片在 examples/，使用时复制其中的内容到工作目录。

## 选择风格

4 套风格、8 个深浅预设，**先看同内容样章，再选一个 id 制作整稿**。按材料选构图，按放映环境选深浅。正式 HTML 只包含选中的预设，现场不提供风格或深浅切换。

| 系列 | 深色 id | 浅色 id | 场合与构图 |
|---|---|---|---|
| 发布会 | `keynote-dark` | `keynote-light` | 产品发布、科技、对外演讲、路演；主标题做主角，大留白，讲到哪项亮哪项。 |
| 杂志报告 | `journal-dark` | `journal-light` | 咨询、研究、经营汇报；报头、分栏、来源脚注。 |
| 便签拼贴 | `pinboard-dark` | `pinboard-light` | 培训、复盘、工作坊、头脑风暴；正在讲的那项放大成主卡。 |
| 等轴测图 | `isoplan-dark` | `isoplan-light` | 流程、架构、组织机制、空间类；条目变成模块，结构关系可见。 |

默认推荐规则：有明确场合按上表推荐；没有更明确场合时，对外用发布会，对内汇报用杂志报告，培训用便签拼贴。推荐时说理由，并各用一句介绍其他三套。

从用户材料选 1 页非封面内容；若有合适的数据，再选 1 页 3D。不要为了展示风格编造数据。用同一内容对比，不把 8 个预设打包在放映稿里让用户自己试：

```bash
node <SKILL>/scripts/style-sample.mjs decks/样章.json --out out/样章对照
```

打开对照图，比较主次、标题换行和投影可读性，把样张连同推荐理由给用户看。已有明确选择就沿用；否则问“选哪套？深色还是浅色？”，等用户选定再做整稿，不把推荐当作确认。只有用户明确同意采用默认时才代选，未指定深浅用浅色，交付时写明。没有可用浏览器才回退到 `<SKILL>/assets/style-grid.png`，并说明它不是本次内容样章。

字体为阿里巴巴普惠体 3.0。打包机器已安装时嵌入所用字形，否则回退系统黑体。

## 字段

| 字段 | 必填 | 说明 |
|---|---|---|
| `preset` | 是 | 上表中一个有效 id，固定本稿的构图与深浅。 |
| `presets` | 否 | 旧稿候选名单，非空字符串数组。新稿省略；提取或重建旧稿时保留原值，不激活切换。 |
| `brand` | 否 | 六位十六进制色值 `#RRGGBB`，替换强调色并随深浅调整，不是新增风格。 |
| 页面 `accent` | 否 | 版式页可写 `ok`、`bad`、`neutral`；省略为跟随风格，不接受空串或自定义色值。 |

`preset` / `presets` 写在演示顶层，页内不生效；填数据只选已有 id。

## 固定放映稿

```bash
node <SKILL>/scripts/validate.mjs decks/检修汇报.json
node <SKILL>/scripts/build.mjs decks/检修汇报.json
# 若另选一份样稿，用不同文件名输出，不改源 JSON：
node <SKILL>/scripts/build.mjs decks/检修汇报.json --preset keynote-dark
```

- 第一份输出 `out/检修汇报.html`。另选的样稿输出 `out/检修汇报__keynote-dark.html`，可以选旧名单之外的有效 id。两者都只打包一个预设；原始图片若有深浅两版，仍一起保留，便于后续提取。
- 交付前核对 HTML 内 `slide-data.preset` 与 `style-presets` 的唯一一项 id 一致，并与确认样章比对。旧稿的 `slide-data.presets` 是来源记录，不是可用开关。编辑和保存后重开仍固定。
- 品牌色可能为对比度调整明暗；业务好坏须有文字或字段依据，不能只看颜色。

## 旧稿复刻

旧 HTML 可原样播放；要续改，先按 [编辑说明](editing.md) 提取最新版本。**仅在用户明确要保留旧切换交互时**，才对 Classic 使用下列命令：

```bash
node <SKILL>/scripts/validate.mjs decks/检修汇报.json --legacy-presets
node <SKILL>/scripts/build.mjs decks/检修汇报.json --legacy-presets
```

兼容稿另存为 `out/检修汇报__legacy.html`。有 `presets` 时只打包其中的有效预设，名单必须包含 `preset`，缺失或停用的 id 会阻止复刻；省略名单时打包全部 8 个分发预设。只有实际打包多项的兼容稿提供旧快捷键（P 深浅、T 系列）。这不是新稿的制作流程，也不适用于 Studio。

## 示例

示例数据：检修汇报，样章选定杂志报告浅色；封面图片待补。

```json
{
  "title": "季度检修汇报（示例数据）",
  "preset": "journal-light",
  "pages": [
    {
      "component": "media",
      "mode": "cover",
      "title": "优先处理重复故障",
      "image": {"slot": "设备检修横图"}
    }
  ]
}
```
