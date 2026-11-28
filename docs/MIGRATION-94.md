# Batch 94：统一原自主MAPW和显式CHNA GF

## 范围

engine从93继续；legacy/batch84冻结。不改原资源。
原自主战斗地图演员已经拥有独立mapDraft，不应再为
同一slot建立第二份显式演出状态。

## 原证据及迁移

- @1F9E8写完整GF dword，@1FA09清5EE39帧PC，
  调1C756；不清MAPW行为PC、延迟、目标、路径。
  原高字变0，故清battleMapPhase2及variant。
- @20F5B/20F88普通ID查找后调用1CBC9（含原
  occupancy wrapper），使用当时live方向和游标；
  不是重置到ORC enemyDirection，也不要求之前
  必须有显式1C。当前仍为有界数值occupancy投影。
- MapwWorldRuntime.battleMapPresentation在拥有
  的BattleMapDraft内以Draft及共享draw执行原GF，
  校验原slot、mask2、已准备pose及帧几何。直接
  GF允许继承已验证WSK/pose；未知动画副作用/
  非法word/游标或越界原子拒绝。保留MAPW
  field12/20、remainingDelay、pathSlot/path/
  target、position/direction及draft ticks。
- ChnaBattleSession.presentation对已拥有的槽
  走上述唯一draft，生成显式frame诊断但不进入
  detached mapFrames，战后只由mapActorOverlays
  写回一次。保留原首ID匹配及1C FFFF当前槽，
  56的FFFF不变成当前槽。原静态及撤离演员子集
  不改。已清behavior但仍在原所有权内的槽可继续
  56。实际CHNA入口仍限resolved/prepared结果
  阶段；未实现完整战斗中脚本/并发调度。

## 真实原资源验证

tools/verify-chna-battle-gf-94.mjs继承91原
scene200/300 MAPW9测试激活、CHNA9、ORC14/16，
相同种子和原数值战斗策略。静态扫描58006个
可解析原CHNA地址，未找到六种自治ID（410/411/
412/415/437/517）的直接1C/56引用。因此在实际
战斗结果边界显式调用原handler形状，参数来自
原live ID及GF，不声称新增自然剧情指令。
25个原自治槽均通过：10个首ID槽各56/1C/56，
15个重复ID槽以1C FFFF准确选中；45实际GF操作，
另15个56 FFFF lookup miss。原方向、位置、
行为PC、延迟和路径不变，原活动路径3个恢复后
释放、PC+2并继续原12。原11/14槽各恢复一次，
不生成重复detached overlay。两原战斗20/27
行动，1败1胜，均原@@提交。除新增explicit
诊断字段外，原91双场景报告完全一致。

## 验收及边界

原负面自治拒绝测试替换为完整共享CHNA续演、
46/48间GF及路径保留；另增2测试（实际MAPW
续用GF、错误输入原子拒绝）。629/629 Node
核心适配器；strict TS、核心编译通过，883处
静态依赖无违反。固定415原引用344提交、47
battle暂停、23停止、1事件上限；93原47战斗
完整报告及7独立探针一致，93复活、92撤离、
91 MAPW、90静态、89状态、86时钟队伍报告
逐JSON一致。上一轮未完成的415报告本轮核对
通过，正式发布。标准Vitest/Vite仍受已确认
的平台依赖问题限制，未重跑；legacy旧HTML/
4924操作未重跑。无自然战役新存档。

下一步：其余原战斗状态选择器、持久状态位、
完整原GF并发调度，通用玩家主循环及快照。
