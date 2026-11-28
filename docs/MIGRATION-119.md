# Batch 119：正式战斗接入原 phase15 动作

基线 `15b4207`。在既有数值战斗 owner 中加入明确选择的原动作
路径，而不是给独立诊断执行器再造一套战斗状态。无角色/场景/技能 ID
运行白名单。

## 共享状态及原证据

- 21A7D 从 EXE 数据段 52398 / 52420 两张对应 dword 表读取
  角色 ID / 战斗 GF，直到 FFFF；2F3E2 原战斗初始化调用该服务。
  队伍 GF 来自真实表、敌方 GF 来自实际 ORC binding。
  `PartyBattleAnimations.ts` 解码并检查映射，`battleActionContext`
  使用正式交换后的 party slots 及真实 enemy sceneEntityIndex，
  从实际阵营/地图锚点与原姿态建立 bounded GF seed。当前仍在
  每个显式动作入口重建 idle GF 游标，不声称保留全部 DOS 连续游标。
- `BattleRuntime.prepareSharedStock` 集中原技能/物品、MP、目标、
  ready actor 选择。`phase15StockChoices` 重用同一检查，
  UI 仅枚举实际已学/持有的、符合条件的原 phase15 资源。
  `executePhase15Stock` 使用当前 roster 和 PRNG，而非独立战斗
  初始状态。脚本 `FA` 回调通过既有 stock hit kernel 执行实际
  HP/效果计算；提交前核对 actor 身份、原目标银行及脚本结束。
  native live slot 与 ORC enemy ordinal 分离，数值提交只拷贝
  HitActor 字段，避免临时 native slot 污染正式敌人序号。
- 2FC56 和实际 preserved MAPW：每个 frame callback 推进原
  GF sweep，并暂存 `battleMapSweep` 结果和 RNG。原 CHNA/地图
  寄存器同时写入尚未迁移的组合明确拒绝；失败不提交任何数值、
  RNG、MP、地图更新或日志。成功才提交，随后现有 complete
  负责既有数值边界。没有再次调用普通数值 stock hit。
- 32D39 / 32E5A、33B3F：校正 Batch118 对 bit28 的解释。
  bit28 **置位**表示持有锁；普通清理先清位，再释放相应锁。
  action bit19 或全体目标对应全槽 bit26 清理；普通单体
  路径减目标锁计数；NOAT/FFFF 或未持锁不减。显式 serial
  stock 选择建立对应锁，结束前释放；重复返回不重复减锁。
- 335B6：原动作脚本体返回后，恢复所保存 BF59/C279、
  33B3F、31E85 variant2/reset cursor；原完整 30D6F
  调度、真实原入退场/并发/绘制缓冲未闭合。旧数值路径仍在。
- `ChnaBattleSession.scriptedStock` 为明确选择的正式新路径；
  现有 `attack` / `enemy` / `item` / `skill` 不自动切换。
  Web 播放器增加「原动作」实验按钮并显示最新回调/帧/命中
  摘要；不是把生成的 GF 日志当作已经逐帧渲染的战斗动画。
  失败明确报错，不回退到数值捷径。

## 验收

`tools/verify-phase15-formal-119.mjs` 使用 3 个真实 CHNA
战斗请求（其中两个不同入口指向同一 encounter），已有原等级8
ORC 成长/技能 fixture，实际正式队伍、敌方、GF、WSK、地图
锚点和共享 RNG。测试 fixture 不等于自然游戏等级/技能拥有权。

- 11/11 原 phase15 正式技能动作结束并提交；422 次回调、
  803 次 GF 绘制帧计算，16 次实际数值命中。
- 每个动作的实际命中入口 RNG 重新独立求值，比较 amount、
  shownHP、random draws 与 counters。保留中途实际 MAPW
  消耗的随机数。确认 MP 只扣一次、动作计数只增一次，
  同一 pending 动作不能重复提交，actor identity 不变。
- 3/3 战斗实际胜利并经原 CHNA 结果脚本结束和正式世界提交。
  不是三个不同 ORC 遭遇，也不是自然剧情通关；其余行动用
  现有普通正式战斗路径，未宣称全战斗时序原版等价。
- 72 个独立 phase15 动作体回归仍 63 end / 8 blocked /
  1 stopped，58 数值命中；修正锁释放后 2667 回调、3610 GF帧。
- 固定415组两种策略仍 344 end / 48 battle / 21 stopped /
  2 budget，47固定普通战斗全部提交；621地图头 322 field /
  295 not-applicable / 3 stopped / 1 paused。Packed 114 callback /
  37085 instructions。
- 核心757/757（+3），1009依赖零静态架构违规；
  原分派表项仍185，CHNA 113部分语义（106已有正式、
  7显式bounded phase15）/6仅解码，MAPW两表各33部分语义。
  226已知原入口地址、43已核对调用关系，不等于226个
  独立 IDA 函数。原1,312函数完整分类缺失。
- 独立HTML构建成功，Chromium110普通启动/地图/接触回归
  通过，无页面异常和外部网络请求。新动作在 Node 正式
  owner 验证，不是浏览器逐帧战斗/新按钮端到端验证。
  标准Vite缺vite/client，Vitest permission denied。
  无IDA/DOSBox；未重复完整自然首战链或全游戏结局。

## 距离完成的判断

执行入口覆盖不能作为游戏完成率。最初的 IDA 报告确认
1,312 函数、约208 KB代码、536叶子，完整函数分类/调用图
尚未取得。当前基础资源和解释器已具备，余下工作按
(1) 原战斗动作与阶段/效果池统一，(2) 共享实体/地图调度
与剩余指令，(3) 存档/媒体/平台服务，(4) 主线到结局及
独立分支回归和原版差分 分阶段验收。无法从批次号或
测试数可靠推算真实工作百分比或完成日期。

下一轮重点是将正式战斗已有 phase23 状态池、完整 hit flags
和原动作上下文合并，并落实真正的帧调度与外层动作结束服务。
之后将敌方及物理动作选择移到同一权威状态；停止维护互相独立
的演出和伤害路径。原6条仅解码指令及原存档/媒体/世界缺口
仍需独立迁移。

## 复现

```sh
npm run build:core
node tools/verify-phase15-formal-119.mjs "$T" "$R/phase15-formal-final-119.json"
node tools/verify-battle-actions-118.mjs "$CHS" "$R/action-bodies-final-119.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-119.json"
node tools/verify-chna-world-97.mjs "$T" "$R/shared-world-scratch-119.json" --native-scratch --native-input
node tools/verify-chna-battle-97.mjs "$T" "$R/battle-119.json"
node tools/verify-packed-mapw-83.mjs "$T" docs/validation/chna-world-83.json "$R/packed-119.json"
node tools/audit-formal-world.mjs "$CHS" "$R/formal-world-119.json"
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py "$T/TunTown.EXE"
npm run build:player -- "$R/player119.html"
python tools/verify-engine-browser-110.py "$R/player119.html" /path/to/CHS.zip
```
