# Batch 91：原战斗期间保留地图演员 MAPW 调度

## 范围

engine 从 Batch90 继续原语义迁移；legacy/batch84 冻结。
实现原2FBCC的有界地图演员调度及战后路径覆盖，
在已拥有的普通战斗会话中调用共享MAPW解释器。
不修改原地图、行为、战斗定义或剧情，不按演员ID/
场景ID/原程序号放行。仍不是DOS完整并发时序。

## 1. 原程序证据与共享实现

- @1502C 记录field09进入原5FDD9；@2FBCC按
  原live slot序扫描，条件为flags&2且5D219!=0，
  没有探索调度中的type隐藏过滤。2FBF4..2FC1A
  delay高字节非零则递减，否则复制低字节后调用
  1CFB5。不是探索tick；不调用探索prepare、
  type2/5自动追加GF或世界时钟回调。
- @2FD01清40个路径分配标志及live path/target；
  @2FEF7经31E85设置GF highword2，清动画游标及
  delay高字节并清path，按原敌方方向调用1C756。
  新beginBattleMapActors从已知battle-entry packed
  map及已验证的pose建立独立draft，仅选非战斗、
  mask2且原行为非零的槽；重置路径、target及delay。
  排除与ORC combat binding重叠的槽。已知的直接
  GF（如原215/216/222/234）使用原实体WSK seed
  和原帧字节，不要求每次都有FD；GF remap通过原
  variant2解析，未知descriptor prefix及动画副作用
  明确阻塞。持久battleMapPhase2记录原GF选择，
  方向变化不会误用variant0；显式GF word替换清除。
- @1DBD9检查battle byte5898A bit1并令碰撞
  footprint=0。复用原MAPW12垂直优先/横向尝试、
  原16随机搜索、7路径推进与OriginalMarkedPath。
  仍按原height/width两次随机抽取、bit28预标记、
  原500-byte路径上限及已知40-slot池；不替换为
  最短路径算法。这里是隔离地图行为的40槽投影，
  未模拟战斗成员同时占用该原池的竞争。动态
  占用/碰撞网格是已有世界引擎的有界投影。
- `Draft` 增加内部battleMap模式；共享dispatch
  支持已确认的普通控制/时钟判断、直接移动、寻路、
  GF及flag/var指令。允许形状：0,1,2,3,4,6,7,8,9,
  10,11,12,14,15,16,20,21,22,23,24,25,27。
  10/11类型编辑必须命中当前被保存的非战斗槽，
  11只接受当前header原8008类型字段；不把跨图
  写入、nested CHNA或未知路径补丁静默当作完成。
  不接受未知目标、GF combat callback/音频/tile
  shift/linked animation。阻塞报scene/slot/
  program/PC；单个sweep原子执行。
- @2FC27调用2FBCC，然后game_state_machine等。
  ChnaBattleSession持有独立mapDraft，BattleRuntime
  由owner注入beforeSharedTick，在每个现有serial
  numeric idle update前执行一轮；按槽序使用同一
  OriginalRandom游标，实际MAPW16抽取会推进战斗RNG。
  失败不写当轮gauge/RNG/actor/globals；此前已成功
  的轮次仍保留在战斗draft。宿主不能通过advance
  提供任意游标。100000轮journal上限明确阻塞。
  原2FBCC也在战斗入场、移动、退场、奖励和演出循环
  内被调用；这些真实DOS额外更新尚未迁移。不能把
  数值idle update等同原动画帧或真实时间。
- `resumeSharedBattle`将MAPW实际flags/variables及
  战斗RNG、inventory合并至原CHNA续演；source及
  原script draft在battle执行期间不变。原CHNA条件
  指令可以直接读取真实MAPW写入，而非测试手工写旗标。
- @345D9/34693选择mask2保存/恢复原live列；
  @346BA..346E0 若path非零则释放allocation，
  clear target并将行为PC增加2。新overlay保留
  已实现的record、position、pose/cursor、
  delay/countdown、MAPW PC等，校验身份/原header/
  flags/slot/路径分配；活动路径不进入探索池，
  确切按原规则加2，没活动路径则不额外增加PC。
  仍非完整66列、完整战斗占用及原存档内存恢复。
  原静态mapFrame恢复机制保持。带autonomous槽的
  显式CHNA1C/56仍拒绝，待统一其真正battle live
  游标；未标记非战斗演员的2FD50撤离尚未实现。

## 2. 原文件双场景验证

tools/verify-chna-battle-mapw-91.mjs使用真实
MAPA/MAPW/CHNA9/ORC/MAPZ/WSK/SM seed及原EXE RNG。
沿Batch78的已知测试方法，明确激活隐藏原MAPW9
接触槽，lead放于该接触位置，实际执行29/30/31
产生原引用；不是自然战役存档。所有后续指令、
ORC战果及原46/48或47/25都真实执行。

scene200 slot66 ref904 CHNA9 -> 原ORC14：
11个保留行为槽，1127轮、12397访问、2643实际
指令、9754 delay；0/2/6/8/11/12真实分派，
2628移动事件、2292 GF帧请求、无MAPW RNG抽取。
20战斗行动实际败北；原47/25、后续15、@@提交；
RNG5084->5380。11槽状态保存。
scene300 slot59 ref906 CHNA9 -> 原ORC16：
14个保留行为槽，2229轮、31206访问、8608实际
指令、22598 delay；0/7/12/14/15/16真实分派，
10841移动事件、8513 GF帧请求、22路径搜索及44
原RNG抽取（逐个与原stream/游标/除数验证）。
27行动实际胜利；原46/48/@@提交；RNG5080->5624。
14槽保存。3槽实际活动路径在战后释放，原PC2->4：
slot21/program501、slot35/508、slot37/508。
从真实提交后的探索state独立推进各槽至下一次
dispatch，分别4、4、1次callback到达原opcode12，
继续移动，不保留或重新执行旧path7。该后续探针
不另行修改已经提交的原state。所有25个自治槽
保持原ID、标志、已确认的pose、位置、delay及PC。

合计3356轮，43603次槽访问，11251指令分派，
32352 delay，13469移动事件（不是总格数）；
10805 GF帧请求、44随机抽取、22搜索、47次战斗
行动、1实际胜利和1败北、2个原CHNA@@提交。
源对象和未恢复battle/script draft保持隔离。

## 3. 回归与验收

新增4核心断言：隐藏type也按mask2调度、delay
及战斗碰撞/无探索额外GF；实际MAPW旗标/变量
改变原CHNA分支；活动路径释放及PC+2；未知嵌套
MAPW原子阻塞。615/615核心Node适配器通过；
严格TS、核心编译、876处架构依赖无违反。
原固定47战斗请求的完整逐项报告与90相同
（159行动、47败北、47提交）。原7个direct/
growth/mixed独立探针位于含11个保留行为槽的
原header，现在每个多11条真实mapRestore记录；
其他报告字段逐项一致，包含战果、行动、数值
结算及原剧情提交状态。不能声称整个旧审计
JSON相同：此处是预期新机制产生的变化。
原415引用344提交、47 battle暂停、23停止、
1事件上限不变；90静态演员、89状态生命周期、
86时钟/队伍报告完全相同。

本轮重试标准npm test，当前依赖的vitest入口
权限不足；直接node vitest.mjs仍缺原生
@rollup/rollup-linux-x64-gnu。已用现有Node
核心适配器验证，不宣称标准Vitest通过。
未重建legacy HTML/浏览器或重放旧4924；
未发行原商业资源及自然战役存档。

下一阶段：原2FD50非保留地图演员撤离及全
战斗期地图演出、零HP队员再入战/复活与其他
状态、完整并发GF调度、玩家输入主循环及新游戏
入口、通用世界快照。现有47/47只是固定原引用组
覆盖，不是完整游戏完成率。
