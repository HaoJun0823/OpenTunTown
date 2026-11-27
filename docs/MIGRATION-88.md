# Batch 88：原败北恢复、混合幸存者与直接采样请求

## 范围与主线

engine 从 Batch87 继续迁移原通用机制。legacy/batch84 不动；
不以旧剧情白名单作为运行规则，不生成新的自然战役存档。
本批复用原数值战斗、真实结果分支及已确认的路径原语，
目标是补齐有界普通战斗的败北事务和混合幸存者奖励。
游戏文件及实际反汇编仍仅留本地。

## 1. 47 / 25 原结果恢复

- 0x47 @20A09 调用33C2B。原先2FA10已反向交换五槽；
  @33C44 只跳过type3；即使有defeat bit4，仍按原
  33C61..33C90的字节余数计算撤退目标：
  target = position - (position % stride) + (anchor % stride)，
  stride=4*mapWidth，anchor=ORC header[4]。
  这个公式不等于直接设置逻辑x；当dataOffset非stride
  对齐时，可能跨逻辑行。原33D0B调用1DCF6，再清路径
  scratch；33D2E按slot序调用1D10F，直到路径完成或原
  elapsed>600，再对未标记bit1的非零target执行最终写入。
  @1DBD9战斗模式强制碰撞footprint=0。33CD9将589DC
  五个锚点全部写为anchor，33CEA把五队伍实体type写3。
- 将RetreatPathRuntime中不含剧情ID的路径字节/步进
  原语从compat提升为core/battle/RetreatPathRuntime.ts；
  原compat路径只re-export，以维持历史调用及测试。
  新replayOriginalBattleRetreat使用共享OriginalMarkedPath，
  零footprint、clean scratch子集，按slot序消费已知路径步，
  路径末端独立释放。保留raw byte target及实际数值步进/
  末方向，若搜索失败则按33DEE的最终target写入报告
  finalWrite（不冒充成功移动）。限五槽、499路径字节/
  501 sweep；没有原battle动画位移/计时器/并发路径
  内存、未执行33D2E的真实600 elapsed判定。实际测试的
  42个活动撤退槽中41次搜索成功；1次按原最终写入分支。
- 0x25 @1FF62先执行2DAAD的fade/PCX表现，@1FF68
  取post47 slot4位置写独立lead，再算相机并调用34587。
  不能简单将主角位置替换为header[4]：四跟随者锚点
  来自全写的589DC，lead来自原数值撤退后slot4位置。
  共享restoreOrdinaryBattle投影已知地图基线、跟随者
  type17、锚点、方向、清path/cursor/行为PC，主角GF23、
  已知相机clamp及原2061D控制掩码恢复。败北时
  @2FAE9直接返回，不隐藏原敌方；保留战前非战斗
  场景实体投影，未复刻标志2的66列覆盖或完整地图/
  占用恢复。原25的fade/PCX生成map-restore宿主请求，
  不是实际渲染回调。未实现原DOS完整战后快照。
- ChnaWorldSession保持原战斗owner和事务：47仅在
  resolved败北一次，25仅在47之后；缺步骤、重复、
  结果不匹配或中断都不允许@@提交。原失败引用真正
  跳转、执行剩余脚本；旗标/装备/道具等后续变动只能
  来自原CHNA指令，不预设胜负。数值胜负、RNG、实际
  inventoryAfter沿原VM继承。

## 2. 混合幸存者

- @30454把败北slot HP置0；@341DE..34223对type3、
  defeat bit4及exit bit200000h排除经验增加；
  2FA42 survivor count决定33F74的除数。
  @33EE1..33F55对隐藏队员重建type17/演出，并没有
  在该段回满HP。@343EC..34415才是实际升级回满；
  @34884..348F1低字等级/经验、清暂时状态、24CAB
  装备重算、active followers type17。
- 通用postParty校验逆交换后五槽身份、数值和败北位，
  实际HP/MP写回；全败没有奖励，混合胜利只按实际
  幸存者增加经验，升级从原成长表增量及learnItem
  写入已知技能容量，倒下者HP0/未增经验。五槽都按
  24CAB重算，保持resident roster。常规倒下者不会
  被擅自移除或补HP。原341D4第二轮可能对预先满足
  升级阈值的非获奖者处理成长；当前实现针对一致的
  等级/经验测试种子，不宣称任意异常预存成长组合。
  退出、特殊状态、非普通type、原全并行数组仍不支持。
  战后0HP角色由已迁移的原恢复指令/时钟处理；尚未
  支持带0HP活动队员直接开启下一场新战斗。

## 3. 2D 直接采样

@201E4..2025C四个word：buffer index (乘8000h地址
步幅并加原150000h基址)、一基WAV.LSK ID、channel、
play parameter。原先release/设文件/播放/设音量。
本批通过sampleInfo验证原一基WaveArchive PCM资源，
生成sample-play的原四word宿主请求，与2E释放及2C
音乐停止请求共存；未接真实音频设备或混音。样本224
实际为单声道11025Hz/8bit，49937 PCM bytes，
RIFF 50064 bytes，原0x8000为地址步幅并非已证实的
每个样本的大小上限；因此不错误拒绝原样本。
不把WAV音频或其他商业资源打入发行物。

## 4. 原资源回归

tools/verify-chna-battle-88.mjs 沿用87原47请求、45种
ORC/239绑定以及原SM/地图/CHNA/RNG种子、同一数值
战斗策略。实际145次战斗行动，41败北6状态阻塞，
全部47装配。原41败北中40成功执行47/25及原@@，
40已提交、1未进入47。
40次原退场数值路径累计781 cardinal steps，
42个活动撤退槽中41次found、1次原finalWrite fallback：
scene634 ORC118主角3416→3376，搜索失败、移动0步、
原33DEE写入已记录目标；不计为路径移动。第一版严格逻辑同行
限制挡住3张真实地图；改为原raw modulo及marked path
后恢复原scene159/171/192 (ORC114/111/108)，
分别30/32/25步；lead raw offsets分别22088/62156/86136。
所有战斗继续沿原失败引用，原金额不增加，无胜利奖励。
保留真实原非战斗演员限制：scene513 ORC22 CHNA5
34700 的1C目标7001在地图但不在battle roster；
还缺其真实battle期live状态和bit1恢复覆盖，故不把
请求当作已执行。其余6个特殊状态AI阻塞与87一致。
四个固定败北分支真实2D [3,224,3,1]通过WAV验证，
其中scene513随后仍阻塞。

原202直接边界探针：
- 原1、原升级阈值与原2等级8三份87胜利保持成功。
- 原2 CHNA2/0x4C61，17行动实际败北，原2D/47/25/
  2A/flag507/@@成功提交，不给奖励。
- 原2 CHNA2/0x5225 的低等级直接败北，已执行47/25，
  随后的原2B因该隔离种子没有saved audio仍明确停止；
  不是47/25失败，也不捏造前序音频寄存器。
- 新两份混合胜利：原2 CHNA2/0x5225，按原ORC
  等级8成长行安装强成员、弱成员原等级1 HP1，实际
  AI及RNG运行。弱435: 13行动、HP0/EXP0，强1
  HP36/EXP106；弱1: 26行动、HP0/EXP0，强435
  HP3/EXP106。均一幸存者、原总XP16全部给幸存者，
  原46/48/@@完成，保留跟随者及实际技能/数值。
这些都是明确隔离试验，不是自然推进的DOS存档或
可宣称实机走位/并发动画差分。

## 5. 验收与限制

核心测试新增3个（原败北测试更新为完整恢复；新增
raw byte跨行、混合幸存者、47/25顺序/原子失败）。
Node核心测试适配器602/602，strict TypeScript和核心
编译通过，874处架构依赖无违反，86原时钟队伍验证
逐JSON一致。固定415脚本引用另在battle请求边界检查，
原415组从343增至344提交（新增WAV请求后继续原
scene/party语义），47战斗请求、23停止、1事件上限。
不能把40败北提交直接加到原415脚本静态指标。
标准Vitest/Vite平台原生依赖旧限制未重跑，历史84
旧4924/HTML/浏览器不重跑，未实现全DOS差分。
下一步重点：行动flag的特殊状态及解除、非战斗演员
battle演出与bit1保留、0HP队伍再进入、完整主循环、
通用世界快照与自然连续原内容验证。
