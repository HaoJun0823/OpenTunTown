# 离屏MAPW原分派目录（Batch 83）

原回调 @1CF85..1CFB4 -> @1E80A..1E8FB；不同于当前地图
@1CFB5 行为分派。原EXE文件偏移4F33C的33项指针(+10000h)。
原MAPA第三header目录650项（622唯一，含1个无入口头），原序
遍历至FFFFh，跳过当前header及type3/program0记录。先消费opcode，
以下均为十进制opcode。执行一条远端指令不是实际世界时钟tick。

| Opcode | 原handler | Packed行为 |
|---|---|---|
| 0 | `0x1E900` | PC清零 |
| 1 | `0x1E909` | 关闭程序、PC清零 |
| 2 | `0x1E916` | 方向byte、phase=30 |
| 3 | `0x1E933` | 直接位置dword |
| 4 | `0x1E908` | RET |
| 5 | `0x1E945` | 色调4word |
| 6 | `0x1E957` | 绝对时间分支 |
| 7 | `0x1E908` | RET |
| 8 | `0x1E9A0` | 绝对地址跳转 |
| 9 | `0x1E9B1` | 绝对时间等待 |
| 10 | `0x1E9F5` | type选择/byte |
| 11 | `0x1EA3A` | 记录编辑 |
| 12 | `0x1E933` | 直接位置dword |
| 13 | `0x1EA53` | 原实体迁移 |
| 14 | `0x1EA64` | 旗标写 |
| 15 | `0x1EA75` | 旗标条件 |
| 16 | `0x1E908` | RET |
| 17 | `0x1EABA` | 消费1 word |
| 18 | `0x1EAC7` | 跳过6 bytes |
| 19 | `0x1EAD4` | 可选FFFF的2 word |
| 20 | `0x1EAEF` | 变量加1 |
| 21 | `0x1EB01` | 变量减1 |
| 22 | `0x1EB13` | 变量设置 |
| 23 | `0x1EB25` | 变量相等分支 |
| 24 | `0x1EB57` | 任务时间分支 |
| 25 | `0x1EBA0` | 任务时间等待 |
| 26 | `0x1E908` | RET |
| 27 | `0x1EBE4` | GF word |
| 28 | `0x1E908` | RET |
| 29 | `0x1EABA` | 消费1 word |
| 30 | `0x1E908` | RET |
| 31 | `0x1E908` | RET |
| 32 | `0x1E933` | 直接位置dword |

33项有界执行全部合成覆盖；实际415组114回调37085次指令，观察18种opcode。无完整DOS差分。详见 MIGRATION-83.md 和 validation/packed-mapw-83.json。
