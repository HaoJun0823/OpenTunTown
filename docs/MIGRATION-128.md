# Batch 128：原 type7 持续效果的 phase5 / 22..26 生命周期

基线 `a8d52a7`。继续关闭原战斗共享函数簇，而非
增加角色、技能或剧情的专用规则。

## 原证据与实现

- 35CBE 调用33296从同一20个保留槽分配，写type7、
  GF404、EE39=0、phase5、elapsed=0，并复制实际
  callback源的map anchor、目标、准备power/level。
  现有BattleEffectPool仍是唯一分配/数值owner；
  continuousFrames为每个实际分配附带原phase/GF/
  lock寄存器投影。不创建虚构实体ID或第二套timer。
  phase11的临时type12与type7继续共享池及预留规则。
- 31E71和2FC56：新增匿名GF404 carrier复用现有
  battleAnimationGate/battleStep。原35CBE没有写
  B5F9方向；实际404各方向流一致，执行时逐方向
  验证等价，以代表方向0求帧。初始未拥有列以
  sentinel表示，要求实际GF建立完整图像和geometry；
  不伪造ID、方向或未提供的native frame。所有
  GF位移、未知linkedScreen/tint分支保持拒绝。
  2FC56仅推进AL/AH/PC和图像，不推进phase5计时。
- 32C6F调用31E71，再递增13939，比较13C59；
  检查10419及flags26/27等准入。在本轮已拥有的
  type7直目标、零费用分支，32E5A为实际目标取得
  引用锁，310CB计算接近地址，32EF8/32F02切
  下一phase/variant4、PC清零。计数不在该scan
  扣减，而在下一次主scan执行。效果carrier不
  假装移动至该地址，完整占地/全寄存器仍未闭合。
- 32D9F目标失效走3040D/303BF侧别扫描；
  party按实际slot，enemy按ORC binding顺序。
  phase22置remaining0并保留原target；其它
  phase采用第一合法target。无可用target不
  制造一个替代ID。本轮该分支有合成核心测试，
  尚无原资源完整失效/retarget战斗见证。
- 3397E phase22检查remaining及0x381状态掩码，
  调32064共享numeric hit service，清理后回5。
  phase23/24/25/26分别行动槽限制、回避、攻击、
  速率效果；先判remaining为0，再执行扣减。
  339F8退出，恢复三个原base属性并清低status
  word、释放确切目标锁，type7归还type3池。
  周期性HP仍由既有settleHit压缩显示边界，
  尚非完整32064/321FF/30D6F的中断/死亡服务。
- 新OriginalEffectClock是纯计划服务；BattleRuntime
  持有同一roster及effect pool，先stage普通槽
  gauge/delay/exit，再执行实际后置保留槽顺序；
  将numeric/phase/GF/lock/RNG和后续MAPW callback
  整体提交。保持主scan前后唯一owner，不执行第二
  次数值计数。实际效果锁投影为目标10419计数，
  action transaction可以在已有type7锁的情况下
  申请/归还自己的direct lock。特殊迟滞/退出组合
  仍受原bounded guard限制。兼容模式保留此前
  collapsed clock，不在连续模式悄悄回退。

## 本轮真实资源见证

`verify-effect-clock-128.mjs`：真实scene192/ref984/
ORC108，原MAPZ技能192/206/196/253/293/304/187/
267/273（selector4/11/2/12/5/1/8/9/10），每个
使用原流5052/5056/5060三种游标。明确level1、
高HP/防御、低攻击测试种子，实际native stock、
普通动作、MAPW、原GF404，不是自然战役等级可达性。

27组均满足预期：22组实际分配25个持续效果，
25个全部释放；5组为真实mod3=0，合法不分配
（不是阻塞或通过伪造随机种子规避）。九个选择器
都有完整生命周期见证，六种效果均覆盖。逐帧核对：

- 14748个主scan效果槽更新；其中11310次phase5，
  3438次进入后续phase，3413次有效效果执行、
  25次终止释放。24次实际周期伤害。
- 11310次主scan GF draw、11912次动作期间GF draw，
  后者不改变remaining/elapsed/scans/phase。
- 376个实际选中动作（含5个合法不分配）。
  每个释放的效果按原初始remaining、interval独立
  验证生命周期 `(remaining+1)*(max(1,interval)+1)`，
  与25次实际终止tick一致；目标锁计数、原属性/
  状态清理和实际随机抽取逐一通过。不是27次完整
  战斗胜利；目标是首次已分配效果全部释放。

## 回归

804/804 core (+8)：五类非周期phase、周期phase、
目标bit28等待、cure差异、ORC顺序retarget、
多槽锁、失败原子性、匿名GF404 gate。1042条
静态依赖零违规。47固定连续战斗全部战果提交，
131 phase1 / 16 phase11 / 5 phase15；47旧
数值固定战斗仍通过。31+35物理动作六胜利，
11原phase15动作三胜利；phase11仍67/68普通
引用完成。127原48阶段样本及三次完整退场战斗
继续通过；旧120两组状态效果兼容回归通过。
最终版核心、固定、真实效果以及phase11/15、
旧状态/旧固定已复验；其余在本轮最终目标顺序
修正和无效果tick优化前运行，明确不冒充全链重测。

独立HTML构建通过，标准Vite缺vite/client，
Vitest无执行权限，使用既有离线核心回退。
本轮未重跑自然开场、Chromium及全部世界/资源
广扫。未完成原机DOS差分、全量IDA导出、CD音轨。
原185分派仍179P/6D；273已知入口、102直接关系，
不是独立IDA函数完成计数。

## 后续

批量推进32064/32239/321FF/30D6F、phase18及
保存动画/死亡/复活/HP显示服务，使真实中断、
目标锁、type7实体与正常战斗共享同一生命周期。
本轮仅type7直接零费用phase5子集，不代表通用
phase5 MP准备/area锁、所有26 phase并发、真实
终局帧、满20槽overwrite或浏览器战斗画面已闭合。
无整体完成比例或日期的新估算。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-effect-clock-128.mjs "$T" "$R/effects-128.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed-128.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/physical-128.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/equipment-128.json" --continuous --equipment
node tools/verify-phase10-127.mjs "$T" "$R/path-128.json"
node tools/verify-withdrawal-continuous-127.mjs "$T" "$R/withdrawal-128.json"
node tools/verify-phase15-status-120.mjs "$T" "$R/legacy-status-128.json"
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-128.json"
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-128.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/legacy-battle-128.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player128.html"
```
