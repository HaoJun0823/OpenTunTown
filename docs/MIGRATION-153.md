# Batch 153 — 正计数70进入正常串行播放器及真实战果

基线 Batch152。原始脚本、敌方数据和资源不修改，不增加场景/角色白名单。

## 1. 正式host接续

- 正常 `OriginalGameSession.beginBattle()` 对实际正计数request选择 `TimedBattleHost {kind:'serial-host'}`；使用原始counter/reference，禁止额外诊断参数。未提供完整资源/呈现owner的直接核心构造继续显式拒绝；独立旧diagnostic可复现历史短/长计数，不作为播放器入口。
- 原2F2C0明确设置5898A=1；30305..30339临时置bit1，保存两个dword并将52317设8后调用CHNA，结束恢复。现有串行host不能声称拥有两dword的完整DOS生命周期，故以null表示不投影的opaque值，作用域内currentOffset=8，结束还原null，不填造0/20/22。真实诊断仍要求数值寄存器。该范围只支持已有明确selector与嵌套帧服务，不能依赖未知外部寄存器。
- 31CC0主phase锁存仍为优先实际main-scan证据。正常串行host在已提交的完整phase1/11/15及17姿态返回后，按实际caller物理槽记录 `serial-host` 投影，明确不是原DOS并发最后一次31CC0。后续实际main-scan覆盖；严格diagnostic继续失效策略。初始不编造8B2A；到期无证据明确停止。
- 30169首次flag56/0205教程走Batch152真实呈现owner；正常@@后同一已提交扫描进入计数尾部。若在教程所在特殊尾部已经到期，因继承EBX未完全拥有而拒绝，不套用常规槽1。实际600计数首scan只DEC，故可接续。原数值/动画/路径在教程和内层5C均暂停外层。菜单/动作/结算不能抢占。
- `OriginalGameSession.event/advance` 转发真实nested dialogue/5C，播放器自动推进剧情帧及确认对话；手动模式有单帧/连续演出。正计数不显示数值兼容入口。回调声音以暂存journal尾部提供给同一audio cursor，@@发布追加同一序列，避免结束后重放。仍保留当前串行主时钟、未拥有的freeze延期/锁定效果/impact等显式停止，不宣称完整原并发。

## 2. 敌方低血量群体恢复

实际ORC9回调后普通攻击使敌方进入恢复分支：item134/action57，phase11/flags0xb208000a，旧实现错误拒绝area recovery。原355E8调用356DA：area先选ABCD且不消耗mod5；353BB..353D1在低血量成功选择recovery后覆写self，area写FALL（原敌方绑定顺序），并非治疗玩家或单体。现有连续原动作owner已有FALL物理列表与排除type3/bit2/19/21的筛选。本轮接通敌方area healing phase11，保留原库存扣减和效果/数值提交；不把未审查的非连续数值或其他phase分支一并开放。
真实复现：E0使用134，1->0，实际phase11目标FALL，E0/E3/E4恢复28/31/27，未发生普通目标mod5 draw；隐藏546及其他不合格行不进入命中表。增强HP但原攻击力的探索测试后续500循环预算到期，无自然胜利结论。

## 3. 原资源测试（正常游戏host，非自然到达）

`tools/verify-timed-host-153.mjs` / `tools/verify-timed-host-original-153.mjs` 从用户原scene274/CHNA1/40000实际分派入口建立本地测试fixture；没有人工注入战果或改原始数据，测试源码内显式构造入口，生产player无此hook。后续全部经过正常game.beginBattle/advance、真实原动作、resumeBattle和世界提交。

- 原solo出生队伍、不修改HP/attack/flag56/库存：第一次教程、完整600请求，32次扫描/2动作自然败北，剩568，无错误回调；原败北脚本提交flag56及125×1，回到field。
- HP/maxHP4000诊断组，原其他数值、初始125×2、无flag56/8B2A/寄存器seed：第一scan教程正常@@，同一尾部DEC；599真实host scans、12敌方动作/939 continuations，实际最后phase5槽123/offset492。原回调123 actor commands/68内帧/4对话/@@，546 type3/HP60/position22200，扣125×1；同一效果和战斗继续至609，效果scans413->423。原世界输入未修改。此为现有host的计数，不是599 DOS硬件并发帧。
- 胜利诊断组在进入战斗前设置HP/maxHP4000及baseAttack200/calculatedAttack201，其他原资源、脚本、计数保持；先等待真实600到期，再用原动作继续。23动作/1303主扫描获得真实outcome2，原结算和返回脚本正常完成，世界field/金钱640/flag56/库存空。只证明胜利接续，不等于自然阵容平衡。
- 恢复组HP4000原攻击力，真实回调后验证上述FALL群体恢复。完整报告见docs/validation/timed-host-153.json。未使用伪造NPC跳过或手动指定战果。

## 4. 验收与限制

951/951离线核心（+2），1195静态依赖零违规，47/47实际固定战斗提交（134 phase1、18 phase11、5 phase15），151完整长计数诊断及152教程回归通过。标准typecheck/build缺vite/client，Vitest权限拒绝。185项现在均存在部分执行路径P，未认证完整I/V/R，不是游戏完成率。仍需自然主线到达ORC9、真实并发调度、modal/延期freeze、未知初始派发和锁定效果/impact、DOS时钟/图像/音频差分；未知继续显式阻塞。

## 复现

```sh
npm run build:core
npm run test:core
npm run audit:architecture
node tools/verify-timed-host-original-153.mjs "$T"
node tools/verify-timed-host-153.mjs "$T" "$R/timed153.json"
node tools/verify-timed-host-153.mjs "$T" "$R/victory153.json" --victory
node tools/verify-timed-host-153.mjs "$T" "$R/recovery153.json" --recovery
node tools/verify-timed-battle-151.mjs "$T" "$R/timed151.json"
node tools/verify-battle-tutorial-152.mjs "$T" "$R/tutorial152.json"
node tools/verify-native-battle-123.mjs "$T" "$R/fixed153.json" --continuous
python tools/audit-native-registry.py "$T/TunTown.EXE" --ida-export .analysis/tuntown-functions.json
npm run build:player -- "$R/player153.html"
python tools/verify-player-visual-146.py "$R/player153.html" "$CHS" "$R/browser153.json" 153
```

最终原EXE/IDA审计通过（185分派、401登记入口、225依赖、1313函数、394唯一归属/7未解决）；独立HTML构建成功；Chromium实际CHS本地导入、标题、新游戏开场、地图、音频、存档、返回标题及移动布局回归通过，无页面错误或外部网络请求。本浏览器smoke未自然抵达ORC9，正计数/教程/胜败由上述真实资源game host fixture验收；本轮未重跑完整自然首胜路径或DOS差分。
