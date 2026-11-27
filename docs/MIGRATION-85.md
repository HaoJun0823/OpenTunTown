# Batch 85：原队伍生命周期，历史维护分支冻结

## 分支策略
用户确认历史内容可以存在另一分支。冻结完整engine-source-84为
legacy/batch84；engine继续原始语义开发。本轮仍保持兼容代码及
引用完整，未移除依赖，旧4924重放、旧HTML和浏览器回归不再作为
每次主线发行门槛。不是已推送的远程分支；附离线Git bundle。

## 原始证据
- @148D0..14975读取6D7CD及6D7D1 roster index，目的地图按
  原spawn、direction恢复6D7E5/7F9/80D/821/835/85D字段。
  type=17；header bit15时为3。清原path、GF cursor和PC，
  不复制源live状态；source @15128清前四slot的ID/type3。
- readPartyRegisters现在读取原五槽数值及已证实的resident
  active followers、五槽dormant conversation/contact词。
  目前仅支持已证实的identity roster index；非identity
  映射拒绝。原SM0 count1身份435，固定415测试仍明确设count0。
- 43 @207AE..2082B保存原behavior/GF/delay/id，保持resident
  dormant conversation/contact；6D7E5/7F9不是原地图记录。
  目的地图恢复persistent words，不继承后续CHNA路径或
  MAPW GF/PC修改。原完整66个live数组及type/variant额外位
  未全部迁移。43在已有活动路径源仍拒绝。
- 54 @20D74..20E7F：零count/查找失败/非队员return，找到
  active follower时把level和exp低word写回原招募行，四次
  2006A将装备返还inventory（0/6空别名，count上限99），
  20E1C清ID/type3。@300E8对66个live数组交换，随后25个
  resident数值数组从后续槽压缩；slot<3时复制至slot3，含
  原slot4数值但不改变slot4；slot3离队不做此压缩。新代码
  对已知的packed、live、numeric字段及resident词投影交换，
  原技能指针共享通过可变招募行skills持久化表达。
  54没有已证实的path lease释放（1CD03对party立即return），
  有path/lease的离队明确阻塞，不发明释放规则。
  退队世界+背包事务保持输入不变，缺原行或技能容量不符、
  Web安全背包容量不足等拒绝。原无行分支的精确行为及
  完整25列数值数组未全部迁移；仅原已验证招募行。
- 6A活跃技能数组在54存入mutable recruitment row，43重新
  招募读覆盖level/exp/skills，使用原ORC级别与MAPZ装备
  重算初始化，不把玩家修改过的值误作原默认值。
- 原1CEA2 live sweep从slot0开始，原隐藏type跳过；共享
  sweep加入已绑定active follower slots，再非队伍slots≥5。
  使用同一MapwVM、GF、原路径池和碰撞规则；仍不执行完整
  player party array、slot4临时lead自动调度、嵌套CHNA。
  chnaFrame不再仅因合法followers存在而停止。
- 27对于已明确绑定队伍，清源槽并回收全部旧地图path lease，
  按原resident words恢复目的地图；同header alias重读源
  写回，隐藏目的抑制绘制。仍未迁移原154A9离场归拢、
  完整party动画、原fade/宿主呈现及非identity roster。

## 验证（非自然游戏推进）
tools/verify-chna-party-lifecycle-85.mjs用原资源及原指令地址：
1. CHNA7/54881,54887,54893,54899四条原43，在原scene552
   依次招募26、11、397、358，原CHNA7/54973普通27原1062
   加载scene531（header98516），四队员原spawn528、dir6、
   type17、行为/GF、PC0，源槽ID0，原输入不变。隔离执行
   原指令边界，未运行中间全部剧情。
2. 在该四人测试草稿上执行其它原CHNA地址的54操作数：
   CHNA11/52314 ID397（slot2），53580 ID11（slot1），
   53576 ID358（slot1），36659 ID26（slot0）。
   四次压缩与设备返还，显式测试装备151、218及exp+1；
   bag151×98→99，218×0→4，队伍4→0，逐次保存原row
   level/exp/skills。不是自然故事奖励。
3. 原scene200 CHNA5/28802 43招募435/381，原live slot0
   独立执行120轮，实际65移动，观察2/11/19/28指令及delay；
   不声称玩家全局移动或完整世界跑了120轮。
4. 独立435显式测试level2、exp10、skill8，使用原CHNA6/16137
   54离队，恢复真实原来源actor的原type以模拟重新激活条件，
   再执行原43，ORC验证level2 HP21/MP5、exp10/skill8保持。
   不声称发生了自然升级或原再招募剧情。
5. 固定415原引用回归保持343结束/提交、47战斗、24停止、1上限；
   空跟随者隔离seed没有自然运行到54，不以固定组提高作为
   新生命周期的唯一衡量。

## 验收
新增4项合成核心测试，更新此前不支持队员sweep的测试；
592/592 Node核心适配器断言通过，严格TypeScript及核心编译，
855静态依赖无违反。原生命周期独立报告前后一致，固定415
测试详见报告。标准Vitest/Vite原生依赖历史限制未重跑。
旧73的4924回归与兼容HTML/浏览器保留在84分支，本轮没有
执行/构建或宣称通过。发行不含原商业资源/依赖缓存/反汇编。

## 下一步
继续原语义：完整临时party/slot4与原实体查找、原世界时钟和
恢复调用、原战斗请求→ORC→结算→CHNA续演。再建立新游戏
通用入口。剩余0x49/2D/57/76等外部服务以及完整快照待迁移。
