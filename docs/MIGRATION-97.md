# Batch 97：原撤退选择器6与装备物理选择器7

## 范围

engine 从96继续，legacy/batch84冻结。原数据是
唯一内容来源；本轮接通两种剩余普通效果选择器
的已观察数值形状，和通用敌方撤退/结算事务。
不声称迁移所有战斗状态、完整动画或全部目标UI。

## 原证据与实现

- @35B17..35B89 selector6先设59A1A=1；
  查目标67499 bit15，source/target的64F19
  低word为等级。source低于target不抽selector
  RNG；差0..10抽mod5=0才成功；差>=11不抽
  selector RNG直接成功。成功OR目标65879
  000A0000h（不能覆盖其它byte）并设置632F9
  =999。不分配效果actor、不直接扣HP或直接
  设type3。既有source inhibition及原bonus/
  resistance分支保持。当前共享stock selector6
  限已知敌方目标路径，不扩展到队友逃离/目标UI。
- @35379..35468按实时65879 retreat-rate byte：
  >=10直接进入mod3撤退选择，非2走phase16
  delay50，2走phase10。普通低HP路径先检查
  recovery库存，mod10后可能半gauge。保持既有
  EnemyAI与projectWithdrawal，不伪造必中/
  立即逃走。原35486..354A0仅当实际rate<10
  清经验/金钱低word；诱导OR10后不应再用原始
  ORC rate判断奖励。
- @354D0..35509从原ORC header[5]（589A0）
  求BYTE row remainder，33D0B走原marked path，
  1DBD3在battle bit0下强制footprint0。新增
  projectSharedRetreatPath，使用真实grid及
  OriginalMarkedPath，不使用legacy场景准入、
  BFS替代或探索碰撞。33D0B无slot或33091
  到达目标结束phase10，type3并清withdraw
  flag；没有成功路径就留在原位置，绝不写目标
  伪造移动。当前只投影路径结果，不执行完整GF
  路径帧和战斗全过程共享40槽并发。
- ChnaBattleSession从拥有的MapwWorldRuntime
  传入真实grid/ORC anchor。BattleRuntime在
  complete记录实际withdrawalRate，保留HP及
  原低word奖励分支。共享BattleSettlement
  验证实际rate为原byte或OR10，原经验/金钱
  数值匹配，不以legacy剧情白名单限制普通敌人。
  legacy旧路径及准入保留。46/48允许实际撤退
  敌人参加原胜利结算；47/25允许已有撤退敌人
  后全队败北，恢复原地图记录，不发胜利奖励。
  当前仍拒绝special ORC binding/field38、
  party withdrawal及完整动态敌人创建。
- selector7入口纠正：MAPZ技能/道具fields[4]
  和敌方normal/stock并非全部ORC调用来源。
  原24CAB读取装备fields[11]到64BF9；扫描
  真MAPZ找到胡椒傘268、辣椒傘270（kind1001h）
  均绑定action40，flags84020000、basePower0、
  selector7。31046/310A2读取action并加实际
  attack，356C5为敌方对应normal准备。按
  原3239A physical bit进行防御、闪避、抗性
  和bonus，再进35929/35B8A..35BEC。
  目标bit15免疫不抽selector RNG；mod5=0
  时分配phase23、mod100+30剩余次数、
  status40h。未设置no-HP latch，保留物理
  伤害。物理攻击安装同一effect pool并先做
  容量检查。只允许已观察到的原flags/power/
  selector形状，stock API仍拒绝将action40
  当作普通技能。继承原33A5A计时清gauge及
  339F8释放、原source status bit6抑制。

## 原资源验证

tools/verify-chna-withdrawal-97.mjs使用原
scene192、原CHNA引用984、ORC108、原MAPZ、
原SM0及原EXE random stream。所有战斗为明确
隔离试验（不是新自然战役）。不修改任何敌方
原记录。fixture使用原level/exp/mp成长行；
高防御/HP/rate等明确测试输入，装备重算走原
calculateEquipment；技能显式提供。

1. skill251稻草人、279異形之蛋、290貓瀉藥，
   分别使用level30、HP10000、base0/10000/80
   的测试lead（实际装备修正保留）。原敌等级
   15/13/15均满足差>=11、无bit15免疫。
   三组各18实际行动、268数值ticks，8次原
   delay/3次实际撤退；三敌原rate2/3/2变成
   10/11/10，HP100/82/100保持。路径分别
   15/15/10个水平step，raw85000->84940、
   86920->86860、85940->85900。各奖励
   金钱28、XP30、CP8，原46/48及@@成功。
2. 同一场景混合撤退：level30、base18/
   10000/80、HP10000、原skill251和99个
   331繃帶作为显式测试库存。两敌诱导撤退；
   6001普通物理攻击降到HP26（原82），不
   诱导该目标；实际低HP AI保留rate3撤退，
   原低word经验8、金钱8清除。141行动、
   5293数值ticks、11 delay、3 retreat，
   reward20金钱/22 XP/8 CP，原@@提交；
   原库存消耗和RNG继承检查通过。
3. 同场景败北：level30、HP180、base0/0/
   80，先诱导6000，之后普通攻击，实际
   敵6000撤退时保留正HP88。32行动、1050
   ticks、1 delay、1 retreat；全队实际败北，
   无胜利reward，47/25恢复三个原敌slot
   的type/position并@@。没有把撤退视作杀死。
4. 两把原装备分别替换原lead equipment[0]，
   level1、明确高HP/defense/rate种子。
   原装备重算得到action40，原tick168实际
   物理伤害2，同时mod5=0、mod100=0创建
   phase23/count30/status40h；tick199释放。
   两组各7行动，验证期间gauge0、实际status
   清除；源state/script不变，未结束战斗
   finish拒绝。两组未完成战斗，无@@声称。
总计241实际数值行动、4胜1败5原@@，两组
独立装备效果探针。13次撤退，36次delay，
175个实际搜索结果step（仅水平路径数值）。
路径在complete投影，不是原DOS运动录屏。

## 验收及边界

新增5核心测试：selector6等级/免疫/RNG及
OR word；selector7物理伤害/命中/免疫及
非stock；共享零footprint搜索；原路径499
字节边界不移动；通用撤退奖励校验。初次
长路径合成目标跨raw header余数边界触发
明确非法offset，改为同原raw row合法x550，
保留非法offset拒绝测试，不改原取余规则。
642/642 Node核心适配器；strict TS和核心
编译通过；885依赖零违反。415固定原引用
344提交、47 battle暂停、23停止、1上限；
原47固定战斗及历史独立probe完整报告与96
逐JSON一致。96状态/94 GF/93复活/92撤离/
91 MAPW/90静态/86时钟报告逐JSON一致；
89/95状态旧报告仅既有96新增guard字段不同。
标准Vitest/Vite既有平台限制未重跑，legacy
旧HTML/4924未重跑。无自然战役新存档。

12个普通效果选择器均已有观察到的数值形状
实现，不等于完整原效果系统。剩余高风险边界：
持久状态位、未观察特殊action flags、敌方/
队伍特殊目标、满池覆盖、叠加状态与完整
动画并发、通用玩家主循环、新游戏入口、可
复现世界快照。下一阶段优先接通持久状态与
可复现通用世界入口，继续原规则证据迁移。
