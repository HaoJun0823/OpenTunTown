# Batch 120：共享战斗数值标志位及原状态效果池

基线 `66e049a`。继续函数簇迁移，目标不是为剩余剧情增加准入特例。
本轮保留原动作数据权威、同一数值 owner 和已有串行 idle 调度。

## 原始证据及实现

### 3238A 数值标志位

原 3238A..325C4 的 stock 数值处理不是按完整 flags word
枚举，而是按 bit 分支。bit25 恢复组、bit24/23/21 抗性组、
bit27 阵型保护绕过均已有具体原数值实现。bit22 在该数值
函数内没有独立测试分支，不声称其余演出/选择器含义已迁移。
共享模式用原已核对的 bit domain 替换窄 flags 组合枚举：
保留 bit31，bit29 自目标权限和 bit30 恢复形状约束；
area 调用者必须先按原目标选择规范化。保留独立的已支持
status/revival 规则。仍拒绝未知位、MP bit16、普通 physical
bit26 power preparation 和未迁移的 revival 形状。旧 legacy
数值准入未放宽。共享 stock 的恢复/目标组判定按 bit25，而非
仅等于 E2000000；全体恢复选择与原 PDA/敌方完整选择器仍待
独立验证。

真实72条 phase15 记录中，旧8个 numeric blocker：
14/49/69/82/100/126/145 属于已支持数值位的不同组合；
35 使用 selector3。报告中的 action 编号为十进制。没有依据这些编号建立
runtime allowlist。实际 action35 为唯一带 status bit 的
phase15 记录。其余持续效果主要在 phase11，另有 phase1
物理状态入口，因此不能把71/72脚本体执行当成持续效果全覆盖。

### 35CBE 效果池

2FB4C 保留20个 effect slot，35CBE 设置原 type7/phase5
等列并保存目标与power。现有 `BattleRuntime` 已有相应的
数值 pool/timer 投影。本轮提取 `BattleEffectPool.ts`：
`assertBattleEffectCapacity` / `planBattleEffectAllocation`
为正式普通数值与 phase15 FA 共用服务，按首个空 slot 分配，
累积原 slow/attack-reduce/evade-boost/haste 属性写入。
分配纯草稿、满池显式拒绝，尚未迁移原覆盖策略及 type7
画面/GF actor。未改变旧版 3397E/33A5A/33A8B/33AC7/
33B03 的有界 idle 数值 countdown / 339F8 恢复边界。

原正式 pool 及其 base attack/rate/evade 由 BattleRuntime
拥有。显式 phase15 入口从现有 pool 复制事务草稿，以真实
live slot 映射目标，保留既有分配、状态位及剩余次数；实际
FA 计算 hit 并在草稿中分配。完成动作后只导入最终 profile/
pool 和新分配事件一次，不能重放 hit journal 再分配。
缺真实目标、满池、脚本中止均不提交 numeric、RNG、MP、
map sweep 或 effect pool。同步时保留原 numeric key 和
原 enemy ordinal，不把 native live slot 当成 ORC ordinal。

原 35A40 selector3 消耗 mod3；非零时目标 gauge >>> 3、
清 caster phaseWord 高16位。无持续 effect slot，不进行
HP扣除。source-inhibited/抗性随机抑制依既有数值核处理。
通过合成 phase15 persistent-selector fixture 验证通用 FA
分配契约；不是宣称原目录还有另外的 phase15 持续技能。

### 2FC56 / 2FBC1 与 2DB6A

原 2FC56 是 other actor GF draw sweep；2FBC1 调用
2FC27 和 2FC46，不调用 31C75 整体 phase dispatch。
所以本轮不错误地在每个脚本动作回调推进持续状态倒计时。
`ChnaBattleSession.scriptedStock` 不再拒绝已有持续效果
的战斗；原 phase22..26 数值 countdown 仍由现有 idle
更新拥有。完整原 phase5/phase23 时序及并发调度仍未完成。

CHNA14 @1F5D9 读取 word 并直接跳转 2DB6A。原函数清零/
等待硬件计数寄存器 575E9，575E5 为旁路状态；不是普通
battle-frame。新增显式 timer owner 和有限 logical timer
journal，只允许 timerTicks 变化，不推进 GF、MAPW、HP、
RNG 或 idle pool。未等待实际 DOS 硬件时钟；旁路状态、
真实时钟频率/播放节拍仍待平台服务迁移。未把该请求静默
当作已执行的全局帧。

## 验收

- 真实 ORC 72 个 phase15 脚本体：71 到 @@，1 明确停止。
  2786 回调、3748 GF帧、66 实际 hit callback（含 noop、
  恢复、伤害）。与119的63 end /8 blocked /1 stopped
  相比新增8 end。采用显式两槽诊断、真实原地图与动画资源、
  实际原数值profile和RNG、明确测试 gauge=800；不代表
  72个动作的全部自然拥有者/调用环境均覆盖。
- 剩余 action119：原0x15 live type edit 指向397，不在
  两槽bank。原1F6FE..1F75D 遍历原完整live bank，未匹配
  不写；当前仅有部分槽投影不能证明原完整bank缺失。
  有真实地图同时含394/397；下一步补齐战斗实际全槽
  注册/类型写入及GF服务，不能把该缺槽错误强制放行。
- 真实原场景202/CHNA2/ORC2 正式 battle owner、明确
  高HP/防御/技能种子：phase11 skill192/206 分配真实
  闪避/加速效果后，继续 phase15 skill201：
  17个动作、663续接、357 GF帧、34目标回调、23次
  非零 mod3 实际gauge削减。每次动作检查原pool与事件不变、
  属性保留、RNG一致、无HP扣除、timerTicks=1。
  闪避 tick18分配/269到期，加速 tick18/319；恢复原
  evade/rate/status。原world不变，尚未结束的battle不能
  finish。不是自然战役、也不是17场战斗胜利。
- 119 的正式技能3组真实战斗回归仍11动作、16命中独立
  数值复核、422续接803GF帧、3次胜利及原战果世界提交。
- 762/762 核心测试（+5）：bit组合/抗性/阵型、首空池槽
  与累积属性/满池、FA阶段分配草稿/回滚、timer owner、
  selector3 phase和gauge。1015 静态依赖零违规。
- 原89/95/96三组状态生命周期工具通过；固定47普通战斗
  全提交；固定415组两策略344 end/48 battle/21 stopped/
  2 budget；621正式地图头322 field/295不适用/3 stopped/
  1 paused；packed114回调37085指令。未声称所有历史
  JSON逐字节相同。
- 185分派表项；CHNA仍113 P/6 D（106既有正式及7显式
  bounded phase15），MAPW两表各33 P。235原入口地址、
  45已记录直接关系（含jump），非235个独立IDA函数。
  独立HTML及Chromium110旧正式启动/field回归通过，
  pageerrors/network均空。新效果交互在Node验证，未做
  浏览器逐帧战斗、自然全战役、DOS差分。标准Vite缺
  vite/client，Vitest permission denied，使用核心回退。

## 下一步

不要再为某个技能建专用战斗处理。优先闭合真实战斗全槽/
type7 effect actor 生命周期、31C75 phase dispatcher、
phase1/11/15共同动作选择及命中/返回；合并 enemy/
physical 与现有显式phase15入口。在全局调度和真实帧
状态持久化之前仍保留 bounded serial 路径的明确边界。
剩余6个仅解码CHNA及世界、平台、存档缺口另行按共享簇迁移。

## 复现

```sh
npm run build:core
node tools/verify-battle-actions-120.mjs "$CHS" "$R/action-bodies-120.json"
node tools/verify-phase15-status-120.mjs "$T" "$R/phase15-status-120.json"
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-formal-120.json"
node tools/verify-chna-status-89.mjs "$T" "$R/status89-120.json"
node tools/verify-chna-status-95.mjs "$T" "$R/status95-120.json"
node tools/verify-chna-status-96.mjs "$T" "$R/status96-120.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-120.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-120.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-120.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-120.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-120.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player120.html"
python tools/verify-engine-browser-110.py "$R/player120.html" /path/to/CHS.zip
```
