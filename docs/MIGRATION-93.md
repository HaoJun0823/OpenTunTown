# Batch 93：原零HP入战及复活回调

## 范围

engine 从Batch92继续，legacy/batch84冻结。
迁移原普通战斗中数值HP、实体类型和败北标志的
独立语义，原复活行动的单目标HP恢复及败北位解除。
不改原资源、道具名称、剧情，不自动把零HP变成1，
不假装已迁移任意持久状态或所有原动画阶段。

## 原指令证据及实现

- @34884..348AC战后将level/experience保留低word，
  清runtime flags、gauge和5EB19临时状态。该段并
  不将HP改为正数。348B6/348C1重算装备及原GF。
  因此HP0的普通活动队员在下一次入战可以有清洁
  runtime/persistent flags，不能凭HP合成defeat bit。
- @2F449..2F4E0复制原能力、OR持久flags，
  2FB82为所有五槽初始化gauge，原ID182是已有
  零gauge例外，不以HP为条件。2F580..2F5D7
  根据type并入80000000及原战斗GF。21A7D只是
  原身份到GF字表的查找及cursor reset，不是HP
  初始化或HP0自动败北。仍拒绝未实现的非零原
  persistentFlags/runtimeFlags；不放宽gauge cap
  或无效level/maxHP、原特殊enemy状态。
- @3040D/303BF的胜败、304DF/30B42的选人、
  31C75/31D02..31D2C的idle gauge、35701的
  敌方目标判断，均以type及状态标志为依据。
  新shared projectSavedParty接受合法HP0且flags0
  的活动队员，保持原初始化抽取及五槽交换。
  `alive`历史函数名保留，但定义为active、
  type!=3且无withdraw/defeat flags，与原已知
  数值判定一致；legacy旧构造仍拒绝HP0初始队伍。
  共享physical/stock callback允许flag4未置的
  HP0源/目标；旧纯hit API默认保持原有有限范围。
  HP0受实际致命hit后@322F3置bit4、清gauge
  和statusBits；miss不伪造defeat。普通恢复可
  治疗无败北标志的HP0队员。结算仍使用原状态位
  计算eligibility，不以HP重新判断survivors。
- @32B3A/32BEF..32C6E/32DA2：原动作bit
  100000h允许对带defeat bit4的目标选择/执行。
  @3213C先加HP，32142检查原action bit，
  32152清bit4、32161调用31E85(phase2)，再
  32177..3219B按maxHP截断并更新显示寄存器。
  `supportsRevivalHit`只接受原已观察到的正power
  单体恢复e2100000h形状（兼容原调度bit80000及
  低word），不是开放所有共享bit20的未知组合。
  `resolveStockHit`沿原恢复resistance和随机加成，
  只在真实HP recovery分支清除败北位；revived
  表示实际bit4被清除，不保证恢复量必然大于0。
  目标原抗性可抑制加成、产生0恢复或反转伤害；
  反转时不执行复活标志清除。原败北后的gauge0
  不被复活凭空填满。宿主仅投影phase2复位并
  清既有delayUpdates，不声称执行全GF时序。
- useSharedStock按原动作形状选同侧目标；合法
  active/type/flags条件下，复活可接受flag4，
  普通治疗继续拒绝该目标。失效/未激活槽、库存
  不足仍拒绝，RNG/HP/库存原子。实际库存扣1，
  原共用CHNA战果及恢复事务不变。敌方复活选择
  暂拒绝；本版所有有效原ORC敌方库存绑定中未
  发现这六个道具的使用，不将其视为全部AI语义。

## 真实原文件验证

tools/verify-chna-revival-93.mjs扫描真实MAPZ/
ORC，发现6个实际道具定义（均kind128），指向
3个e2100000h行动：
263萬用急救箱/action142/power300；
323蘋果、351急救箱、355回天聖水、381牛奶
均action45/power30；325蛋糕/action42/power100。
有效原enemy stock内无这六个ID引用。引擎按动作
flags和power分派，原ID只用于独立审计断言。

使用原scene202/SM0真实主角1及队员435、原等级8
成长行和低HP1弱队员种子（明确的隔离试验）。
第一战直接调用原CHNA2/0x5225、ORC2；完成@@后
不重新加载初始世界、不恢复HP、不修改库存、不
重置RNG，显式登记第二个原CHNA2/0x384A/ORC1
请求，使用第一战完整提交state/script。这验证
连续事务，不是自然游戏先后顺序或自然成长存档。
- weak slot0 ID435：第一战13行动胜利且HP0；
  第二战初始gauge804、flags80000000、RNG5268
  继承第一战，实际成为敌方攻击目标并置defeat，
  6行动胜利，原两次@@提交。第二次经验排除
  实际被击败者，不凭入口HP0提前判断。
- weak slot4 ID1：第一战26行动胜利且HP0；
  第二战初始gauge632、flags80000000、RNG5448
  继承第一战，实际以HP0执行一次攻击，之后
  敌方命中设置defeat；9行动败北，原两次@@提交。
  两组共54实际数值行动、4原剧情提交。

另分别使用6种原复活道具，在真实ORC2战斗中
先让敌方实际击败弱队员，再由仍可行动成员使用。
每次先尝试普通331繃帶和空槽P1，均拒绝且snapshot
完全不变；原道具执行恢复及flag4清除，gauge仍0。
263恢复量305、323/351/355/381恢复量35，原
队员435 HP0->19；325恢复量105，原主角HP0->21。
随机量均按原stream mod6计算，实际加5，不是
直接把目标填满的快捷操作。按maxHP截断，消耗
原道具一次，普通331库存不变。109实际战斗行动，
6胜利、6原@@提交。源world/script draft隔离。
测试不宣称原DOS实机动画同步；输入是明确的测试
队伍、库存及脚本入口。

## 验收

新增5核心测试：共享HP0物理源/目标及miss；
普通恢复与真正复活的选择边界；恢复抗性、免疫/
反转及HP cap；HP0原gauge初始化/真实行动；
HP0成为原敌方目标并实际置败北位。
627/627 Node核心适配器；TypeScript strict及
核心编译通过；883处依赖检查零违反。
原92完整47固定战斗及7 direct/growth/mixed
报告逐JSON完全一致。原92撤离胜利、91自主MAPW、
90静态演员、89持续效果、86时钟队伍报告一致。
原415引用344提交、47 battle暂停、23停止、
1事件上限不变。标准Vitest/Vite仍沿用91确认的
平台原生Rollup/入口权限阻塞，本轮未重跑；
legacy旧HTML/4924操作不重跑。没有新自然战役
存档或完整游戏通关声称。

下一步：统一原战斗自主演员和显式CHNA GF，
补齐其余状态选择器/持久位和实际并发GF调度；
继续通用玩家主循环、新游戏入口及世界快照。
