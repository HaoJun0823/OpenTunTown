# Batch 126：原 Phase16 主循环迟滞与 30D6F 返回前缀

基线 `9f4911c`。按原共享函数闭包迁移，不以剧情或角色
编号决定执行。现有连续GF bank、实际MAPW事务、
唯一数值roster及随机数owner不被替换。

## 原语义与实现

- `35449..35467`：31E85写variant4（清EE39相对PC
  及AH，不清AL），11099写50，31EB2写phase16。
  `beginDelay`在AI数值commit之前staged；`complete`
  保留既有正式数值delayUpdates字段，避免创建第二个
  独立倒计时。明确拒绝未迁移的锁/特殊phase组合。
- `3362A`：B5F9是方向而非WSK编号，5898C/58990
  由2F405附近读取ORC前两个dword，为party/enemy
  direction。每次主扫描设置party方向、调用31E71
  AL/AH gate/GF，随后无论是否画帧都递减11099一次。
  计数0时调用33B3F、恢复enemy方向、31E85 variant2、
  30D6F。最后一帧保留，不能额外立即draw；实际
  GF cursor被清除（不是仅Object.assign丢失delete）。
  `idleFrame`接受明确的phase16 countdown输入并输出
  before/after；`sweepOtherActors`只做GF gate，2FC56
  不执行phase16 countdown。已选普通动作可跨在途
  phase16继续执行；rebind要求真实数字倒计时与GF
  phase一致。
- `33B3F`原普通清理提取为clearOrdinaryReturnRegisters，
  与原行动回家共享phase/flags/actionBits掩码。
  迟滞的无action-owner子集无需额外释放锁，不把
  其他特殊phase21当正常结束。
- `30D6F..30DD4`原返回前缀：10A59非零时复制F159
  至10A59并return；否则10419非零、flags bit3
  pending HP、bit2 defeat依次提前return。普通路径
  清flags17/18，132F9右移1，21867 mod63，余2进入
  30DDA..30E5B路径反应。其他余数直接return。
  `OriginalBattleReturn.planOriginalBattleReturn`是
  可复用纯规划服务，保留实际draw和nextCursor；
  2FA8A原入战初始化清10A59及10419，实际seed写0。
  `ChnaBattleSession`当前只在已证实3362A终止调用
  接入planner。原动画恢复writer(321FF/F4)及余2
  路径服务尚未接通；明确拒绝，不消耗提交的RNG，
  不自动改成普通返回。并非所有30D6F调用点已迁移，
  phase11/15、死亡回调和其他所有者仍待接。
- 原主扫描的完成阶段在同扫描进入后续idle gauge；
  对phase16使用一个staged numeric patch（key/
  before/after/gauge/flags）及真实return RNG，
  先完成GF及2FBCC，再发布当次更新；BattleRuntime
  不再重复递减native countdown。其他原数值兼容
  路径不改变。普通后续gauge仍沿用已有有界数值
  advanceGauge，完整31C75资格/行动选择未闭合。
  回调期间不推进另一个actor的倒计时；本轮也不
  宣称受击中断、死亡/revival、持续效果和延迟相互
  作用的完整状态机已经实现。

## 实际资源见证

`verify-phase16-126.mjs`复用97的真实CHNA
scene192/ref984/ORC108与明确level30/高HP/
防御/学习技能种子。保留原MAPZ 251/279/290
三条技能、原GF、原ORC、原LE随机流；对每个技能
使用5052..5112步长4共16个显式游标，共48次。
不是48个不同遭遇，不是自然战役等级可达性证明。

- 27/48完成一次完整phase16，三个技能各9次，
  每次50主扫描计数，共1350次有效终止组更新；
  验证前49次gauge冻结、每步原方向、跨普通
  攻击不递减、最后phase0/variant2方向复位。
  每个实际return消耗一个mod63，half 999→499，
  同扫描增量后503；实际rng进入MAPW之前的游标
  与原流独立抽取一致。
- 18/48在AI选择直接撤退phase10时明确停止，
  尚未进入迟滞阶段；3/48在迟滞第50次即将结束
  时真实mod63=2（起始5052，返回游标5108），
  49次有效更新后原子停止，当前帧GF/MAPW/
  数值/RNG均保持未提交。记录每个失败种子，
  不跳过随机分支。总计1497次已提交delay更新。
  无完整胜利/战果提交宣称。旧97数值撤退路径的
  成功验收保持兼容，不能冒充新的连续phase10。

## 回归

790/790核心(+4)：30D6F所有提前返回的优先次序、
普通/余2随机分支、phase16 gate/倒计时/方向/
cursor reset及独立GF sweep、连续bank rebind。
1027静态依赖零违规。47原固定连续请求全部提交
（全部败北返回；131 phase1/16 phase11/5 phase15，
零旧数值动作），旧47固定数值请求全部提交。
原三个高等级物理战斗31次及三装备战斗35次物理
+1 stock均六胜利提交；11 phase15动作三胜利；
phase11有普通引用68个中67完成，旧97三撤退
技能/数值撤退、两装备效果回归通过。
本轮未重跑125自然开场全链、Chromium或415/621
世界广扫，沿用明确标注版本的历史见证。最新独立
HTML构建通过，标准Vite缺vite/client，Vitest
权限拒绝，核心编译/离线核心测试回退。

## 后续共享根因

phase10必须统一普通AI撤退(35468)与30D6F
路径反应的实际33D0B/1D10F/33091 lifecycle：
原共享40路径池、实际目标raw-row remainder
（两类anchor不同）、GF与占地、到达/无槽退场、
奖励排除差异、递归30D6F随机分支，不把现有一次
性数值撤退计划当完整连续执行。随后将其用于其它
已证实30D6F调用点，推进完整31C75非零阶段及
effect/death/HP显示/input。原185表项仍179P/6D，
261已知入口地址/74直接证据关系。没有IDA全量
函数导出、DOSBox差分、真实战斗渲染/音频或
完整自然战役通关。无整体完成百分比新估算。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-phase16-126.mjs "$T" "$R/delay-126.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed-126.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/physical-126.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/equipment-126.json" --continuous --equipment
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-126.json"
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-126.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-126.json"
node tools/verify-chna-withdrawal-97.mjs "$T" "$R/withdrawal-126.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player126.html"
```

## Batch132 勘误（后续原字节复核）

30D6F在30D88 RET结束，只更新非零暂存GF字；
30D89为独立五队伍槽反应入口。本文中30D6F
随机退行/递归描述及对应敌人反应奖励推断已被
Batch132纠正。原历史验证数据保留，不再作为该
返回函数的语义裁判；参见 MIGRATION-132.md。
