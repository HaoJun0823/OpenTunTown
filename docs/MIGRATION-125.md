# Batch 125：连续战斗GF状态与原地图更新因果验证

基线 `f3bc796`。按31C75 phase0、31E71 gate、
1CBD9 GF映射及2FBCC/34587地图保存闭包推进。
本轮不是修改旧RGBA oracle以声称原版等价。

## 战后画面差异定位

同一pristine开场、输入、自然ref242/ORC1和策略，
在124运行时分别重放旧数值与原串行动作模式：
- 数值模式558个MAPW sweep，旧112两张RGBA hash
  均精确匹配。
- 原动作模式另265个实际动作更新，合计823 sweep。
  同一入战状态、所有HP/战果/奖励/RNG/队伍一致。
  两个战后时点全部不同记录恰为11个mask2保留
  MAPW槽（17/18/19/28/32/33..38），lead/camera/
  palette及其余实体完全一致。最终原overlay与恢复
  后live列、pose、游标逐项相同，无路径释放特殊形状。
- 原30149调用31C75，3014E调用2FBC1；2FBC1
  调2FC27/2FC46，2FC27内2FC2C调用2FBCC。
  34587/345D9/34693保存/恢复mask2实体实际列。
  原地图演员应随战斗更新，不能删除新增动作
  callback以匹配旧的idle-only画面。
  但本轮未证实原机精确更新次数，不认为新hash
  本身就是DOS oracle。

## 实现

- `OriginalBattleActionRuntime.idleFrame`：31C75
  phase0调用31E71；沿用同一AL/AH gate和GF
  draw，按真实live slot顺序扫描，复用2FC56
  内部sweep，idle不排除任何外层actor。非零phase
  仍交原专用owner，未迁移的idle组合显式拒绝。
- `ChnaBattleSession.enableNativeFrames`：新鲜正式
  battle一次建立实际actor GF bank。每次等待tick先
  staged idle GF，再2FBCC，双方成功才提交，RNG/
  gauge仍由唯一BattleRuntime owner推进。失败不提交
  当次GF、MAPW、数值状态。phase1/11/15沿现有
  executeOriginalStock接入同bank，保存实际GF PC、
  delay、movement、pose、direction与tint，数值列
  每次从真实roster rebind；不为每次动作重新seed。
  `rebindOriginalIdleActor` 校验真实slot/id、home、
  position、phase0、锁及合法0/17 type，拒绝需要
  全调度器的持续位移等组合。非普通withdrawal/delay
  或其它未迁移phase不偷偷转回数值路径。原frame
  sound journal仅记录请求，尚无原播放时钟。
- 1CBD9/1CC4B的原生证据：variant2/7按HP<=
  maxHP>>2选择，highword变更则清EE39；不同时
  清AH。旧代码在draw选择新variant时保留旧GF相对
  PC，连续运行暴露无效帧/地图位移异常。现仅切换
  variant时丢弃旧cursor，后续继续实际新GF流。
- MAPW summary记录实际rngBefore/rngAfter及会话
  idle/action来源。用于原始状态、真实RNG游标下的
  回放；不从测试结果制造地图状态。UI提供新鲜
  连续GF战斗入口、等待/动作累计显示，保留明确
  数值兼容入口；连续模式拒绝中途混用数值API。
  连续GF状态持久不等于真实战斗画面渲染，现动作
  仍有界串行，尚非31C75完整并发调度。

## 实际验收

- 47固定原请求连续GF模式全部战果提交（全败北），
  131 phase1/16 phase11/5 phase15，0旧数值动作。
- 三个真实CHNA高等级诊断请求31原物理攻击，23
  party/8 enemy，961动作更新/2501动作GF帧，
  1844 idle/1459 idle GF帧，3胜利提交。
- 三组实际MAPZ装备记录35原物理攻击及另1 stock，
  2050 idle/1691 idle GF帧，1160总动作更新/
  2937总动作GF帧，3胜利提交。该两组为同一实际
  资源诊断而非自然六个不同遭遇。以上验证发生在
  HP-remap修复后，最终加入clock provenance及
  sound cap后再复验。
- 786/786核心（+5），idle gate/双槽、低HP
  remap及反切换、rebind拒绝、正式连续owner、
  MAPW失败整帧回滚。1024静态依赖零违规。
- 旧固定47战斗、旧隔离原物理31、原phase15
  11/3胜利、phase11 67/68普通引用定义通过；
  独立72 phase15 71结束/1原缺槽停止。
  固定415组344 end/48 battle/21 stopped/2
  event-limit。未重跑所有历史scratch/packed/
  621正式头广扫，不冒充当前重验。原185表项
  仍179 P/6 D；257已知原地址/68证据关系，非
  完整IDA函数数。
- 最新独立HTML构建，Chromium110普通启动、地图、
  输入/接触通过，pageerrors/network为空；新
  连续战斗在Node真实资源测试，未浏览器逐帧E2E。
  标准Vite缺vite/client，Vitest权限错误，核心
  回退；无全量IDA/DOSBox、CD音频及原机差分。

## 最终自然验收

最终连续模式从pristine实际启动至原首战并返回，
10次phase1，558 idle更新/363 GF帧，259动作
更新/666 GF帧，10音效请求。RNG164、胜利2、
金钱520、两人经验各2、HP12/19、创意3。
战后5公开输入，1532普通帧、187脚本提交、
11:56、202/(184,25)，与112全部逻辑断言一致。
817个真实MAPW回调按日志原RNG游标逐次独立
重放，全部summary及11个最终overlay逐列匹配，
恢复后每个保留actor亦精确匹配。该自然遭遇的
所有MAPW回调均无随机抽取。只重放558 idle回调
并在测试隔离fork替换这些mask2列，重新渲染，
精确重建旧112 post-victory hash 227089b8...。
两个旧RGBA比较在新模式仍为不相等，未改旧
哈希；--numeric-diagnostic保持严格旧值，
--require-legacy-render可强制要求旧哈希。
默认原模式验收要求真实逻辑、完整回放/restore、
idle-only反事实hash均通过，不宣称DOS差分。
最终natural --continuous exit0。

## 剩余

31C75非零phase并发、30D6F真实计数/随机反应、
phase18/23等实际效果/死亡/撤退实体、全局硬件
clock/render/sound/input及真正战斗画面仍未闭合。
当前bank只允许ordinary idle归位，状态池仍由旧
idle tick更新；特殊phase1/11/15合法形状可能
拒绝。其余六个D指令、存档和媒体、完整自然通关
仍待完成。无依据给整个项目新百分比。
