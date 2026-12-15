# 工时折带跨题核验｜从午夜到四点，实际过了多久？

**2025 年 4 月 6 日，各按当地钟面从 00:00 计至 04:00。** 所选八地中，悉尼、墨尔本、阿德莱德、霍巴特实际经过 5 小时；豪勋爵岛经过 4 小时 30 分；布里斯班、达尔文、珀斯是 4 小时。这是历史时区规则的计算结果，不是虚构的订单、值班或考勤记录。

本例在工单与配送两个样章之后单独选题。复用同一份两段计时模型，新增的 `limitType: "reference"` 只改变判断措辞：**4 小时是钟面差的参照，不是服务承诺。** 此例不是独立用户评测，也不证明三维版比表格更快。

- [可直接构建的简报](../skills/winter-deck/examples/holdout/timefold-australia.json) · [离线复算](../scripts/holdout-case.mjs) · [独立核对](../tests/holdout-case.test.mjs)
- **原始来源**：IANA Time Zone Database，`australasia` 中的 `Australia/*` 规则，[2025c 版本档案](https://data.iana.org/time-zones/releases/tzdata2025c.tar.gz)。本次没有下载数据：第一条路径用 Node 24.14.0 内置 ICU 78.2、tzdb 2025c；另用 Python 读取系统安装的 TZif 二进制规则（2026f.1.0），交叉核对两版在这个历史日期的 24 个 UTC 时刻。两条路径用不同实现、不同版本的同一时区资料，不是两次独立现场测量。
- **取样边界**：只取下表八个地点，刻意包含不回拨、回拨半小时与回拨一小时的情形。八地的午夜不是同一个绝对时刻；5/8 不是澳洲人口、行政区、时区或全年日期的比例。没有使用私人日历、Git 作者、设备定位或实时网络。
- **为何没有用原弧谱作实证**：[原始排程](../skills/winter-deck/examples/interval-arcs-fixture.json)明示为虚构练习，只有每道工序的开始和结束，没有第二个业务环节或承诺时限。上一道结束到下一道开始的空白既不能当处理时间，也不能自动当作排队或停工。

## 用同一份原始时刻做朴素对照

各地取三个能**唯一定位**的当地钟点：00:00、01:00、04:00。两段是半开区间 [00:00, 01:00)、[01:00, 04:00)，共用分界，没有重叠或空档。先将三个钟点转为绝对时刻，再作差；不要直接相减当地时间字符串。下表的总时长只算 **UTC 终点减起点**，不相加折带的两段，也不读取模型答案。所有 UTC 时刻均在 **2025-04-05**。

| 地点 | IANA 区名 | 起点 UTC | 分界 UTC | 终点 UTC | 总时长 | 比 4 小时多 |
|---|---|---:|---:|---:|---:|---:|
| 悉尼 | Australia/Sydney | 13:00 | 14:00 | 18:00 | 5 小时 | 60 分 |
| 墨尔本 | Australia/Melbourne | 13:00 | 14:00 | 18:00 | 5 小时 | 60 分 |
| 阿德莱德 | Australia/Adelaide | 13:30 | 14:30 | 18:30 | 5 小时 | 60 分 |
| 霍巴特 | Australia/Hobart | 13:00 | 14:00 | 18:00 | 5 小时 | 60 分 |
| 豪勋爵岛 | Australia/Lord_Howe | 13:00 | 14:00 | 17:30 | 4.5 小时 | 30 分 |
| 布里斯班 | Australia/Brisbane | 14:00 | 15:00 | 18:00 | 4 小时 | 0 分 |
| 达尔文 | Australia/Darwin | 14:30 | 15:30 | 18:30 | 4 小时 | 0 分 |
| 珀斯 | Australia/Perth | 16:00 | 17:00 | 20:00 | 4 小时 | 0 分 |

**讲法与选择。** 只问“哪几地超过四小时”，直接读上表即可。想讲清“大家的第一小时相同，为什么总时长不同”，才用折带：正视时八地前段都是 1 小时；转开看豪勋爵岛后段从 14:00 UTC 到 17:30 UTC，实际是 3.5 小时；合到同一把尺上，1 + 3.5 = 4.5 小时，且八条中五条超过参照。镜头揭示的是时间差在哪一段，不能仅凭图形证明改时规则或任何业务因果。

**反例。** 日期退一天至当地 4 月 5 日，八地完全相同的钟面区间都经过 4 小时，模型应拒绝这类没有差异的输入，改用一句话。若把分界换成豪勋爵岛 4 月 6 日的 01:45，它对应两个 UTC 时刻；悉尼 10 月 5 日的 02:30 不存在。复算脚本对两种情况均拒绝自动取值。

## 离线复验

在仓库根目录运行；前四条仅读取输入，不覆盖样章。

```sh
node scripts/holdout-case.mjs --check
node scripts/holdout-case.mjs --plain
node --test tests/holdout-case.test.mjs tests/camera-lab-timefold.test.mjs
node skills/winter-deck/scripts/camera-lab.mjs skills/winter-deck/examples/holdout/timefold-australia.json --check
# 如需看单文件，用一个新文件名
node skills/winter-deck/scripts/camera-lab.mjs skills/winter-deck/examples/holdout/timefold-australia.json --out "$(mktemp -d)/australia.html"
```

`--json` 仅向标准输出重新生成简报；`--plain` 输出含日期的 UTC 时间表。脚本按分钟反查 UTC 到当地时间，适用于本例这些整分钟偏移，不主张覆盖带秒偏移的历史时区。系统 TZif 的独立核法如下（Python 3.9+，需安装相应文件）：

```python
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

for name in ("Sydney", "Melbourne", "Adelaide", "Hobart",
             "Lord_Howe", "Brisbane", "Darwin", "Perth"):
    with open("/usr/share/zoneinfo/Australia/" + name, "rb") as f:
        zone = ZoneInfo.from_file(f)
    times = []
    for hour in (0, 1, 4):
        wall = datetime(2025, 4, 6, hour)
        candidates = {wall.replace(tzinfo=zone, fold=k).astimezone(timezone.utc) for k in (0, 1)}
        valid = [t for t in candidates if t.astimezone(zone).replace(tzinfo=None) == wall]
        assert len(valid) == 1, (name, wall, valid)
        times.append(valid[0])
    print(name, *(t.isoformat() for t in times), (times[-1]-times[0]).total_seconds()/3600)
```
