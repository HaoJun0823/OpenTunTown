# Batch 89：原 ORC 特殊行动选择器及有界持续效果池

## 范围

engine 继续 Batch88，legacy/batch84 冻结。目标是迁移固定47
原战斗请求中阻塞的三种行动标志/效果选择器组合。不改原
剧情、ORC或MAPZ，不按战斗/场景/道具/角色ID放行，不用
普通攻击代替未知效果。

## 1. 原始行动分派和随机顺序

- @31133..311A6读取原22-byte ORC action；field10实际
  写入596CA（效果选择器），并非MAPZ物品ID。
- @355CA剥低word并置80000h，@356DA选择ABCD或单体；
  332B8..333C9按原party/ORC绑定顺序执行各目标。
  shared模式沿用已知范围bit10000000、调度bit80000
  的数值归一规则。只新增以下原形状，其他选择器拒绝。
- @3257B..325BA只在未设置5901A抑制随机位时抽原
  随机加成，再在action bit20000h时调用35929。不能在
  前面提前抽状态随机数，不能免疫后仍强制施加状态。
  @35967测试SOURCE的5EB19对应bit，而不是目标：
  源已带此位时跳过效果处理器，保留普通初始HP分支。
- selector3 @35A40..35A74（归一a0020000h；原35
  为b00a0000h）：59A1A=1，抽mod3；非零时将目标
  gauge(632F9)右移3。即使抽0也走无HP扣减分支，
  不伪造伤害。原动画反应由宿主有界完成，未翻译
  35A6A的原GF阶段调度细节。
- selector1 @3597F..359D6（归一a0420000h）：
  抽mod3，0不分配，1/2分配原独立临时效果槽。
  repeats=roll+1，interval=mod100+200；保留原初次
  HP伤害，设置目标status bit1；从当前行动复制power
  和actionParameter。原35CBE将临时演员type设7，
  flags源于2FB67，action flags清0，GF404；不是改变
  原角色行动槽cap或凭空调用一次普通攻击。
- selector12 @35C67..35CBD（归一a0020000h）：
  59A1A=1，分配临时槽，抽mod120但原指令随后覆盖
  EDX=200，故必须保留这次无用途随机抽取。独立槽
  repeats=200，interval=0，目标5EB19 bit800h，
  rate取原5A37F备份值右移1；不扣HP。
- BattleStatus.ts提供纯分派与完整原RNG记录；
  PhysicalHit仅在explicit sharedStatus参数启用上述
  形状。未知flag/selector不改变库存、RNG、HP。
  原旧legacy路径继续保持其原有有限支持范围。

## 2. 有界临时效果生命周期

- @2FB4C为原20个临时演员保留槽，@33296从低位找
  type3空槽；原满池会返回首槽，尚未迁移该覆盖，
  当前先验证容量，不部分扣库存/MP/改RNG或目标。
- @35CBE复制目标、power、level及有关原GF字段；
  现投影已证实的目标、槽号、剩余次数、等待计数、
  power/level，不假装已建全部原66列实体数组。
- @32C74..32C86 phase5递增独立计数，达到interval
  后经过原行动/GF阶段；@3397E phase22检查次数/
  目标状态，递减后call loc32064（原效果演员flags0
  的数值HP callback），@339E3计数清0、返回phase5。
  数值投影用已确认的原stock HP计算路径（无普通
  attack addition、无物理/元素/选择器bit）；临时
  数值source仅携带已复制的power/level，不是一个
  新增游戏角色，也不依赖施法者仍生存。
- @33B03 phase26只递减，不扣HP；@339F8/33A26
  释放槽、清目标低16状态、恢复原备份rate/attack/
  evade。此子集只改变rate，恢复原rate；原败北
  @32324清低位状态及后续目标无效清理采用有界
  callback投影。重复状态同槽不合并，按分配槽序。
- shared BattleRuntime在原有串行数值advance的空闲
  update中按effect槽序推进计数，在计数边界完成
  已迁移的数值回调并检查胜败。**没有**执行完整
  32C6F..32F16的锁/忙碌/动画GF时序或31C75全部
  actor并发阶段；因此每次update和效果到期的tick
  只属于当前数值调度器，不能作为DOS实机帧/时间。
  原死者重定向effect actor自目标及复杂状态叠加/
  反应、原满池覆盖、复活、其它状态选择器尚未完全
  迁移。没有开放这些未验证效果。
- 状态记录放入独立statusBits、statusEffects和
  statusEvents；现有CHNA事务不在battle期间写地图；
  原战斗退出后仅保留已确认的HP/MP等数值，临时状态
  不变成常驻队伍状态。

## 3. 原资源验证

tools/verify-chna-battle-89.mjs 沿用 Batch88 的固定
47原CHNA战斗请求、45种ORC、239原敌方绑定、相同
低等级隔离队伍、原RNG及最低HP目标策略。159实际
行动，47装配、47败北、0战斗状态阻塞、46原失败
分支47/25/@@提交，1仍停scene513 ORC22的非战斗
演员原1C（未将其伪装成普通演员）。原41个已经有
结果的战斗，逐行动history及settlement与88完全
相同；原直接/升级/混合胜利探针也逐项相同。

原6状态阻塞全部解除并提交：
scene160 / ORC113，2行动；
scene169 / ORC112，4行动；
scene181 / ORC110，4行动；
scene714 / ORC146，2行动；
scene1260 / ORC86，2行动；
scene1300 / ORC80，2行动。
实测两个原selector3范围回调抽0，原selector1有
三次分配（包含2/3次重复、interval227/218）与一次
抽0不分配，原selector12分配200次效果；低等级
队伍在效果真正到期前已败北，因此另设长时探针。

tools/verify-chna-status-89.mjs 原scene202、CHNA2
0x5225、ORC2、MAPZ skill201/253/304、原RNG。
明确非自然队伍：原lead1、level1、HP/maxHP10000、
攻击0/防御10000/速率80、测试learned list。只为让
原敌方和行动持续运行至状态结束，不是正常成长或
存档。24实际行动、990数值update：
- 原skill201/action35范围：两敌gauge671→83、
  804→100；HP不变，分别真实mod3 roll2/1。
- 原skill253/action92于tick68分配减速，原E1
  rate13→6，200次回调后在tick269释放，rate13；
  抽mod120余5但按原立即覆盖为200。
- 原skill304/action26于tick118初始伤害4、抽2、
  分配3次/interval218；tick336/554/772实际HP
  伤害5/5/4，tick990释放。E0 HP45→27、E1
  HP40保持、rate15/13、两个状态位清除、池为空。
  MP原5（这三原行动低word均0），原world输入未改，
  未完成战斗的@@提交仍拒绝。
以上是原规则的有界数值验证，不是DOS并发差分。

## 4. 验收

新增5项核心单测（4原状态分派/RNG边界、1共享
慢速状态分配与到期），607/607 Node核心适配器，
strict TS与核心编译通过，876处架构依赖无违反。
独立415原引用测试维持344提交、47战斗请求、
23停止、1事件上限。Batch86原时钟/队伍逐JSON一致。
标准Vitest/Vite平台原生依赖旧限制未重跑；
legacy/batch84旧4924/HTML/浏览器不重跑。没有
新正式存档或自然主线完成宣称。

下一步：优先解决scene513所暴露的原非战斗演员
battle期live处理及标志2恢复覆盖，然后补0HP再入战、
其它状态选择器和完整调度、玩家主循环、通用快照。
