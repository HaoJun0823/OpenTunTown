# OpenTunTown Batch285 — 战后20次地图更新的共享状态事务（诊断候选）

## 范围
从用户的 Batch284 继续。在真正的原48恢复等待点新增 `ChnaWorldSession.applyPostRestoreUpdates()` 核心诊断接口。默认普通游戏、原版战果演出及原两个/连续预览均保持原行为；不添加普通玩家按钮，不自动提交20步，也不将重建的返位GF画面写入存档。原路径/战斗数值、随机数算法、剧本、存档格式、依赖锁不变。591项发行合同只更新版本身份，未提升通过状态。

## 原版依据和实现
用户原 TunTown.EXE SHA-256 `1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d`；本轮真实资源验证脚本核对283/284保留的原字节合同：@341C5 20次2FBC1循环，@345B1清战斗bit0，@3466D写5BEB=2，@2FC27镜头及2FBCC槽序调度。原@345D9/@34693只保留mask2演员的既有恢复投影；未保留演员的返位GF预览不应直接覆盖恢复地图记录。本轮仍未执行DOSBox/IDA。

- `ScriptVM.applyPostRestoreUpdates` 只允许真实 `resultMapRestored` wait，通过已安装的服务从当前源状态重新准备；先校验旗标、完整15个变量及原随机数流游标，再调用一次发布闭包，最后同步VM草稿/RNG；同一等待对象最多提交一次，保持PC、trace、等待对象、奖励、库存不变。未通过、无所有者、已离开wait、重复调用均抛出明确错误，默认 `advance()` 不会调用。
- `ChnaWorldSession` 准备器要求真实恢复历史、无战斗owner、未提交的CHNA草稿、旗标/变量/RNG和VM一致且无临时跟随身份别名。调用既有20步有界mode2投影，验证每步序号/场景/父请求/RNG链，并拒绝未迁移的外部效果（目前事件仅容许camera、frame、type、path-search、random、move、place、collision；其他事件，包括sound/edit等，显式拒绝）。所有草稿和独立事件副本完成后，检查原状态/历史/wait所有权再一次性发布；无额外脚本确认、时钟循环或声音播放。发布后阻止同一wait重复预览；真正世界仍需在原@@或既有合法终点提交。未实现跨任意异步宿主事务，也不接受调用者传入的状态快照。
- `post-restore-map-sweep` 为独立历史事件，避免混入战斗内 `battle-map-sweep` 的统计。没有修改原字节地址对应函数的partial状态；校正源码行号引用。

## 实际验收
- 核心编译通过；离线同步核心1259/1259（新增4项），含真实wait边界、旗标/变量/RNG同步及后续脚本条件分支、重复应用拒绝、非法寄存器和准备/发布前拒绝后重试、默认路径不调用。合成服务的42号旗标、变量17、RNG12测试不是自然剧情中的效果。既有284运行时测试仍覆盖实际合成MAPW旗标/变量与两次随机绘制。
- 架构1356导入、零违规；原生台账185分派、401已知入口、492/778源引用、225依赖通过（更新316处行号锚点）。标准 `npm run typecheck`/`npm run build` 缺vite/client（TS2688），`npm test` 缺Vitest；未宣称正式工具链通过。
- 真实原资源隔离ORC16（场景300），沿用283诊断MAPW9接触激活与原战斗数据，27行动胜利后进入实际48恢复wait。14个演员、20次回调、280槽访问、78次MAPW12、114次位移、78次GF绘制，20帧/12种RGBA/零partial，RNG5624不变。准备/发布后完整世界草稿（SceneWorld用导出edits/music表示）与独立20步最终投影一致；14个演员的变化保留到原@@提交，镜头frame 0→20；金钱1010、队伍、库存不重复结算，原始输入世界不变。恰好20个独立历史事件；未提前确认；重复提交、结束后再次提交、未到@@即finish均拒绝。此次真实样本无旗标/变量/RNG变化，不能声称实际自然随机/旗标分支已全验。
- 第20步故障注入（在真实20步草稿末尾加入不支持的外部效果）成功拒绝，世界/脚本/trace/历史/wait均不变。修改调用者取得的预览副本的变量和倒计数不污染随后重新准备的事务。第一次验证器运行因期望值保留了被故意修改的预览引用而失败；修正验证器为完整独立快照再重跑通过，未改引擎或放宽真实断言。
- 原283/284默认只读ORC16报告完整重跑逐字节相同，SHA-256 `6f9067c01b02b165ec850f3d8f15a2cbce1c9bcf3a27d7fa48385cf148b8c652`。自然开局123合同重跑退出0：10行动/828战斗帧/259回调、金钱520、RNG164、场景202(184,25)、普通帧1532、187脚本提交。战斗报告和检查点分别 `4752e87f4d1ab1a08d38df7e5d9c123dbcda2868194c7634fb4cf46d16aeeefa`、`44ac6fd407ad1b98d4992a4d013e26c73bd6dfe5fa71c7f45a21011f2edd26ef`，与284逐字节一致。该路线没有调用新诊断接口。
- 独立HTML两次构建逐字节相同，SHA-256 `2eba771dd8541db044a95d3c667c1f370c63025bd3ad21a1564f6a08778ab78a`。Chromium真实CHS.zip导入，复用284本地ORC16、ORC40核心恢复fixture；验证独立与连续预览、暂停/恢复、两阶段哈希、故障拒绝、跳过/加速、只在继续确认，均零页面错误/零网络请求。测试为注入恢复wait的隔离操作，不是自然浏览器打完战斗；未从浏览器触发新诊断提交接口。

## 局限与下一步
本轮实际状态提交只是显式诊断入口，不是完整原版341C5/2FBC1运行；未提交返位期间的复合更新或重建GF寄存器，未迁移硬件刷新/声音/全部状态副作用，未完成存档序列化回载及新增路径的自然浏览器验收。下一步优先补齐实际复合回调副作用和更多动态演员真实胜利样本，验证状态、路径池、脚本及存档回载后，才考虑默认路线正式执行20步。仍缺正式Vite/Vitest依赖、正常速度对白遗留问题、591项发行合同、393项自然冷启动合同、DOS/移动真机、CD BIN；不把之前通关成绩冒充本轮全部通过。

## 复现
```sh
npm ci
npm run typecheck
npm test
npm run audit:architecture
npm run build:core
npm run test:core
python tools/audit-native-registry.py <TunTown.EXE>
npm run build:player -- OpenTunTown-Batch285-player.html
node tools/verify-post-restore-transaction-285.mjs <TunTown目录> transaction.json
OTT_POST_RESTORE_FIXTURE=/tmp/restore285.json node tools/verify-post-restore-283.mjs <TunTown目录> post.json
python tools/verify-player-post-restore-285.py OpenTunTown-Batch285-player.html <CHS.zip> /tmp/restore285.json browser-post.json
# 生成连续演出fixture（本轮实际复用284本地fixture）
OTT_SEQUENCE_FIXTURE=/tmp/sequence285.json node tools/verify-victory-sequence-284.mjs <TunTown目录> sequence.json
python tools/verify-player-victory-sequence-285.py OpenTunTown-Batch285-player.html <CHS.zip> /tmp/sequence285.json browser-sequence.json
node tools/verify-original-native-battle-123.mjs <TunTown目录> battle.json --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
```
发行仅含自研代码、最小证据与验证摘要；原游戏、临时fixture、完整本地战斗报告和检查点不随发行。
