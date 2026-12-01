# Batch 127：原 Phase10 共享路径、递归返回与退场

基线 `4f460c0`。关闭126实际见证的21组phase10
阻塞；复用同一40x500路径池与原marked-path planner，
不引入角色/剧情特例，不将退场当作HP击杀。

## 原函数簇

- 35468：bit21、条件清奖励低word（retreat rate<10）、
  gauge0、保存home、31E85 variant4、30D6F、
  1C756、33D0B及31EB2 phase10。AI选择保持实际
  原decision RNG；新增真实30D6F RNG消费。
- 30DD9（126文字30DDA是同指令的ModRM字节）：
  mod63==2设置bit21/home/variant4，再递归30D6F。
  按调用栈反序执行1C756及33D0B；随机路径使用
  ORC rawHeader[4]，AI用[5]，两类不混用。
  原target是当前map pointer减其raw byte stride
  余数再加anchor raw余数，而非tile坐标的x替换。
  原30E56调用32B9F的全局选中party gauge/cursor
  副作用尚未迁移；其他30D6F调用点仍待接入。
- 33D0B调用1DCF6、1DCCC、1CD03；战斗模式零
  footprint。复用原marked search、first-free和
  writeOriginalPathBuffer。递归外层search覆盖
  F479而不释放内层原busy byte；满40槽则无
  descriptor、E4D9相对-2；正常search相对+4。
  每步PC相对-2，未伪造完整MAPW PC/occupancy。
- 33091每次主扫描直接调用1D10F（不经AH门控），
  使用同一readOriginalPathStep/commit/free服务。
  相对字节组合、screen base增量及实际GF draw；
  FF释放且不额外draw。无槽或到达即type3，
  清bit21，33B3F普通清理。若到达时FF未消费，
  原descriptor与busy保留至reset，不能提前释放。
- `ChnaBattleSession`只持有一份map draft原路径池，
  combat F479作为外部carrier；MAPW可见同一
  allocation/busy/cursor。nativeExit是数值roster
  的生命周期标签，实际bit21在GF bank，避免把
  动画flag误塞进严格HP kernel。攻击选择/area hit
  排除退场actor，其他actor GF sweep不消费路径。
  主scan内phase16 return hook按真实slot顺序运行，
  后扫描槽的FF释放不能改变早期分配结果。
  同一事务GF/路径/RNG/MAPW均成功才发布。
- 终局逻辑判定排除正在退出者；Web host有界
  terminal drain等待所有退出槽type3才发布战果，
  不再继续普通行动/gauge/effect选择。该drain
  不是完整原DOS战后循环；真实结束帧待迁移。
  普通AI低HP撤退奖励排除，与随机return退出
  保留奖励分别验证。连续模式保持兼容数值路由
  分离，无数值撤退捷径。

## 实际验收

- `verify-phase10-127.mjs`：完全保留126的三实际
  技能×16原RNG游标。27普通delay、18直接
  retreat、3随机reaction，48/48目标阶段成功；
  原21阻塞全部解决。1500个迟滞更新（30×50）、
  402次phase10 path更新。独立检查原byte/cursor/
  位置、RNG与类型；21个退出终点均
  仍保留原busy descriptor。3个反应各多一次实际
  mod63递归抽取；从同一seed重放。
  不是48次胜利，都是有界第一目标阶段验证。
- `verify-withdrawal-continuous-127.mjs`：真实
  scene192/ref984/ORC108，三条实际MAPZ技能，
  显式高等级、高HP/防御种子，各完整战斗7动作、
  128主扫描、69路径更新；三敌分别随机reaction
  和两次AI退场，HP不变，三胜利结算并正式@@
  提交，恢复type3、money+28、XP30、创意8、
  RNG一致。3次为同一遭遇不同技能，不代表
  自然战役可达性或三个不同关卡。
- 796/796 core(+6)：first-free/终止FF保留、
  零长度/满池、递归覆盖不释放、原slot顺序、
  坏buffer原子拒绝、随机与低HP奖励区别。
  1032静态依赖零违规。47原固定连续战斗与47
  旧固定回归均提交（原固定均败北返回），131
  phase1/16 phase11/5 phase15，0其它；66物理
  动作六诊断胜利，另11 phase15动作三胜利，
  phase11 67/68普通引用见证，旧97撤退回归。
- 独立HTML构建成功。标准Vite缺vite/client，
  Vitest权限错误；核心编译与离线测试回退。
  本轮未重跑125自然开场、Chromium、415/621
  广扫；历史证据不冒充本轮结果。旧126探针以
  旧阻塞作为验收条件，请在126提交复现历史，
  当前使用127的新验证器。
- 185分派仍179P/6D；266已知原入口、89直接
  证据关系，非266独立IDA函数。无全量IDA、
  DOSBox差分、CD音轨或完整自然战役结局。

## 范围与剩余

phase10仅普通敌方退出，显式拒绝未拥有的目标锁、
位移、特殊phase21及未迁移saved-animation writer；
递归预算32，路径/帧有限安全边界，完整native
occupancy、battle-end时序、32B9F全局party选择、
剩余30D6F调用点、并发phase及type7实体仍待闭合。
现有路径服务已复用，不能据本轮把所有26 phase
或185分派项标记I/V。下一步应按实际函数簇批量
推进状态池/死亡/HP显示、动作返回与选择，不再
单独围绕某个技能或场景追加代码。

## 复现

```sh
npm run build:core
npm run test:core
node tools/verify-phase10-127.mjs "$T" "$R/phase10-127.json"
node tools/verify-withdrawal-continuous-127.mjs "$T" "$R/withdrawal-127.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed-127.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/physical-127.json" --continuous
node tools/verify-physical-123.mjs "$T" "$R/equipment-127.json" --continuous --equipment
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-127.json"
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-127.json"
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-127.json"
node tools/verify-chna-withdrawal-97.mjs "$T" "$R/withdrawal-legacy-127.json"
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player127.html"
```

## Batch132 勘误（后续原字节复核）

30D6F在30D88 RET结束，只更新非零暂存GF字；
30D89为独立五队伍槽反应入口。本文中30D6F
随机退行/递归描述及对应敌人反应奖励推断已被
Batch132纠正。原历史验证数据保留，不再作为该
返回函数的语义裁判；参见 MIGRATION-132.md。
