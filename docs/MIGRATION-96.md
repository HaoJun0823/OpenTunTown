# Batch 96：原phase23/24/26、麻痹免疫、闪避及加速

## 范围

engine 从95继续；legacy/batch84冻结。本轮迁移
原选择器2/4/11的已知数值回调，保持原内容、
库存、技能和剧情数据。其余6/7完成静态证据核对，
没有为缺失的完整撤退/特殊物理回调编造结果。

## 原证据与实现

- @359D7..35A3F selector2先设59A1A=1，检查
  目标67499 bit15，免疫则返回，不消耗mod3/
  mod120；否则mod3非0才分配effect slot，
  剩余次数=mod120+100，interval=0，
  phase23，目标status OR 2。@33A5A每次
  有剩余次数时清目标632F9 gauge，递减，回
  phase5；0时进入339F8共同释放。没有检查
  status bit1，故原clear mask2不会立即结束
  已分配phase23。保留现有serial idle数值
  调度，不把本投影宣称为原并发动画；未提前
  强制在施加时将所有目标gauge清零。
- @2F711..2F718 ORC field38写67499；原
  SM0五队伍67499均0。读入独立statusGuard
  （已知bit15），不与装备抗性混淆。共享
  队伍register reader可读取该位，仍拒绝
  其它未知原guard word。敌方非零bit15
  写入数值actor，新增诊断字段不是新属性
  猜测。原低12 reward不改。
- @35A75..35AB9 selector4：59A1A=2，
  分配250回调次数/phase24，status OR8，
  当前65879加0A000000h，保留32位加法
  溢出规则。@33A8B..33AC2到期恢复
  59A1F原备份word；339F8共同恢复已知
  attack/rate/evade并清低16 status。
- @35C1A..35C66 selector11：59A1A=1，
  300回调次数/phase26，status OR400h，
  从原5A37F读取备份rate并左移1，
  而不是将当前rate无限翻倍。@33B03恢复
  原rate，共用效果池/时间边界。不额外抽
  selector随机数；普通hit随机bonus仍执行。
- @35967源状态抑制、@3257B随机抑制均
  保持；selector2/4/11支持已观察到的正
  power普通flags形状，包含selector2原
  80020000及A0020000，area规范化沿用
  已有支持。2/4/11的显式单目标选择允许
  原活动双方槽，self必须具备bit29
  （@32BEF..32C63）；本轮没有扩展全部
  原目标UI或任意area party选择。
- @353AB..353DB recovery group先通过
  35592/356DA消耗原随机目标抽取，再将
  target设为self。现在4/11已知buff形状
  支持该路径，不错误按恢复HP标志拒绝。
  以合成敌方库存和低HP验证mod5保留、
  实际self rate变更、stock扣除。
- 原phase23仍沿用共享调度现有死者早释放
  及串行idle边界，复合状态清理、满池覆盖
  和原动画并发未完整迁移。原clear bit2
  不能结束phase23的证据与合成用例已记录，
  不将其与phase22的清位后释放混为一谈。

## 真实资源验证

tools/verify-chna-status-96.mjs扫描有效171
个ORC encounter及MAPZ技能/道具；剩余五
selector的原MAPZ引用15条、敌方库存或normal
绑定25条。原SM0五guard均0。
实际原scene202/CHNA2/5225/ORC2、原EXE
RNG及MAPZ；明确测试lead1 HP/maxHP10000、
attack0、defense10000、rate80，学习对应
原技能，非自然战役。五个独立self-target
试验保留原敌人和随机数据。
- skill196胡椒炸彈/action29 selector2：
  tick18 roll2、100回调、status2，100次
  更新期间gauge0，119释放，2实际行动。
  初次尝试对原敌562施加未分配任何效果，
  进一步确认两个原敌562/545 field38均
  800Ah。保留独立免疫探针：仅原bonus
  mod2抽取一次，无mod3/mod120、无HP
  伤害、无分配，1行动。不移除原免疫。
- skill192麵粉煙幕彈/action41、215隱身貼紙/
  action36 selector4：各tick18施加，
  16777216 -> 184549376 -> 16777216，
  status8、250次，269释放，各8行动。
- skill206快打膠囊/254加速時鐘/action113
  selector11：各tick18施加，rate80->160
  ->80、status400h，300次，319释放，
  各15行动。
六组共49实际数值行动，均为未完成的隔离
战斗，不产生自然战役存档或@@提交。源
world不改，未完成finish仍拒绝。

## 剩余selector6/7

原35B17..35B89 selector6（ORC39/46/114）
先置无HP latch，再查目标bit15；source
低word level<target则返回，相差>=11必成，
否则mod5=0才成功。成功OR目标65879
0A0000h，gauge=999。此位是原35379/35472
逃跑倾向字段，故不能只当作普通控制状态，
下一步必须统一原逃跑/延迟/奖励及地图恢复，
本轮仍明确拒绝该动作形状。
原35B8A..35BEC selector7：目标bit15免疫，
mod5=0才分配phase23、mod100+30、
status40h。没有设置59A1A latch；原
ORC40 flags84020000、basePower0，当前
技能/道具和171有效encounter的normal/
库存扫描未发现其引用（不代表全EXE没有
动态调用）。需查清原physical power准备
及运行入口，不能把它误开放为普通正power
stock。目前保持显式未迁移。

## 验收

新增4核心测试：原selector2免疫/RNG及
无HP、4/11固定计数、实际phase23在清位
后继续及恢复、敌方恢复库存self haste。
637/637 Node核心适配器通过，strict TS、
核心编译通过，884静态依赖零违反。
固定415引用344提交、47 battle暂停、
23停止、1事件上限与95一致；固定47
完整战斗报告逐JSON一致，94 GF、93
复活、92撤离、91 MAPW、90静态演员、
86时钟/队伍报告逐JSON一致。95/89
历史状态报告分别仅新增9/3个原目标
statusGuard=32768字段，其他字段逐项
完全一致，不声称整个JSON相同。原
Vitest/Vite因既有native Rollup/入口权限
限制未重跑，legacy HTML/4924未重跑。
下一步：selector6完整原撤退及奖励边界、
selector7真实入口、其余持久状态、并发
GF、通用玩家主循环和快照。
