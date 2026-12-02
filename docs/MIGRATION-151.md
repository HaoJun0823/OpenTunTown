# Batch 151 — 真600计数、8B2A主派发证据及被动效果接续

基线 Batch150。继续通用原EXE语义迁移，不修改原数据，不以剧情ID或角色ID白名单准入。

## 原版证据

- 31C75主扫描在检查FDD9.bit31、CEF9!=3后，根据D539.high分派。31CC0写8B2A=EBX（物理槽字节偏移），31CC6调用非零phase，31CD2恢复EBX；phase0走31CDD/31E71不写8B2A。2FC7E只比较物理offset是否等于8B2A，并不需要该offset仍存在可绘制actor。释放的type3效果槽仍是合法继承值。另341D4胜利流程3422A/34469有8B2A写入，不能把该寄存器在完整游戏中假定固定。
- 330D1 phase11临时GF actor使用独立槽，33271重读8B2A恢复caster；因此不能拿proxy或currentSlot代替最后主扫描寄存器。现有串行action并不等价于完整31C75并发扫描，仍使旧证据失效。**未采用猜测的串行动作最后槽更新**。
- 34998内层5C调用2FC56/2FBC1；2FC56普通type7只走31E71 GF，非主扫描32C74/3397E计数、伤害与状态分派。2FC7E排除最后主派发槽，即使是效果槽。GF404被动phase5帧不改变elapsed/remaining/scans/target或数值属性；回调冻结的bit26也必须写到真实效果flags而非常量保留行。
- 证据来自用户提供的原EXE LE指令及IDA函数引用。未分发机器码清单或IDA导出。

## 实现

- OriginalDispatchLatch明确物理slot/byteOffset，区分显式初始seed和真实已提交main-scan。已迁移的phase10、16、type7及type20主扫描记录最后实际执行的非零phase；成功提交后才能更新latch，普通GF/内帧不能更新。串行action/stance继续invalidate，后续实际非零主派发可恢复有效证据。空扫描不伪造写入。
- sweepOtherActors允许明确已知的隐藏/非活动行及受控被动效果row作为8B2A排除；不创建假actor。未绑定currentSlot依然拒绝。
- OriginalInterludeFrame允许独立的未锁定phase5 effect bank，检查真实物理池/type/flags/phase及无重复槽。冻结/解除写实际effect flags。跳过8B2A对应效果；其余效果只走GF。原脚本与MAPW同步机制不变。active impact、锁定22..26等回调范围仍fail closed。
- BattleRuntime.commitNativeInterlude检查效果数量/身份/target/elapsed/remaining/scans及非GF列，才发布GF载体和背包/RNG/隐藏敌方。正常@@后既有numeric effect clock继续。无虚假hit、withdrawal、HP、gauge或额外计量tick。
- 测试覆盖字节偏移、无效phase/slot、phase0不写latch、phase16返回后保留最后派发证据、内帧不改该证据、释放行排除、两被动效果中一行跳过另一行GF门控，以及不完整/锁定效果拒绝。

## 实际原资源完整计数

tools/verify-timed-battle-151.mjs 保留原 CHNA1/40000, scene274, ORC9, (600,1013,9,40278)请求。诊断使用真实原始地图/敌人/GF/脚本/AI/RNG，显式flag56、125×2、初始8B2A=slot2、mode1/currentOffset20/secondary34；仅为了活到回调，将原始单人lead HP/maxHP设4000，不改变敌人、攻击力、技能、原资源或倒计时。无自然剧情履历或DOS时钟结论。

- 实际推进599个现有连续serial-host主扫描和12次敌方动作、939个resumable action boundaries，动作过程中timer/主扫描不变。到期真实phase5效果写8B2A=492（槽123，poolSlot1），不再依赖失效初始seed或猜动作slot。早期探针发现原主动效果使5C拒绝，补齐被动phase5 owner后完整通过。
- 正常嵌套@@：123角色命令、68内帧、4对话，原546隐藏为type3/位置22200，HP60及非撤退状态保留；道具125从2变1，寄存器恢复，counter=0，引用1013不变。
- 持续伤害效果进入时elapsed203/remaining1/scans413；其正好是继承8B2A行，68帧中整个numeric及native effect载体不动（临时freeze除外），HP/RNG和主扫描数也不动。发布后同一battle继续到609主扫描，效果scans423，计时恢复，原始输入世界未修改。
- 未执行本组最终胜利或败北；Batch150缩短计数两组败北接续另重跑通过。见docs/validation/timed-battle-151.json。

## 限制及验收

944/944离线核心测试通过，1190静态依赖零违规，核心TS编译通过。完整600诊断、Batch150回归及11地图/23拒绝存档回归通过。
正式正计数70入口保护保留。184P/1D不变：本轮实际host主扫描不等价于原DOS完整3012C节奏。仍需迁移真并发动作派发、首次flag56教程0205、模态与延期freeze重试、初始8B2A跨场景生命周期、锁定效果/impact及真实主线队伍、内帧HUD/音频/行栅精确时序。不得把本轮诊断HP4000种子作为普通玩家数据。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-timed-battle-151.mjs "$T" "$R/timed-battle-151.json"
node tools/verify-timed-battle-150.mjs "$T" "$R/timed150-regression.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed151.json" --continuous
node tools/verify-engine-checkpoint-145.mjs "$T" "$R/checkpoint151.json"
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player151.html"
```

下一步：以原真实教程/入口及可接续的并发phase扫描为目标，复用本批已闭合的passive effect和完整计数验收；补充自然队伍进入、胜利续演和延期重试。正式播放器不使用诊断参数。

最终回归：47/47固定战斗提交（134 phase1、18 phase11、5 phase15）。原EXE/IDA台账审计通过（185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决）。独立HTML编译通过。标准typecheck/build缺vite/client，Vitest执行权限拒绝；944离线核心适配器不替代标准工具链。
