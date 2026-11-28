# Batch 121：原敌方动作执行与实际战斗槽登记

基线 `6ee19b1`。本轮将正式敌方 phase15 与玩家
phase15 统一到同一 action/FA/效果池事务，而非针对技能号
另写伤害过程。全阶段调度仍是明确剩余工作。

## 原证据与实现

- @352F7/@35592：重用原 AI 选择、原七库存槽、随机抽取。
  355CA 清低word，355D4设置80000h串行标记；敌方
  phase15 使用该规范化动作。@356DA 的 ABCD 全体队伍
  不抽mod5；直接目标保留实际mod5及fallback cursor，
  恢复组保留先选择再覆盖self的既有契约。
  `BattleRuntime.actEnemy` 可显式接入 `Phase15StockContext`；
  选中phase15则调用 `executePhase15Stock`，不先计算旧伤害。
  不支持的目标形状、脚本/服务错误记录block，绝不回退数值
  命中。其他phase仍由已有数值路径处理，不宣称已迁移
  phase1/11原动作演出。
- @332B8：共享执行器按source side选ABCD或FALL，按
  原槽顺序且排除bit2/bit3/bit21/type3。共用
  `commitPhase15Effects` 校验身份后一次提交HP/RNG/
  效果槽，AI库存、target draw、fallback与action计数
  单次提交，保留ORC enemy ordinal不被map slot污染。
- `ChnaBattleSession.phase15Transaction` 统一玩家技能/
  敌方原动作的脚本、MAPW暂存、原PRNG、palette。
  无preserved MAPW actor也可建立真实空draft，不凭
  空行为表拒绝合法phase15。只有非空原preserved bank
  安装旧idle MAPW回调。原动作仍同步执行；未实现完整
  2FBC1/31C75/30D6F并发。Web新增明确「原动作·敌方 AI」
  入口，保留显式标注的数值模式。
- @300E8与@2FB4C：`OriginalCombatSlots` 从实际MAPA
  全记录及正式交换后roster登记五队伍槽、敌人实际
  map slot、非战斗resident；按原count追加20效果槽，
  记录初始FDD9=80080004h，type3/7来自现有正式数值
  pool。FA分配后同步type7投影。未知原追加ID不编造，
  也不把整个登记称为完整动画/内存bank。超过200的
  有界投影、缺真实绑定、unknown all-match明确停止。
  ID选择按原先/全部槽顺序；先匹配到未迁移的resident
  不会错误跳到后续重复ID。
- @1F814->1CBC9：CHNA15的live type edit写CEF9，
  原本还会GF刷新和占地更新。本轮在正式combat actor
  上实际调用GF并记录有序type edit；不只是修改type
  数值。无GF时清cycle位。未完整实现原occupancy及
  非combat/effect GF。显式type修改若动作结束未恢复
  原类型，拒绝直接丢失这项修改；临时0->7->0受支持。
  本轮不追action119的专用分支，使用实际其他actor绑定。

## 真实资源测试

`verify-enemy-phase15-121.mjs` 扫描所有原ORC中具有
phase15库存的encounter，在实际MAPA找ID和锚点/镜头几何
兼容的header，使用原GF/WSK/CHNA/RNG。明确诊断battle
请求、高HP/防御低攻击lead，非自然剧情可达性。
实际AI选择不指定stock或技能；每条成功动作从动作前的
随机游标复核原AI decision、精确库存cell扣减、ABCD无
target draw或直接mod5、numeric/slot身份、RNG以及
staged MAPW次数；不宣称独立DOS oracle。

- 38个有兼容资源的encounter；36个各成功3条原AI
  phase15，合计108、18种action、22960次续接、43075
  GF帧、108目标回调。原49/62遇既有特殊状态/奖励字段
  guard，未进入普通战斗；不将其计为动作脚本失败。
- 针对原action119库存引用的两真实encounter46/47，
  明确原SM双成员fixture，24条真实AI原动作、2124续接、
  4112GF帧、24目标回调；其中4次实际选中action119。
  scene368 slot12、scene577 slot16 的实体397真实
  type 0->7->0，每次GF刷新后原类型恢复。原双槽
  诊断仍71/72，因为缺该真实绑定；跨上下文合计72/72
  有成功动作体见证。不是全自然战役或所有原合法参数。
- 原action31库存双成员复核：原encounter4、12条AI
  动作、228续接、438GF帧、18目标回调。6次ABCD
  实际按slot0,2命中，未消耗额外target draw。另6次
  单体。合计新增实际AI诊断动作144、150目标回调；
  上述定向试验与广扫可重复同种原动作，不计为144个
  不同动作或不同战斗胜利。
- 72个独立动作体仍71 end /1 stopped、2789回调、
  3782GF帧、66 hit。新增真实type写GF改变部分帧数。
  119正式player技能回归：11动作、422续接813GF帧、
  16命中独立数值复核、3胜利和原战果提交；120效果
  交互17动作、34目标回调及原倒计时恢复仍通过。
- 766/766核心测试（+4）；测试包含槽登记、20效果槽
  分配/释放投影、重复ID优先序、unknown all-match、
  GF类型写和实际ABCD两槽hit/PRNG。1021静态依赖零
  违规。固定415两策略344 end/48 battle/21 stopped/
  2 budget；47固定battle全提交；额外direct三例
  有2提交，0x5225败北音频恢复需 prior configuration
  仍停止；不隐藏这项诊断。621头322 field/295不适用/
  3停止/1合法暂停；packed114回调37085指令。
- 原分派185项仍CHNA113 P/6 D、MAPW两表各33 P；
  240已知原入口、47直接证据关系，不等于240独立
  IDA函数。无完整函数图或原DOS差分。
- 独立HTML构建及Chromium110原启动/地图/交互回归
  成功，无pageerrors/network；新AI入口在Node正式
  owner验证，未完成浏览器战斗演出E2E。标准Vite
  缺vite/client，Vitest permission denied；core回退。
  未重跑自然完整首战或全主线，CD音频仍未验证。

## 下一阶段

本轮解决phase15动作体跨上下文覆盖和真实AI入口，而非
宣布整个战斗完成。应迁移原330D1 phase11及31EC3/
31FBD phase1/2的共同准备/命中/恢复，通过真实连续
31C75调度统一选择、锁、动作、type7效果实体和原回调
时钟。当前非combat/GF、occupancy、unknown appended
IDs、MP数值及剩余6 D仍是明确阻塞。不要为个别关卡
增加临时runtime白名单。

## 复现

```sh
npm run build:core
node tools/verify-enemy-phase15-121.mjs "$T" "$R/enemy-phase15-121.json"
node tools/verify-enemy-phase15-121.mjs "$T" "$R/enemy119-121.json" 119 --multi
node tools/verify-enemy-phase15-121.mjs "$T" "$R/enemy31-121.json" 31 --multi
node tools/verify-battle-actions-120.mjs "$CHS" "$R/action-bodies-121.json"
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-formal-121.json"
node tools/verify-phase15-status-120.mjs "$T" "$R/phase15-status-121.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-121.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-121.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-121.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-121.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-121.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player121.html"
python tools/verify-engine-browser-110.py "$R/player121.html" /path/to/CHS.zip
```
