# Batch 90：原战斗非战斗地图演员、显式GF与保存标志

## 范围

engine 从 Batch89 继续迁移，不改原剧情和商业数据。
legacy/batch84 冻结。本轮针对原固定47请求中最后一个
战后剧情阻塞：原scene513/ORC22/CHNA5的非战斗演员
GF操作。完成已确认的静态非战斗演员子集；不将有限
数值会话冒充完整原战斗期间MAPW、渲染或实机时序。

## 1. 原代码证据及实现

- @15028..1502C 将原22-byte record的field09写入
  dword_5FDD9。@345D9检测mask2，把对应演员66列
  live dword保存到临时区；@3465E重载战前SM/MA；
  @34693再次检测mask2，将临时列覆盖回地图。普通
  非战斗演员的战斗期状态不应无条件写回探索地图。
  @346BA..346E0处理路径释放、target清零及PC+2，
  本轮未迁移该完整路径恢复，明确拒绝未知活动路径。
- @2FD50可为非战斗行为演员分配撤离位置；
  @2FBCC只调度mask2的非零MAPW行为（原delay高字节）。
  @2FEF7给所有演员应用原敌方/队伍方向、GF阶段2。
  不把这些未迁移的走位/自动MAPW假装成静态演员。
  新显式GF入口仅接受无field12、field20、活动path、
  pathSlot及target的地图槽。一般非战斗演员位置仍
  是当前已知的战前位置，而不是完整DOS战斗快照。
- @1F9B1 0x1C读取实体ID和GF word，FFFF特例用
  dword_52317当前槽；@1FA1B先查独立主角再按原
  map slot序查ID；普通查找miss返回。@20F5B 0x56
  通过普通ID查找，没有FFFF当前槽特例。
  @2FA10已反向交换队伍源槽，shared session按此
  已知槽序查找，保留重复ID的首匹配，不用ID集合
  假装一切实体都是战斗成员。主角及真正战斗成员
  仍是原有GF寄存器/宿主演出请求。
- MapwWorldRuntime.battleMapActorFrame对静态地图
  槽建立独立显式BattleMapActorFrame，使用原ORC
  敌方方向、真实GF资源及原WSK验证。首次reset
  从哨兵几何开始，要求GF自行建立FD和完整几何；
  未初始化游标不能执行56。只允许已确认的无
  FC/FB/FA、无音频、无tile shift/linked副作用的
  GF帧；GF零word等未知组合仍拒绝。后续56实际
  推进已知游标，而不是仅增加一条演出请求计数。
  不修改source、不在原战斗结束前写探索地图。
- ChnaBattleSession以slot为索引持有mapFrames及
  独立raw combat GF请求；ChnaWorldSession只在
  resolved/prepared结果阶段接通此语义。46/47
  后到48/25前仍取最新显式frame集合。restore
  校验原header/slot/ID/position/flag以及pose对应
  的GF及几何；战斗成员不能混入map overlay。
  mask2=0丢弃临时frame；mask2=1（field09&2
  非零）只覆盖已知GF/方向/packed pose和cursor，
  不写整份66列。未确认的自动行为和路径明确拒绝，
  错误overlay原子返回source。
- 恢复和commit仍遵循原46/48或47/25及@@事务。
  `battle-presentation`可附真实隔离mapFrame；
  `battle-map-restore`记录preserved true/false。
  数值帧解码不等于完成动画播放、DOS并发调度或
  byte-exact原保存恢复。

## 2. 原场景513实际完整失败分支

tools/verify-chna-battle-90.mjs沿用原415引用组中
实际达到的47个战斗请求、45种ORC及239绑定，
与89相同隔离队伍、原随机流、低HP目标策略。
全部47装配、159真实数值行动、47实际败北、47
原失败分支完成@@。47次战斗的history、settlement
及statusEvents与89逐项完全相同；未通过改变战果
掩盖剩余阻塞。原direct/growth/mixed独立试验
history、settlement、commit与89一致。

scene513 ORC22，原CHNA5/34700 1C [7001,35095]。
slot23、header89028、原flag0、行为0。原前置
脚本已将演员GF改为35093；战斗期GF35095用原
enemyDirection4解析至WSK2419/frame0/flipX、
offset(-10,-61)、footprint3x1。原47撤退，
25恢复不保留该临时帧；原后置34710 1C
[7001,2328]，34716 15 [32768,32778,7001,6]，
34726 0F，34728 @@。实际最终GF2328、dir6、
offset(-4,-61)、frameWord0。记录pre-battle、
battle及最终record；原source未改。没有场景ID
放行规则，也没有跳过该原1C。

## 3. 第二场景及原mask2分布

tools/verify-chna-map-actors-90.mjs扫描原1495
entrance、621唯一关联header：26个非队伍mask2
记录，25有非零behavior，只有1个静态记录。
25个自动行为GF请求均按形状拒绝且不修改source，
不能将47/47固定组误解成这些MAPW行为已迁移。

独立资源试验：scene307/header119428/slot43，
演员600，type3，field09=3，GF634，behavior0。
显式构造一个ORC10的隔离战斗请求，确认原敌方
6000/6001绑定和全部原位置在此地图内；这不是
自然CHNA入口或原剧情关联证明。实际原数值行动
14次获得胜利。显式原1C [600,634] 和56 [600]，
解析真实WSK2333/frame1，原敌方dir4，第二帧
cursor.steps=2；恢复保留隐藏type3及mask2，实际
写回frameWord1、offset(-16,-53)、footprint3x1、
dir4及已知游标。原地图不变，错误保存flag的overlay
拒绝。首次选择的ORC46虽有对应ID，但原撤退
anchor24080在scene307网格外，不能凭ID匹配就
认定战斗对应地图；验证器记录该反例并使用明确
几何兼容的独立探针，没有更改原ORC坐标或伪造胜负。

## 4. 验收与剩余

新增4个核心测试：mask0/1/2/3的真实1C/56
隔离与恢复；非零MAPW拒绝；1C FFFF和56普通
查找区别；未知56游标原子拒绝。611/611 Node
核心适配器通过；strict TS、核心编译、876处
架构静态依赖无违反。固定415引用344结束提交、
47 battle暂停、23停止、1事件上限不变。
89持续状态长时报告完全相同；86原时钟/队伍
报告完全相同。未重跑标准Vitest/Vite（既有
原生平台依赖限制），未重建legacy旧HTML、
未重放历史4924操作或生成正式新战役存档。

下一步：补全原2FBCC/2FD50带behavior演员
战斗调度及34587路径覆盖；迁移零HP活动队员
再入战时的原初始化（不能仅凭HP0猜测defeat
bit，原34898会清flags），其余状态/复活、原
并发GF、普通玩家输入主循环、通用新游戏入口
和世界快照。固定47/47是这一组原引用的阶段
验收，不是整个ORC172定义或全部游戏完成率。
