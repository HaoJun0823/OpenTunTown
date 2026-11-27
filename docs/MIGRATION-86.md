# Batch 86：原时钟入口、队伍激活与临时主角共存

主线 engine，历史分支 legacy/batch84 不变。依据原 EXE、原始
SM、MAPA、MAPZ、MAPW、CHNA 继续转译通用运行机制，不新增
按剧情、场景或 NPC 的实现白名单。

## 1. 原时钟调用区别

- @21068 (CHNA 60) 直接调用 frame_delta @11C57..11E7F。
  @1186A 普通主循环先调用 1CEA2，随后 @1186F 调用
  frame_step @11B08（先 frame_delta、再 frame_advance）。
- CHNA 1E @1FA94..1FAC8 调用 1CEA2 后直接调用 @11B0D，
  即跳过 @11B08 的 frame_delta；0F 与 0E 的 draw 边界
  也不推进该世界时钟。25轮离屏回调仅更新 packed MAPW。
  不能按渲染帧或每个脚本等待事件推进游戏时间。
- MapwWorldRuntime 新增 worldSubtick（6CA2B），保留原
  worldTime、elapsedTime、elapsedSubtick、control byte，
  共享 ChnaParty 五槽 HP/MP、maxHP/maxMP 与 slot4 等级。
  复用已经逆向验证的 WorldRecoveryClock.ts：原昼夜速度、
  十分钟边界、昼间恢复、晚上逐槽减半的 HP 衰减、凌晨空闲、
  hour24 回卷规则及 EAX/EDX 被恢复循环修改后的累计任务
  时间副作用。一次 60 原子更新所有这些字段；缺明确计数
  或队伍/控制寄存器拒绝，不猜秒数。
- CHNA 16 改从共享 worldTime() 查询当前时钟，而非 VM
  创建时的初值。CHNA 30 已从共享累计任务时间取值；2F
  清累计时间与其 subtick，不清绝对时间。地图加载保留
  绝对 subtick。CHNA 3D/3E 同一 control byte。
- mainFrameClock 提供 @11B08 的数值半部，宿主只在完成
  普通世界槽序调度及其回调后调用；有 suspended CHNA 时
  拒绝。它不是完整主循环、不是定时器，也不代替 frame_advance、
  输入状态机或原渲染。CHNA 1E 继续不调用 clockTick。

## 2. 队伍与临时主角

- 原 @20450→2FFC3 将独立 lead 的已知 live 字段搬到
  map slot4，设置 GF405、清行为、PC 和 path descriptor，
  独立 lead ID 置0；原 27EDD 清单独 party occupancy，
  不移除 active MAPW followers (slot0..count-1)。
  38 因此可以与已绑定跟随者共存，而不是必须空队伍。
  39/3B 按已知路径步进及目标位置操作；3A @20546 恢复
  独立 lead 的实际当前位置/方向并重启 GF23。
- 1CEA2 原从slot0顺序执行：有 temporary lead 时，slot4
  也进入 shared sweep，保留其 type/行为语义；独立 lead
  仍是有界投影，不做完整独立 player 数组的动画/输入更新。
  38/3A 不改变 resident roster 和其它跟随者记录。
- Draft.loadFollowers 复用 Batch85 @148F0..14971 的
  room-entry 语义，恢复 resident follower words、初始 anchor、
  dir、type17/隐藏type3、delay、PC0、GF；新增目的 footprint
  边界验证。activateParty 用于新的未绑定地图与明确 lead
  pose，把原 SM resident roster 安装入空的保留槽；不跟随
  保存指针或捏造未保存的 live cursor。当前只支持已验证
  identity roster，实际全队动画和非 identity 映射尚未实现。
  SM0 是一个实际存档（scene498、count1、435）；本轮用其
  resident 数值作为隔离试验种子，不声称 SM0 就是新游戏。
- 1FA1B / 1FEC2：原查找分独立 party-first 和 map-only；
  查找失败返回 EBX=2F8h (slot190) 后调用 debug 21647。
  该 scratch slot 的真实值/生命周期尚未证明，当前对缺失
  路径实体继续明确阻塞；没有把缺失对象冒充主角或自动生成
  一个原本不在场的队员。原55的scratch fallback仍待迁移。

## 3. 原资源隔离测试

tools/verify-chna-clock-party-86.mjs：
- 直接读取原 SAVE/SM0.SAV 的 resident roster 与时钟。
  19:27，subtick2，elapsed14:25/subtick2，control55，
  slot0 ID435，GF247、behavior381、delay258。
  对照已有 readDosState 的原 resident 字段逐项一致。
  从原脚本静态图检查：118个38、165个39、118个3A、
  109个3B，另两处60。静态地址计数不是动态覆盖率。
- CHNA5/53853、53863 是实际两个60地址，原scene56显式
  fresh room seed，subtick 2→4→6；累计subtick同样更新。
  两次 HP/MP 不变，原回调 draw 和 update 不推进时钟；
  独立 mainFrameClock 再从6→8，悬挂请求时拒绝。
- 五个以原队伍数值构造的精确时间边界（测试HP/MP低值）：
  12:09→12:10恢复、19:09→19:10衰减、22:08→22:10
  夜间空闲、20:59→21:00清bit2、5:57→6:00置bit2。
  核对原五槽恢复/衰减及控制位，原输入保持不变。
- 原scene4 CHNA14/49305 (38)、49329 (39)、49353
  (3B)、49355 (3A)，实际10步从3836到3476；scene10
  CHNA11/8656、8668、8682、8684，实际28步从21856
  到39164。均保留原435跟随者和数值，临时slot4恢复，
  无 search-failed/pool-exhausted fallback。
  只隔离执行这些原指令，未执行中间全部脚本或自然剧情。

## 4. 验收与发行

新增3个核心合成测试：resident 激活/38与follow sweep、
60后16/30动态分支及恢复、draw/update/main frame分离与
缺种子原子拒绝。595/595 Node核心适配器通过，严格 TS、
核心编译及856处静态模块依赖检查通过。85原四队员跨图、
离队、再招募、120轮65步原follow报告完全一致。

固定415原引用（空跟随者的隔离种子）343结束提交、47战斗、
24停止、1上限；114离屏回调、1097移动、2863 frame不变。
该组未自然触发60，独立真实指令探针承担新增时钟验收。
未重新执行旧4924历史重放、旧HTML或浏览器，归legacy分支。
标准Vitest/Vite原生平台依赖限制未重跑。无完整DOS差分。

下一步：原scratch slot及实体查找、嵌套脚本暂停/返回、
通用ORC战斗会话与结算，整合玩家主循环及新游戏初始化。
