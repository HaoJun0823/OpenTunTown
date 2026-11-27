# Batch 87：共享CHNA战斗会话及有界胜利返回

## 目标与分支

engine 主线继续原始语义转译。legacy/batch84 不变。本批
不移植早期 battle1/duel/field encounter 剧情白名单，不运行旧
4924操作或重建旧兼容HTML。保留已有低层公式与历史源码。

## 1. 原战斗入口、槽序和数据

- CHNA 1F @1FAC9..1FB51 读取原ORC encounter，调用2F2C0；
  2F394保存战前SM/MA，2060B捕获control并置14h。原结果
  5898B=2跳过失败引用，其他结束码通过1EFD7解析原引用。
  通用ChnaWorldSession持有唯一ChnaBattleSession；调用方
  只能提交行动意图，不能提供外部胜负或伪造BattleSettlement。
  未完成、待结算、特殊TS和不匹配请求拒绝，原world与script
  在战斗执行中保持隔离；结果沿原VM指令位置续演。
- @2F449..2F4D6复制五槽属性及初始化行动槽；@2F4E2/2F4F1
  交换(2,4)及(3,4)，源槽顺序[0,1,4,2,3]，空槽仍抽随机；
  0x182不抽。@2F611..2F782从原ORC逐个匹配当前实体ID，
  使用原定义HP/MaxHP、攻击、防御、行动、effect、经验/钱、
  七库存、目标位置和flags；只接受distinct现有slot>=5。
  shared-ordinary 模式以形状判定而非历史scope。支持flags
  0/01000000h、普通行动84000000h，拒绝field38的1000/
  2000/4000特例及其它未迁移状态。战前原grid、RNG、SM
  五槽cap/evade/flags显式输入；原SM0读取的cap均999，
  slot5观察到999作为有界敌方cap种子，不宣称所有版本/
  所有实体的cap都是999。当前要求活动队伍均有正HP、
  原常规type17，独立lead；原持续状态、替代阵型/多主角、
  临时主角、隐藏地图及特殊cap未迁移。未建立自动同步所有
  原battle registers的存档装配；宿主需提供可靠当前值。
- 复用BattleRuntime的原普通hit/RNG、gauge、五槽scan、
  EnemyAI原库存及目标分支、PhysicalHit与OutcomeCode。
  串行动作/完成动画callback是有界宿主策略，不等于DOS
  并发调度、走位、召唤、状态或动画时序。未证明fallback
  cursor的原初始值，沿用现有实验seed0。拒绝未知AI行为
  或状态，不用强制普通攻击绕过阻塞。
- 原35592..356DA按action bit10000000h选择ABCD或mod5
  目标；332B8..33343按party slot序遍历、排除败北/退出/
  type3/80000h。通用area敌方库存动作按原flag归一，
  只有PhysicalHit已实现的数值类型可执行，去除旧技能/
  敌人/场景绑定条件。Party FALL按ORC binding顺序，逐
  目标计算前排保护、一次库存或MP扣减、原RNG顺序。
  MAPZ type64 learned技能、type128 carried消耗品与原
  ORC action ID连接；只实现已确认的单目标数值及敌方
  全体数值范围；其它效果、全体治疗、特殊目标仍拒绝。
  4个原先因数值area效果阻塞的固定组战斗现在能运行至败北。

## 2. 原始结果分支与有界战后恢复

- 1F结果来自owned engine的实际OutcomeCode；继承实际bag/
  RNG。非胜利跳原returnScript，仍不提交未恢复的战后状态。
  46/48必须按顺序各一次，fresh @@才能提交整个事务。
- 原胜利/败北分支可能先用1C/56等演出命令。战斗中1C/56
  作用域为原live battle演员，不能直接在战前MAPA演员上写。
  新独立GF raw word/reset/advance计数及battle-presentation
  宿主请求，未运行实际GF战斗演出。未明确初始化的GF advance、
  0xFFFF当前槽及非战斗演员的演出明确阻塞；原查找miss返回。
  2C/2E保留已实现的音频释放请求；其它世界更新/转场不能
  跨未恢复战斗阶段。宿主请求不等于实际渲染/播放。
- 46 @20A01→33E04 求sum(enemy XP lowword)及money low12；
  48 @20A11→33F74 按survivors整除、原59009创意点、341D4
  累计经验，34385插入技能、34448等级属性差值及HP/MP回满，
  34884低word及24CAB装备重算。victoryPlan检查实际逆交换
  源槽、身份、HP/MP、成长表、容量、奖励；只有所有活动队员
  生存且ordinary enemy cleanup时允许有界恢复。不支持全败/
  混合幸存者复活、退出/特殊状态、原不完整成长表。
- @2FA10反向交换；@347C7..347EA恢复四槽锚点(0,1,3,4)，
  @34141的589E4来自battle formation slot2，独立lead使用
  ORC normal partyPositions[2]。恢复保持战前非战斗地图
  投影和其它角色，不把临时战斗演员塞入场景；隐藏原绑定敌方，
  释放已知路径、重建已知idle GF，控制掩码还原、RNG和队伍
  数值同步。摄像机使用已知lead居中/clamp数值投影，未实现
  ORC额外camera targets及原入退场/奖励20帧相机时序；
  未复刻34587的66列并行数组、全局尾区复制、标志2实体
  保存覆盖及原战斗变体动画。不是任意DOS胜利的byte-exact
  SM/MA恢复。0x47/0x25的败北移动及restore仍明确停止；
  不因到达真实败北就伪造失败剧情完成。
- 本批保留原历史BattleRuntime mode=legacy及scope分支；
  shared-ordinary路径不选择这些按剧情限定的规则。后续继续
  将真正通用规则拆出，旧兼容路径不作为新规则权威。

## 3. 真实原资源验证

tools/verify-chna-battle-87.mjs 用原MAPA/CHNA/ORC/MAPZ/SM0
和TunTown.EXE随机流，在固定415测试中实际到达战斗的47条
引用上重跑前置剧情，使用当时真实共享world装配，不造敌人。
原47次请求、45种ORC定义、239绑定；47全部装配；按固定
最低HP目标、敌方原AI、显式完成callback，共145次实际行动。
41败北并进入原失败引用（37停47，4停2D音频），6个原状态
动作明确阻塞：201/35 0xB00A0000两次，302/111
0xA0420000两次，300/90 0xA0420000一次，253/92
0xA0020000一次。该固定组低等级空跟随者种子（两条原前置
招募542例外），不是自然战役状态，不是原版难度或胜率评估。

另用原202 CHNA2/0x384A (1) 及0x4C61、0x5225 (2)
实际原指令边界启动原SM0 resident队伍（435与lead1）。
直接战斗1原等级1 11行动胜利，RNG5052→5220，原20钱、
4总XP/两幸存者各2、CP3，两个敌方slot48/49隐藏，
原1C/56演出请求、46/48、2A及flag525后@@提交。
原队伍HP16/19，MP5/5，lead anchor24156。
两个原战斗2低等级试验分别17行动败北；原失败分支继续到
2D或47，均不提交。新增两次独立fixture：
1. 原战斗1，明确经验3/等级1，11行动胜利、各EXP5/等级2，
   435 HP21、lead HP23回满，lead学会原ORC skill9。
2. 原战斗2/0x5225，按ORC等级8成长行+原装备计算，按原
   学习表装载skill11/9/10，明确损伤4HP和2绷带测试种子。
   12行动胜利，实际1次绷带（2→1），skill11单体、skill10
   FALL（2个敌人），MP保持435=12、lead=15，
   两者EXP98、钱+20、CP+6，lead anchor22708，原@@提交。
三份独立胜利不是自然主线推进，不发行新的正式存档。

## 4. 验收与发行

新增4个核心测试：完整battle/reward/GF请求/提交及升级学习、
通用area技能单次MP扣减、实际败北原分支、特殊flags/未完成/
缺46或48原子拒绝。Node核心适配器599/599通过；初次测试的
toMatchObject为适配器未支持断言，已替换等价字段断言并复跑。
严格TS、核心编译、868处架构静态依赖无违反，原86时钟/
队伍报告完全一致。独立415原引用在battle暂停边界仍343结束
及提交、47请求、24停止、1上限，实际战斗另报。
标准Vitest/Vite历史平台依赖限制未重跑，未新建旧HTML/
浏览器回归。源包不含原商业资源、原DOS存档、反汇编或缓存。

下一步：优先转译状态/范围特殊效果、47/25败北路径与原
恢复、混合幸存者及战斗演出/实际运行时状态，再连接统一
玩家循环/新游戏入口、通用快照与自然连续原剧情验证。
