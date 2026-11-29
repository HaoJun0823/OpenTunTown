# Batch 122：phase11 临时效果实体与共享战斗事务

基线 `e764578`。目标为原330D1动作处理簇，不为技能/场景
编号添加专用引擎路径。玩家与敌方共用已有phase15 stock
事务、FA numeric、原RNG、效果池和提交；普通攻击及原完整
31C75仍待迁移。

## 原始证据与实现

- 330D1读取caster 64299高word的已分配槽；首次调用
  33296按追加的20槽找type3，写入临时槽关联。复制
  11099低word GF，14F19、116D9、10739、15239、
  96CA及方向、位置；设置type12、phase12、screen base
  0。原33295 phase12入口直接RET。当前有界事务
  `executeOriginalStock`建立真实匿名slot，而非虚构ID。
  GF初始必须自行建立合法FD资源及geometry；原effect
  复用后的所有陈旧寄存器及14F19高word特殊处理尚未闭合。
  临时numeric profile借原caster HP作为现有数值核校验载体，
  不声称临时实体实际拥有这些HP；只投影复制的stock
  power/level、清洁source status及非后排属性，临时profile
  不进入正式roster。未知原effect ID仍未填造。
- 33221清临时FDD9 cycle/FA；31E71执行AL/AH gate和GF，
  332B8扇出目标，3200D仅在FA时执行原数值效果。
  GF周期结束33252释放type3/GF/phase，再到33B3F、
  31E85、30D6F。新 `phase11Frame`实际解释原GF
  并使用FA而不是固定计时完成；`OriginalBattleActionOwner`
  处理共享命中。临时bit2不是战斗者败北；数字源与实际
  caster归属明确分离，日志保留临时槽及hitMarkers。
  返回时清除临时actor/profile，恢复原caster owner。
- 33296/35CBE共享20槽：临时type12占用必须被持续
  type7分配排除，首次空槽按原顺序，动作结束仅释放
  临时slot。满池原fallback覆盖尚未迁移，明确拒绝并
  不提交HP/MP/RNG/库存/MAPW/效果池。原GF其他actor
  sweep及MAPW是既有serial有界投影，并非完整31C75
  并发或type7真实GF/occupancy；原持续状态倒计时仍由
  idle owner负责。
- 324B1原bit16设置MP recovery latch2并绕过阵型分支；
  3209F先settle prior HP，再设置FDD9 18h及显示marker
  40000000h，增加12CB9 MP并按12FD9 cap。共享
  数值核新增实际MP/maxMp可选列和resource='mp'；
  E0010000高word的已观察形状，保留原随机bonus，不将
  MP写成HP恢复。不绑定MP的敌方明确停止；legacy未放宽。
- `prepareSharedStock`保留原目标和库存检查，明确原
  phase11 HP area recovery选择ABCD，复用332B8五队伍
  槽顺序，FALL仍为敌方目标表。没有实现原完整PDA选择器，
  不启用未证实的敌方全体恢复。选择前不消耗随机。
- `ChnaBattleSession`与 `BattleRuntime`共享stock事务，
  扩展既有原动作UI入口到phase11/15；保留旧phase15-only
  API的缺省参数用于历史复现。正式动作日志历史属性名
  phase15保留兼容，新增phase=11/15及temporary元数据。
  其他phase仍采用有界旧数值路径，绝非全部原主循环。
- 旧action9回归暴露实际随行type17->20->0的明确CHNA
  类型写入被旧persistent guard拒绝。复用原type+GF，
  正式commit允许已知普通0/17互转并保留实际entityType；
  不无条件丢弃修改。永久type7/隐藏及其他生命周期继续
  拒绝；合成及实际原技能回归。此修复不是按action9放行。

## 验收

- 72个phase11 ORC定义实际MAPZ引用扫描；68有普通
  item/skill引用，67执行结束、1选择阻塞（action3
  物理stock旗标）。另4无普通MAPZ引用（4/6/48/95），
  不宣称未覆盖原特殊调用可达性。真实CHNA2/ORC2
  场景202、显式诊断HP/MP/已学技能或携带物品种子。
  1635有界动作回调、2606GF帧、81目标命中回调，
  15定义分配持续状态、6MP恢复。单次MP/物品扣减、
  temporary回收、effect不占同槽、失败无提交、正式
  world不变等断言通过。
- 四种ABCD HP恢复定义在实际双成员原队伍中全部完成；
  68回调、128GF帧、8目标命中，真实slot0/2顺序。
- 122个匹配原ORC库存与实际MAPA几何的phase11候选
  遭遇。104个执行310个真实AI phase11动作（19种定义，
  5600回调、17426GF帧、310目标回调），原AI decision、
  库存、target draw、RNG复核。17受既有特殊状态/奖励
  guard拒绝，1在诊断步数内没有phase11执行见证，不
  将其计为已成功。该扫描不是自然请求归属或完整战役。
- 原phase11 GF425闪避/加速两动作均17次临时draw、
  29总体GF帧、一次FA、先占pool0而持续效果占pool1。
  临时槽释放后，持续状态期间phase15共17动作、34目标
  回调，两个效果原有idle寿命和属性恢复通过；不把动作
  回调误作原31C75 effect tick。
- 修复旧普通类型提交后原phase15正式11动作、422续接、
  813GF帧、16命中复核、3胜利及CHNA战果提交均通过；
  旧双槽动作体71结束/1缺槽停止。121多槽119见证未
  被重新宣称为本轮重新运行；独立31C75 timing未认证。
- 772/772核心（+6）；新增GF gate/FA/slot释放、临时
  槽排除、满池回滚、无marker/无geometry拒绝、MP cap/
  formation bypass、普通type提交测试。1021静态依赖零
  违规。固定415组两策略344 end/48 battle/21 stopped/
  2 budget，47固定战斗全提交；旧额外direct败北
  音频配置缺失仍停止。621正式header322 field/
  295不适用/3 stopped/1 paused；packed114回调37085
  指令。全185分派项仍CHNA113 P/6 D与两MAPW各33 P。
  247已知原入口、54直接证据关系，非247独立IDA函数。
- 独立HTML和旧普通启动/地图/接触Chromium回归；
  新战斗路径在Node核心验证，未做浏览器逐帧战斗E2E。
  标准Vite缺vite/client、Vitest permission denied，
  采用core回退。无完整IDA/DOSBox对照、自然通关或CD
  音频。未把执行见证换算为整个游戏完成率。

## 后续函数簇

优先31EC3/31FBD普通物理攻击及原power准备、phase3/4
返回和30D6F，接到同一正式actor/slot/FA owner；
然后完整31C75调度、phase22..26真实效果实体和共同帧服务。
特殊高word/满池覆盖、无引用phase11和原PDA选择另按原
入口证据处理。避免继续添加独立数值捷径。

## 复现

```sh
npm run build:core
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-stock-122.json"
node tools/verify-phase11-stock-122.mjs "$T" "$R/phase11-multi-heal-122.json" --multi-area
node tools/verify-enemy-phase11-122.mjs "$T" "$R/enemy-phase11-122.json"
node tools/verify-phase11-status-122.mjs "$T" "$R/phase11-status-122.json"
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-formal-122.json"
node tools/verify-battle-actions-120.mjs "$CHS" "$R/action-bodies-122.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-122.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-122.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-122.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-122.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-122.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player122.html"
python tools/verify-engine-browser-110.py "$R/player122.html" /path/to/CHS.zip
```
