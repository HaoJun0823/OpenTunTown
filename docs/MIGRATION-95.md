# Batch 95：原周期效果扩展、攻击减半及状态解除

## 范围

engine 从94继续；legacy/batch84冻结。复用原20-slot
效果池、原ORC选择器、原随机流及已有shared ordinary
数值调度。不改原商业数据、剧情或道具定义。

## 原证据与实现

- @35929..3597E：原596CA是效果选择器；先检查
  high bit，普通选择器按source 5EB19的对应位决定
  是否抑制，不能按目标是否已有状态提前返回。
  @3257B..325BA在未抑制随机加成时才调用selector。
- selector5 @35ABA..35B16：59A1A=1，抽mod3，
  0直接返回，不扣HP；非0调用35CBE，抽mod120
  加100为独立effect actor剩余次数，interval=0，
  phase25，目标status OR 0x10，当前attack右移1。
  @33AC7..33AFE每个已知回调递减，结束时恢复
  59D3F备份attack，进入339F8清低16位status。
  原2F93D..2F94C把64299 attack备份至59D3F。
  BattleRuntime保存原base attack，状态生效时右移
  当前值（不是每次把同一备份减半），释放时按原
  共同清理路径恢复备份attack及原已实现rate。
- selector8/9/10 @35BED/35BFC/35C0B分别设置
  59A1B为80h/100h/200h后跳35989。与selector1
  使用同一mod3、repeats=roll+1、mod100+200、
  phase22；保留初次正常HP hit，各状态位不能混为
  poison bit1。真实ORC33/A1020000/8、32/
  A0820000/9、89/A0220000/10。已有3397E的
  mask381h检查适用于四种周期效果；不发明四种
  不同的数值伤害算法。
- @35938..35956：high bit选择器先查目标，取
  low12 mask并AND NOT到目标5EB19；不走source
  inhibition，不设置无HP扣减latch。原ORC58/
  68/85/86均A2020000，选择器8001/8002/8080/
  8100。接入支持形状及shared party stock的
  已知恢复目标分支，沿原recovery resistance/
  random bonus/HP cap。清位不立即删除effect
  actor；phase22在下一到期回调按mask381检查，
  无剩余相关bit才释放，不伪造即时pool回收。
  只支持这四种实际观察到的clear形状，未迁移
  的selector2麻醉状态施加仍拒绝，清位规则不
  等于该状态的完整生命周期。原有效ORC敌方
  stock未引用七种clear道具，敌方clear选择仍
  显式拒绝，不自动对其敌人治疗。
- 20-slot容量及原子库存/RNG校验复用89。仍是
  serial numeric idle update，不是原动画并发
  callback。原叠加状态的共同清理会清低16位，
  当前保留既有有界投影；满池覆盖、复杂叠加、
  死者重定向、零HP周期回调的旧有限边界、其它
  选择器2/4/6/7/11及全部持久位仍需继续核对。

## 原文件独立验证

tools/verify-chna-status-95.mjs使用原MAPZ/ORC/
CHNA/SM及原EXE random stream。明确测试种子：
lead1等级1、HP/maxHP10000、attack0、
defense10000、技能探针rate80、原技能列表。
不修改敌人能力/HP，不伪造随机值，不称自然战役。

scene202 CHNA2/5225 ORC2：
- skill187罐頭炸彈/action33 selector8、
  267冷媒炸彈/action32 selector9、
  273電擊球/action89 selector10，分别独立战斗。
  各22行动、818数值ticks。tick18初次伤害12，
  原roll2、3次、interval200；218/418/618
  各实际HP hit11；818释放，三个不同状态位
  分别验证80h/100h/200h。敌562原HP45，实际
  初伤后33，前两脉冲到11，tick461敌562实际
  使用原恢复行动34HP至45，第三脉冲至34。
  保留原AI治疗，不将期末HP34误解为周期伤害
  未执行。实际三组共9次周期伤害。
- skill293跳蚤特攻隊/action37 selector5为
  原范围行动，tick18两目标mod3均2，剩余
  100/105次，attack13->6及10->5，HP不变。
  119/124分别释放并恢复13/10，4行动、
  最终tick128。没有直接将attack状态永久
  写入party growth/equipment。

scene160 CHNA原ref989/ORC113，沿原固定战斗
请求，保留原lead rate而使用明确高HP/defense、
attack0测试种子。首次尝试rate80导致原AI/RNG
相对顺序改变，未出现预期中毒；改用原rate，
不强制触发随机。原敌实际tick50施加selector1，
interval227、2次；分别独立用330解毒劑、352
病毒抗體，tick58清bit1、原mod2=0恢复2HP
（9987->9989），扣真实库存一次、效果槽仍在。
tick277第一次到期回调观察bit已清除，释放且
0周期伤害。各9行动，原source未改，未完成
战斗的finish仍拒绝。六组长时探针共88实际
数值行动；都为未完成的隔离战斗，而非六个
新增原剧情@@或自然游戏存档。

另对真实7种MAPZ道具/4个clear掩码，在明确
构造的status register上执行原action callback，
保留其它高低位及实际恢复/RNG。330/352 mask1，
336/339/343 mask2，340 mask80h，361 mask100h。
此项只验证clear语义，不宣称全部对应状态实际
施加与解除生命周期都完成。原有效敌库存0引用。

## 验收

新增4核心测试（selector5 RNG及抑制/无HP、
8/9/10状态位及随机、四种clear masks和抗性
抑制、实际effect allocation/attack恢复）。
633/633 Node核心适配器通过；strict TS、核心
编译通过、884静态依赖零违反。原94完整47战斗
报告及7独立probe逐JSON一致；94统一GF、93复活、
92撤离、91自主MAPW、90静态演员、89状态、86
时钟队伍报告逐JSON一致。标准Vitest/Vite仍受
既有native Rollup及入口权限限制未重跑。legacy
旧HTML及4924未重跑，无自然战役新存档。

下一步：原selector2/7的phase23、4的evade、
6的level gate、11的rate，以及原持久状态/原
完整并发调度；通用玩家主循环和可复现快照。

固定415原引用审计通过：344提交、47 battle暂停、23停止、1事件上限，与94一致。
