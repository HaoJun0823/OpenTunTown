# OpenTunTown Batch293 — 返位候选恢复与状态所有权校验

## 范围与原版证据
从已交付Batch292继续。原EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`。直接反汇编并验证34587恢复代码字节：345D9筛选mask2，345EE每演员复制66列，34637复制尾部至2424，3465E重载入口地图，34693重新选择mask2覆盖，346BA检测F479路径指针，346CC/346D6清路径/目标，346E0行为PC加2，34734恢复随机数标量。既有BATTLE_RESTORE_TRANSFER文档所述完整66列、效果、全局尾区和真实占地重建仍仅部分迁移。本轮没有生成DOS存档或声称完整原内存恢复。

生产改动限MapwWorldRuntime、ChnaBattleSession、ChnaWorldSession、player/main。`projectReturnRestoreInputs`检查前共享寄存器、后寄存器范围、原随机流游标、返位终点、mask2演员集合与身份、地图头、路径描述符；仅复制候选flags/variables/RNG及保留行为演员overlay，不导入战斗路径池、临时返位姿态或音频。正式恢复仍使用原路径，另以候选输入运行同一个restoreOrdinaryBattle，并验证活跃/残余路径描述符清零、对应PC+2、返位演员保留原地图数据。与实际旧恢复比较，除指定演员记录/位置/live actor及上述三个共享寄存器外，全部序列化世界数据相同（含其他地图编辑、音乐、队伍和寻路池）。候选异常独立记录原因，正式旧恢复不受影响。玩家界面仅显示诊断摘要，候选不发布到正式游戏，也不改变直接跳过战果路线；尚未迁移真实计时、全量原版副作用或保存格式。候选仅在已有复合返位预览入口产生。

## 实际原资源诊断
真实场景300/ORC16，调整诊断镜头后完成27行动、2229帧数值战斗并到达实际48恢复等待。81轮、83阶段、退出忙槽[1,3]，候选14个mask2保留行为演员槽19–26、32–37全部相对实际旧恢复发生变化；槽25的路径描述符清理并PC+2，撤离27/28/29回到普通地图基线，候选无忙路径。候选RNG5624→5632，正式仍5624；旗标和变量在该样本未变化。完整候选与实际旧恢复的非拥有字段对照通过，修改返回诊断摘要不污染源会话。真实奖励金钱1010，后续脚本终止提交通过。诊断数值战斗未提供native visual bank，实际预览图像0帧；非完整自然战斗、浏览器混合演出或DOS差分。未提交候选，因此未对候选完成存档/回载/20步续行验证。

## 测试与回归
新增4项离线测试：候选旗标变量与副本隔离；活动战斗路径不导入场景；过期寄存器及非法RNG/旗标拒绝；缺失或不匹配的保留演员、错误返位终点拒绝。首轮测试1288通过/1失败，原因为合成MAPW程序下一PC不合法；采用已有合法旗标变量循环修正测试样本，未为通过而改变生产规则。最终1289/1289，核心TS编译通过，架构1359导入零违规。修订两张原函数台账127个源码行号，审计通过；IDA完整导出不可用，partial覆盖状态不升级。
真实原标题→序章→自然ORC1胜利，10行动、828战斗帧、259回调，正式20步战后更新220次槽访问、46指令、51位移，金钱520、RNG164，检查点回载成功，与292逐字节一致：`074cc234fd70f141635bf69604b0a19fa088377ea7e4bb2d65ec5a6d53be357b`。第一次并行执行未完成，独立重跑通过；该自然路线未触发新增混合候选恢复。
实际Chromium分别加载292/293独立HTML，导入真实CHS.zip和本轮自然首战检查点，原标题、回载RGBA、实际文件导入导出、重复导入、暂停稳定均通过；页面错误0，外部网络请求0。未测试混合返位自然浏览器演出。

## 构建与限制
独立HTML两次构建逐字节一致：`52734ea4b43b5a186eb6a8d5760611bc36dec4f6ea3a6117d9d991832c1c350e`。正式Vite typecheck/build缺vite/client，Vitest未安装。未重跑591项发行合同及393项自然冷启动合同；正常速度对白遗留问题、DOS硬件时序、完整返位状态正式提交、音频同步、双盘CD BIN和移动真机验证仍未闭合。保留原存档版本1、依赖锁及全部历史合同定义；发行包不含商业游戏资源、生成存档或诊断种子。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run build:core
npm run test:core
npm run audit:architecture
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch293-player.html
node tools/verify-return-restore-293.mjs <TunTown目录> restore293.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> natural293.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint --post-restore-289
python tools/verify-player-checkpoint-293.py <Batch292-player.html> <Batch293-player.html> <CHS.zip> natural293.json.checkpoint browser293.json
```
详见docs/validation/return-restore-*-293.json。下一阶段优先建立候选恢复后的20步更新及存档回载对照，再考虑受控正式状态提交与音频发布。
